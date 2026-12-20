import { describe, expect, it } from 'vitest'
import { DEFAULT_RULES, mergeRules } from '@shared/rules'

describe('rules', () => {
  it('has the seven default stats', () => {
    expect(DEFAULT_RULES.stats.map((s) => s.id)).toEqual(['STR', 'END', 'VIT', 'INT', 'WIS', 'CHA', 'DIS'])
    expect(DEFAULT_RULES.decay.enabled).toBe(false)
  })

  it('drops comment keys', () => {
    expect(DEFAULT_RULES.limits).not.toHaveProperty('_comment')
    expect(DEFAULT_RULES.activities).not.toHaveProperty('_comment')
  })

  it('lets you replace the stat list', () => {
    const r = mergeRules({ stats: [{ id: 'luk', name: 'Luck', color: '#00ff00' }, { id: 'STR', name: 'Strength' }] })
    expect(r.stats.map((s) => s.id)).toEqual(['LUK', 'STR'])
    // activities for removed stats disappear
    expect(Object.values(r.activities).every((a) => a.stat === 'STR')).toBe(true)
  })

  it('ignores broken values and keeps the defaults', () => {
    const r = mergeRules({
      stats: 'nope',
      leveling: { baseXp: 'big', exponent: 99 },
      limits: { maxXpPerEntry: -5, maxXpPerStatPerDay: 500 },
      decay: { enabled: true, graceDays: 'x' },
      diminishingReturns: { sameActivityPerDay: [1, 7] }
    })
    expect(r.stats).toHaveLength(7)
    expect(r.leveling.baseXp).toBe(DEFAULT_RULES.leveling.baseXp)
    expect(r.limits.maxXpPerEntry).toBe(DEFAULT_RULES.limits.maxXpPerEntry)
    expect(r.limits.maxXpPerStatPerDay).toBe(500)
    expect(r.decay).toMatchObject({ enabled: true, graceDays: DEFAULT_RULES.decay.graceDays })
    expect(r.diminishingReturns.sameActivityPerDay).toEqual(DEFAULT_RULES.diminishingReturns.sameActivityPerDay)
  })

  it('adds your own activities next to the defaults', () => {
    const r = mergeRules({ activities: { climbing_session: { stat: 'str', xp: 30, per: 'bouldering session' } } })
    expect(r.activities.climbing_session).toEqual({ stat: 'STR', xp: 30, per: 'bouldering session' })
    expect(r.activities.run_5k).toBeDefined()
  })
})

describe('rules.json decay switch', () => {
  it('changes only decay.enabled and keeps your other edits', async () => {
    const { mkdtempSync, readFileSync, rmSync, writeFileSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { join } = await import('node:path')
    const { setDecayEnabled, loadRules } = await import('../src/main/rulesFile')
    const dir = mkdtempSync(join(tmpdir(), 'life-rules-'))
    const path = join(dir, 'rules.json')
    writeFileSync(path, JSON.stringify({ limits: { maxXpPerEntry: 99 }, decay: { graceDays: 5 } }))
    setDecayEnabled(path, true)
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ limits: { maxXpPerEntry: 99 }, decay: { graceDays: 5, enabled: true } })
    expect(loadRules(path).decay).toMatchObject({ enabled: true, graceDays: 5 })
    writeFileSync(path, '{ broken')
    expect(() => setDecayEnabled(path, false)).toThrow(/not valid JSON/)
    expect(readFileSync(path, 'utf8')).toBe('{ broken')
    rmSync(dir, { recursive: true, force: true })
  })
})
