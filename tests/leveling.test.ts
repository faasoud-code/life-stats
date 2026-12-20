import { describe, expect, it } from 'vitest'
import { characterLevel, levelFromXp, totalXpForLevel, xpToNext } from '@shared/leveling'
import { DEFAULT_RULES } from '@shared/rules'

const L = DEFAULT_RULES.leveling

describe('leveling', () => {
  it('starts at level 1 with 0 XP', () => {
    expect(levelFromXp(0, L)).toMatchObject({ level: 1, xpIntoLevel: 0 })
    expect(levelFromXp(-50, L).level).toBe(1)
  })

  it('levels up exactly at the threshold', () => {
    const need = xpToNext(1, L)
    expect(levelFromXp(need - 1, L).level).toBe(1)
    expect(levelFromXp(need, L)).toMatchObject({ level: 2, xpIntoLevel: 0 })
  })

  it('round-trips totalXpForLevel', () => {
    for (const lvl of [2, 5, 10, 30, 60]) expect(levelFromXp(totalXpForLevel(lvl, L), L).level).toBe(lvl)
  })

  it('caps at the max level', () => {
    const info = levelFromXp(1e12, L)
    expect(info).toMatchObject({ level: L.maxLevel, progress: 1 })
  })

  it('steady pace: ~level 30 takes roughly a year of consistent effort (~20k XP)', () => {
    const xp30 = totalXpForLevel(30, L)
    expect(xp30).toBeGreaterThan(12000)
    expect(xp30).toBeLessThan(30000)
  })

  it('character level is the level of the average stat', () => {
    const lvl10 = totalXpForLevel(10, L)
    expect(characterLevel([lvl10, lvl10, lvl10], L).level).toBe(10)
    expect(characterLevel([lvl10 * 3, 0, 0], L).level).toBe(10)
    expect(characterLevel([], L).level).toBe(1)
  })
})
