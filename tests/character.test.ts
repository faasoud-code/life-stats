import { describe, expect, it } from 'vitest'
import { buildCharacter, daysBetween, streaks } from '@shared/character'
import { totalXpForLevel } from '@shared/leveling'
import { DEFAULT_RULES, mergeRules } from '@shared/rules'
import type { Entry, XpEvent } from '@shared/types'
import { demoData } from '../src/main/demo'

let nextId = 1
function entry(day: string, extra: Partial<Entry> = {}): Entry {
  return { id: nextId++, source: 'prompt', summary: 'x', createdAt: `${day}T10:00:00Z`, day, isWorkout: false, undone: false, ...extra }
}
function ev(e: Entry, stat: string, xp: number): XpEvent {
  return { id: nextId++, entryId: e.id, stat, xp, reason: 'r', activity: null, day: e.day, createdAt: e.createdAt }
}
const opts = { name: 'Test', today: '2026-03-10' }

describe('streaks', () => {
  it('counts consecutive days ending today or yesterday', () => {
    expect(streaks(['2026-03-08', '2026-03-09', '2026-03-10'], '2026-03-10').current).toBe(3)
    expect(streaks(['2026-03-08', '2026-03-09'], '2026-03-10').current).toBe(2)
    expect(streaks(['2026-03-07'], '2026-03-10').current).toBe(0)
    expect(streaks(['2026-03-01', '2026-03-02', '2026-03-05'], '2026-03-10').best).toBe(2)
  })
  it('handles month boundaries', () => {
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1)
  })
})

describe('buildCharacter', () => {
  it('sums XP per stat and finds level-ups', () => {
    const a = entry('2026-03-01')
    const b = entry('2026-03-02')
    const c = buildCharacter([a, b], [ev(a, 'STR', 50), ev(b, 'STR', 50)], DEFAULT_RULES, opts)
    const str = c.stats.find((s) => s.id === 'STR')!
    expect(str.xp).toBe(100)
    expect(str.level).toBeGreaterThan(1)
    expect(c.levelUps.filter((u) => u.stat === 'STR').map((u) => u.level)).toEqual(
      Array.from({ length: str.level - 1 }, (_, i) => i + 2)
    )
  })

  it('ignores undone entries completely', () => {
    const a = entry('2026-03-01', { undone: true })
    const c = buildCharacter([a], [ev(a, 'INT', 500)], DEFAULT_RULES, opts)
    expect(c.totalXp).toBe(0)
    expect(c.entryCount).toBe(0)
    expect(c.levelUps).toEqual([])
  })

  it('unlocks count achievements on the right day', () => {
    const list = Array.from({ length: 10 }, (_, i) => entry(`2026-02-${String(i + 1).padStart(2, '0')}`, { isWorkout: true }))
    const c = buildCharacter(list, list.map((e) => ev(e, 'STR', 10)), DEFAULT_RULES, opts)
    expect(c.achievements.find((a) => a.id === 'iron-initiate')!.unlockedAt).toBe('2026-02-10')
    expect(c.achievements.find((a) => a.id === 'week-warrior')!.unlockedAt).toBe('2026-02-07')
    expect(c.achievements.find((a) => a.id === 'iron-veteran')!).toMatchObject({ unlockedAt: null, progress: 0.1 })
    expect(c.workoutCount).toBe(10)
  })

  it('decay (when on) never drops a level', () => {
    const rules = mergeRules({ decay: { enabled: true, graceDays: 5, xpPerDay: 1000 } })
    const xp = totalXpForLevel(5, rules.leveling) + 20
    const a = entry('2026-01-01')
    const c = buildCharacter([a], [ev(a, 'VIT', xp)], rules, opts)
    const vit = c.stats.find((s) => s.id === 'VIT')!
    expect(vit.level).toBe(5)
    expect(vit.decay).toBe(20)
  })

  it('builds the demo character', () => {
    const { entries, events } = demoData(DEFAULT_RULES, new Date(2026, 2, 10))
    const c = buildCharacter(entries, events, DEFAULT_RULES, { ...opts, demo: true })
    expect(c.level).toBeGreaterThan(3)
    expect(c.stats.every((s) => s.level >= 1)).toBe(true)
  })
})
