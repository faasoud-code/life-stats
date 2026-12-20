// Builds your whole character (levels, streaks, achievements, level-up moments) from the event log.
// Nothing here is stored: it is recalculated from the entries + XP events every time,
// so undoing an entry or changing rules.json is always reflected correctly.
import { characterLevel, levelFromXp } from './leveling'
import type { Rules } from './rules'
import type { AchievementState, Character, Entry, LevelUp, StatState, XpEvent } from './types'

/** Local date as YYYY-MM-DD. */
export function dayOf(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

/** Whole days from day a to day b (both YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  const t = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))
  return Math.round((t(b) - t(a)) / 86400000)
}

/** Longest run of consecutive days, and the current run (ending today or yesterday). */
export function streaks(days: Iterable<string>, today: string): { current: number; best: number; reachedOn: Map<number, string> } {
  const sorted = [...new Set(days)].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  const reachedOn = new Map<number, string>() // streak length → first day it was reached
  for (const d of sorted) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1
    if (!reachedOn.has(run)) reachedOn.set(run, d)
    best = Math.max(best, run)
    prev = d
  }
  const current = prev && daysBetween(prev, today) <= 1 ? run : 0
  return { current, best, reachedOn }
}

export interface BuildOptions {
  name: string
  today: string
  demo?: boolean
}

export function buildCharacter(entries: Entry[], events: XpEvent[], rules: Rules, opts: BuildOptions): Character {
  const live = new Map(entries.filter((e) => !e.undone).map((e) => [e.id, e]))
  const evs = events
    .filter((e) => live.has(e.entryId) && rules.stats.some((s) => s.id === e.stat))
    .sort((a, b) => a.day.localeCompare(b.day) || a.createdAt.localeCompare(b.createdAt) || a.id - b.id)

  // Walk through history in order to find every level-up moment.
  const xp = new Map(rules.stats.map((s) => [s.id, 0]))
  const levelUps: LevelUp[] = []
  let charLevel = 1
  for (const e of evs) {
    const before = levelFromXp(xp.get(e.stat)!, rules.leveling).level
    xp.set(e.stat, xp.get(e.stat)! + e.xp)
    const after = levelFromXp(xp.get(e.stat)!, rules.leveling).level
    const summary = live.get(e.entryId)?.summary ?? ''
    for (let l = before + 1; l <= after; l++) levelUps.push({ stat: e.stat, level: l, day: e.day, entryId: e.entryId, summary })
    const c = characterLevel([...xp.values()], rules.leveling).level
    for (let l = charLevel + 1; l <= c; l++) levelUps.push({ stat: 'CHAR', level: l, day: e.day, entryId: e.entryId, summary })
    charLevel = Math.max(charLevel, c)
  }

  const stats: StatState[] = rules.stats.map((def) => {
    const mine = evs.filter((e) => e.stat === def.id && e.xp > 0)
    const s = streaks(
      mine.map((e) => e.day),
      opts.today
    )
    const lastDay = mine.length ? mine[mine.length - 1].day : null
    let total = xp.get(def.id)!
    // Optional decay: after `graceDays` without activity, lose xpPerDay, but never drop a level.
    let decay = 0
    if (rules.decay.enabled && lastDay) {
      const idle = daysBetween(lastDay, opts.today) - rules.decay.graceDays
      if (idle > 0) {
        const info = levelFromXp(total, rules.leveling)
        decay = Math.min(idle * rules.decay.xpPerDay, info.xpIntoLevel)
        total -= decay
      }
    }
    const info = levelFromXp(total, rules.leveling)
    return { ...def, xp: total, ...info, streak: s.current, bestStreak: s.best, lastDay, decay }
  })

  const char = characterLevel(
    stats.map((s) => s.xp),
    rules.leveling
  )
  const liveEntries = [...live.values()].sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id)
  const workouts = liveEntries.filter((e) => e.isWorkout)
  const achievements = rules.achievements.map((a): AchievementState => {
    let progress = 0
    let unlockedAt: string | null = null
    const countBased = (list: { day: string }[]) => {
      progress = list.length / a.count
      if (list.length >= a.count) unlockedAt = list[a.count - 1].day
    }
    switch (a.type) {
      case 'entries':
        countBased(liveEntries)
        break
      case 'workouts':
        countBased(workouts)
        break
      case 'statXp': {
        let sum = 0
        for (const e of evs) {
          if (e.stat !== a.stat) continue
          sum += e.xp
          if (sum >= a.count && !unlockedAt) unlockedAt = e.day
        }
        progress = sum / a.count
        break
      }
      case 'streak': {
        for (const def of rules.stats) {
          const s = streaks(
            evs.filter((e) => e.stat === def.id && e.xp > 0).map((e) => e.day),
            opts.today
          )
          progress = Math.max(progress, s.best / a.count)
          const d = s.reachedOn.get(a.count)
          if (d && (!unlockedAt || d < unlockedAt)) unlockedAt = d
        }
        break
      }
      case 'allStatsLevel': {
        progress = Math.min(...stats.map((s) => s.level)) / a.count
        if (progress >= 1) {
          // The day the last stat reached that level.
          const days = rules.stats.map((s) => levelUps.find((u) => u.stat === s.id && u.level === a.count)?.day ?? '')
          unlockedAt = days.sort().at(-1) || opts.today
        }
        break
      }
      case 'characterLevel':
        progress = char.level / a.count
        if (progress >= 1) unlockedAt = levelUps.find((u) => u.stat === 'CHAR' && u.level === a.count)?.day ?? opts.today
        break
    }
    return { id: a.id, title: a.title, description: a.description, unlockedAt, progress: Math.min(1, progress) }
  })

  const unlocked = achievements.filter((a) => a.unlockedAt).sort((a, b) => a.unlockedAt!.localeCompare(b.unlockedAt!))
  return {
    name: opts.name,
    title: unlocked.at(-1)?.title ?? 'Novice',
    level: char.level,
    xpIntoLevel: char.xpIntoLevel,
    xpForNext: char.xpForNext,
    progress: char.progress,
    totalXp: char.totalXp,
    stats,
    achievements,
    levelUps,
    entryCount: liveEntries.length,
    workoutCount: workouts.length,
    demo: !!opts.demo
  }
}
