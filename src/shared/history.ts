// History for the charts: each stat's level over time, from the same event log as everything else.
// Pure function (tested). Points are made only on days something changed, plus the first and last day,
// so even years of history stay small.
import { daysBetween } from './character'
import { characterLevel, levelFromXp } from './leveling'
import type { Rules } from './rules'
import type { Entry, XpEvent } from './types'

export interface HistoryPoint {
  day: string
  xp: number
  /** Level plus progress toward the next one, e.g. 7.4 (for a smooth line). */
  level: number
}

export interface StatHistory {
  id: string
  name: string
  color: string
  points: HistoryPoint[]
}

export interface History {
  firstDay: string | null
  lastDay: string
  stats: StatHistory[]
  character: HistoryPoint[]
}

const fractional = (xp: number, rules: Rules) => {
  const l = levelFromXp(xp, rules.leveling)
  return l.level + (l.xpForNext ? l.progress : 0)
}

export function buildHistory(entries: Entry[], events: XpEvent[], rules: Rules, today: string): History {
  const live = new Set(entries.filter((e) => !e.undone).map((e) => e.id))
  const known = new Set(rules.stats.map((s) => s.id))
  const evs = events.filter((e) => live.has(e.entryId) && known.has(e.stat) && e.day <= today).sort((a, b) => a.day.localeCompare(b.day))

  const days = [...new Set(evs.map((e) => e.day))]
  const firstDay = days[0] ?? null
  // Start one day before the first XP, so every line visibly starts at level 1.
  const start = firstDay ? shiftDay(firstDay, -1) : null
  const xp = new Map(rules.stats.map((s) => [s.id, 0]))
  const stats: StatHistory[] = rules.stats.map((s) => ({ id: s.id, name: s.name, color: s.color, points: [] }))
  const character: HistoryPoint[] = []

  const snapshot = (day: string) => {
    for (const s of stats) {
      const v = xp.get(s.id)!
      s.points.push({ day, xp: v, level: fractional(v, rules) })
    }
    const c = characterLevel([...xp.values()], rules.leveling)
    character.push({ day, xp: c.totalXp, level: c.level + (c.xpForNext ? c.progress : 0) })
  }

  if (start) snapshot(start)
  let i = 0
  for (const day of days) {
    while (i < evs.length && evs[i].day === day) {
      xp.set(evs[i].stat, xp.get(evs[i].stat)! + evs[i].xp)
      i++
    }
    snapshot(day)
  }
  if (start && days.at(-1) !== today) snapshot(today)
  return { firstDay: start, lastDay: today, stats, character }
}

/** YYYY-MM-DD plus n days. */
export function shiftDay(day: string, n: number): string {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10) + n))
  return d.toISOString().slice(0, 10)
}

/** Keeps the points inside [from, to], plus the value just before `from` so the line starts correctly. */
export function clipPoints(points: HistoryPoint[], from: string): HistoryPoint[] {
  const before = points.filter((p) => p.day < from).at(-1)
  const inside = points.filter((p) => p.day >= from)
  return before ? [{ ...before, day: from }, ...inside] : inside
}

export { daysBetween }
