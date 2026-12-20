import { describe, expect, it } from 'vitest'
import { clampChanges } from '@shared/clamp'
import { DEFAULT_RULES, mergeRules } from '@shared/rules'

const ch = (stat: string, xp: number, activity: string | null = null) => ({ stat, xp, reason: 'r', activity })

describe('clampChanges', () => {
  it('passes normal suggestions through unchanged', () => {
    const [c] = clampChanges([ch('END', 40, 'run_5k')], DEFAULT_RULES, [])
    expect(c).toMatchObject({ stat: 'END', xp: 40, suggestedXp: 40, notes: [] })
  })

  it('one entry can never give 10 levels', () => {
    const out = clampChanges([ch('INT', 999999), ch('STR', 999999), ch('VIT', 999999)], DEFAULT_RULES, [])
    const { maxXpPerStatPerEntry, maxXpPerEntry } = DEFAULT_RULES.limits
    expect(out[0].xp).toBe(maxXpPerStatPerEntry)
    expect(out.reduce((s, c) => s + c.xp, 0)).toBe(maxXpPerEntry)
    expect(out[2].notes.join()).toMatch(/total cap/)
  })

  it('caps the same stat across one entry', () => {
    const out = clampChanges([ch('STR', 100), ch('STR', 100)], DEFAULT_RULES, [])
    expect(out.map((c) => c.xp)).toEqual([100, DEFAULT_RULES.limits.maxXpPerStatPerEntry - 100])
  })

  it('applies diminishing returns for repeats on the same day', () => {
    const earlier = [{ stat: 'END', xp: 40, activity: 'run_5k' }]
    const [c] = clampChanges([ch('END', 40, 'run_5k')], DEFAULT_RULES, earlier)
    expect(c.xp).toBe(20) // second time today: 50%
    const many = Array.from({ length: 5 }, () => ({ stat: 'END', xp: 1, activity: 'run_5k' }))
    expect(clampChanges([ch('END', 40, 'run_5k')], DEFAULT_RULES, many)[0].xp).toBe(4) // last factor repeats: 10%
  })

  it('applies the daily cap per stat', () => {
    const earlier = [{ stat: 'INT', xp: DEFAULT_RULES.limits.maxXpPerStatPerDay - 10, activity: null }]
    const [c] = clampChanges([ch('INT', 50)], DEFAULT_RULES, earlier)
    expect(c.xp).toBe(10)
    expect(c.notes.join()).toMatch(/per day/)
  })

  it('drops unknown stats and fixes bad numbers', () => {
    const out = clampChanges([ch('XYZ', 10), ch('str', -5), ch('VIT', NaN), ch('WIS', 12.6)], DEFAULT_RULES, [])
    expect(out.map((c) => [c.stat, c.xp])).toEqual([
      ['STR', 0],
      ['VIT', 0],
      ['WIS', 13]
    ])
  })

  it('follows your own limits', () => {
    const rules = mergeRules({ limits: { maxXpPerStatPerEntry: 5 } })
    expect(clampChanges([ch('CHA', 50)], rules, [])[0].xp).toBe(5)
  })
})
