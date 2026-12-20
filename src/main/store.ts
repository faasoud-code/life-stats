// Reads and writes the event log. Every stat change is saved as an event pointing at its entry.
// Undo never deletes anything: it marks the entry as undone, and the stats are recalculated.
import type { DatabaseSync } from 'node:sqlite'
import { clampChanges, type DayEvent } from '@shared/clamp'
import type { Rules } from '@shared/rules'
import type { Draft, Entry, LoggedEntry, XpEvent } from '@shared/types'

interface EntryRow {
  id: number
  source: Entry['source']
  summary: string
  details: string | null
  created_at: string
  day: string
  is_workout: number
  undone: number
  external_id: string | null
}
interface EventRow {
  id: number
  entry_id: number
  stat: string
  xp: number
  suggested_xp: number
  reason: string
  activity: string | null
  day: string
  created_at: string
}

const toEntry = (r: EntryRow): Entry => ({
  id: r.id,
  source: r.source,
  summary: r.summary,
  details: r.details,
  createdAt: r.created_at,
  day: r.day,
  isWorkout: !!r.is_workout,
  undone: !!r.undone,
  externalId: r.external_id
})
const toEvent = (r: EventRow): XpEvent => ({
  id: r.id,
  entryId: r.entry_id,
  stat: r.stat,
  xp: r.xp,
  suggestedXp: r.suggested_xp,
  reason: r.reason,
  activity: r.activity,
  day: r.day,
  createdAt: r.created_at
})

const isDay = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)

export class Store {
  constructor(private db: DatabaseSync) {}

  entries(): Entry[] {
    return (this.db.prepare('SELECT * FROM entries ORDER BY id').all() as unknown as EntryRow[]).map(toEntry)
  }

  events(): XpEvent[] {
    return (this.db.prepare('SELECT * FROM events ORDER BY id').all() as unknown as EventRow[]).map(toEvent)
  }

  /** Newest first, with their stat changes. */
  recent(limit = 100, offset = 0): LoggedEntry[] {
    const rows = this.db
      .prepare('SELECT * FROM entries ORDER BY day DESC, id DESC LIMIT ? OFFSET ?')
      .all(limit, offset) as unknown as EntryRow[]
    const byEntry = this.db.prepare('SELECT * FROM events WHERE entry_id = ? ORDER BY id')
    return rows.map((r) => ({ ...toEntry(r), events: (byEntry.all(r.id) as unknown as EventRow[]).map(toEvent) }))
  }

  /** XP already earned on a day (not counting undone entries): the input for the daily caps. */
  dayEvents(day: string): DayEvent[] {
    return this.db
      .prepare(
        `SELECT ev.stat, ev.xp, ev.activity FROM events ev JOIN entries en ON en.id = ev.entry_id
         WHERE ev.day = ? AND en.undone = 0`
      )
      .all(day) as unknown as DayEvent[]
  }

  /** Applies the rules to a draft's suggested XP (for the preview). */
  clampDraft(draft: Draft, rules: Rules): Draft {
    return this.clampDrafts([draft], rules)[0]
  }

  /** Like clampDraft for a batch: drafts on the same day also count against each other (as when saved). */
  clampDrafts(drafts: Draft[], rules: Rules): Draft[] {
    const extra = new Map<string, DayEvent[]>()
    return drafts.map((draft) => {
      const earlier = extra.get(draft.day) ?? []
      const changes = clampChanges(
        draft.changes.map((c) => ({ stat: c.stat, xp: c.suggestedXp || c.xp, reason: c.reason, activity: c.activity })),
        rules,
        [...this.dayEvents(draft.day), ...earlier]
      )
      extra.set(draft.day, [...earlier, ...changes.map((c) => ({ stat: c.stat, xp: c.xp, activity: c.activity }))])
      return { ...draft, changes }
    })
  }

  /**
   * Saves a confirmed draft. The XP is clamped AGAIN here (your edits can't get past the caps).
   * Returns null when the draft's external id was already imported (e.g. a Hevy workout).
   */
  save(draft: Draft, rules: Rules, now = new Date()): Entry | null {
    if (!isDay(draft.day)) throw new Error(`Invalid day: ${draft.day}`)
    const createdAt = now.toISOString()
    this.db.exec('BEGIN')
    try {
      const externalId = draft.externalId ?? null
      if (externalId && this.hasExternal(draft.source, externalId)) {
        this.db.exec('ROLLBACK')
        return null
      }
      // Clamp against the day's XP: the user may have edited the numbers, and other entries may have been
      // saved since the preview.
      // Start from the suggestion (not the previewed number), or the rules would be applied twice.
      const changes = clampChanges(
        draft.changes.map((c) => ({ stat: c.stat, xp: c.suggestedXp || c.xp, reason: c.reason, activity: c.activity })),
        rules,
        this.dayEvents(draft.day)
      )
      const { lastInsertRowid } = this.db
        .prepare(
          'INSERT INTO entries (source, summary, details, created_at, day, is_workout, external_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run(draft.source, draft.summary.slice(0, 2000), draft.details ?? null, createdAt, draft.day, draft.isWorkout ? 1 : 0, externalId)
      const entryId = Number(lastInsertRowid)
      const insert = this.db.prepare(
        'INSERT INTO events (entry_id, stat, xp, suggested_xp, reason, activity, day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      // Use the suggestion from the original draft (Claude's number), so the log shows what was clamped.
      changes.forEach((c, i) => {
        if (c.xp <= 0) return
        const suggested = draft.changes[i]?.suggestedXp ?? c.suggestedXp
        insert.run(entryId, c.stat, c.xp, Math.max(suggested, c.xp), c.reason, c.activity, draft.day, createdAt)
      })
      this.db.exec('COMMIT')
      return this.entry(entryId)
    } catch (err) {
      if (this.db.isTransaction) this.db.exec('ROLLBACK')
      throw err
    }
  }

  entry(id: number): Entry | null {
    const row = this.db.prepare('SELECT * FROM entries WHERE id = ?').get(id) as unknown as EntryRow | undefined
    return row ? toEntry(row) : null
  }

  setUndone(id: number, undone: boolean): void {
    this.db.prepare('UPDATE entries SET undone = ? WHERE id = ?').run(undone ? 1 : 0, id)
  }

  hasExternal(source: string, externalId: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM entries WHERE source = ? AND external_id = ?').get(source, externalId)
  }

  /** All external ids already saved for a source (e.g. every imported Hevy workout id). */
  externalIds(source: string): Set<string> {
    const rows = this.db.prepare('SELECT external_id FROM entries WHERE source = ? AND external_id IS NOT NULL').all(source) as {
      external_id: string
    }[]
    return new Set(rows.map((r) => r.external_id))
  }

  /** External ids that start with a prefix (e.g. a file fingerprint shared by several daily entries). */
  externalIdsWithPrefix(source: string, prefix: string): string[] {
    const rows = this.db
      .prepare("SELECT external_id FROM entries WHERE source = ? AND (external_id = ? OR external_id LIKE ? ESCAPE '\\')")
      .all(source, prefix, prefix.replace(/[\\%_]/g, (c) => '\\' + c) + '#%') as { external_id: string }[]
    return rows.map((r) => r.external_id)
  }

  kvGet<T>(key: string): T | undefined {
    const row = this.db.prepare('SELECT value FROM kv WHERE key = ?').get(key) as { value: string } | undefined
    if (!row) return undefined
    try {
      return JSON.parse(row.value) as T
    } catch {
      return undefined
    }
  }

  kvSet(key: string, value: unknown): void {
    this.db.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value))
  }
}
