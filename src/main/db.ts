// Your stats database: ~/life-stats-data/stats.db (SQLite, built into Node - no server, no cloud).
// The event log is real history, so tables are only ever ADDED by new migrations, never dropped.
import { DatabaseSync } from 'node:sqlite'

const MIGRATIONS = [
  // 1: entries (your inputs) + events (the stat changes each input caused) + a small key/value store
  `
  CREATE TABLE entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,            -- prompt | file | hevy | manual | demo
    summary TEXT NOT NULL,           -- what you typed / file name / workout title
    details TEXT,                    -- extra info: Claude's notes, extracted facts, workout numbers
    created_at TEXT NOT NULL,        -- ISO time it was saved
    day TEXT NOT NULL,               -- the local day it counts for (YYYY-MM-DD)
    is_workout INTEGER NOT NULL DEFAULT 0,
    undone INTEGER NOT NULL DEFAULT 0,
    external_id TEXT                 -- Hevy workout id / stored upload name
  );
  CREATE INDEX entries_day ON entries (day);
  -- One entry per Hevy workout, ever (also after undo), so syncing never counts a workout twice.
  CREATE UNIQUE INDEX entries_external ON entries (source, external_id) WHERE external_id IS NOT NULL;
  CREATE TABLE events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL REFERENCES entries (id),
    stat TEXT NOT NULL,
    xp INTEGER NOT NULL,
    suggested_xp INTEGER NOT NULL,
    reason TEXT NOT NULL,
    activity TEXT,
    day TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX events_entry ON events (entry_id);
  CREATE INDEX events_day ON events (day);
  CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `
]

export function openDb(path: string): DatabaseSync {
  const db = new DatabaseSync(path)
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  const { user_version: version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  if (version > MIGRATIONS.length) throw new Error('stats.db was made by a newer version of Life Stats. Please update the app.')
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN')
    db.exec(MIGRATIONS[v])
    db.exec(`PRAGMA user_version = ${v + 1}`)
    db.exec('COMMIT')
  }
  return db
}
