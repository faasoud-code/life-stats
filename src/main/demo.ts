// Fake history for trying the app out (LIFE_DEMO=1, or `npm run dev -- --demo`).
// Always the same (seeded), so screenshots and tests are stable. Never written to the database.
import { dayOf } from '@shared/character'
import type { Rules } from '@shared/rules'
import type { Entry, XpEvent } from '@shared/types'

function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

const SAMPLES: { text: string; gains: [string, string, number][]; workout?: boolean; chance: number }[] = [
  { text: 'Push day: bench, OHP, dips', gains: [['STR', 'strength_workout', 35], ['DIS', 'kept_commitment', 8]], workout: true, chance: 0.4 },
  { text: 'Ran 5k before work', gains: [['END', 'run_5k', 40]], chance: 0.3 },
  { text: 'Read 40 pages of a novel', gains: [['INT', 'read_30_pages', 25]], chance: 0.5 },
  { text: 'Slept 8 hours', gains: [['VIT', 'sleep_8h', 15]], chance: 0.6 },
  { text: 'Journaled for 15 minutes', gains: [['WIS', 'journal_entry', 15]], chance: 0.35 },
  { text: 'Dinner with friends', gains: [['CHA', 'social_time', 20]], chance: 0.2 },
  { text: 'Studied TypeScript for an hour', gains: [['INT', 'study_1h', 30]], chance: 0.3 },
  { text: 'Meditated 10 minutes', gains: [['WIS', 'meditation_10min', 10]], chance: 0.3 },
  { text: '12,000 steps', gains: [['END', 'walk_10k_steps', 22]], chance: 0.3 }
]

export function demoData(rules: Rules, today = new Date(), days = 120): { entries: Entry[]; events: XpEvent[] } {
  const rand = seeded(42)
  const entries: Entry[] = []
  const events: XpEvent[] = []
  const stats = new Set(rules.stats.map((s) => s.id))
  for (let i = days; i >= 0; i--) {
    const date = new Date(today)
    date.setDate(date.getDate() - i)
    const day = dayOf(date)
    for (const s of SAMPLES) {
      if (rand() > s.chance) continue
      const id = entries.length + 1
      const createdAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 8 + Math.floor(rand() * 12)).toISOString()
      entries.push({ id, source: 'demo', summary: s.text, createdAt, day, isWorkout: !!s.workout, undone: false })
      for (const [stat, activity, xp] of s.gains) {
        if (!stats.has(stat)) continue
        events.push({ id: events.length + 1, entryId: id, stat, xp, reason: s.text, activity, day, createdAt })
      }
    }
  }
  return { entries, events }
}

/** Fills an (in-memory) database with the fake history, for demo mode. */
export function seedDemo(db: import('node:sqlite').DatabaseSync, rules: Rules): void {
  const { entries, events } = demoData(rules)
  const addEntry = db.prepare('INSERT INTO entries (id, source, summary, created_at, day, is_workout) VALUES (?, ?, ?, ?, ?, ?)')
  const addEvent = db.prepare(
    'INSERT INTO events (entry_id, stat, xp, suggested_xp, reason, activity, day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
  db.exec('BEGIN')
  for (const e of entries) addEntry.run(e.id, e.source, e.summary, e.createdAt, e.day, e.isWorkout ? 1 : 0)
  for (const e of events) addEvent.run(e.entryId, e.stat, e.xp, e.xp, e.reason, e.activity, e.day, e.createdAt)
  db.exec('COMMIT')
}
