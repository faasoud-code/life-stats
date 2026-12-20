// XP ↔ level math. Pure functions (no database, no window), so they are easy to test.
import type { Rules } from './rules'

export interface LevelInfo {
  level: number
  /** XP earned inside the current level. */
  xpIntoLevel: number
  /** XP needed for the whole current level (0 at max level). */
  xpForNext: number
  /** 0..1 progress toward the next level. */
  progress: number
}

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number, leveling: Rules['leveling']): number {
  return Math.round(leveling.baseXp * Math.pow(level, leveling.exponent))
}

/** Total XP needed to reach `level` (level 1 = 0 XP). */
export function totalXpForLevel(level: number, leveling: Rules['leveling']): number {
  let total = 0
  for (let l = 1; l < level; l++) total += xpToNext(l, leveling)
  return total
}

export function levelFromXp(xp: number, leveling: Rules['leveling']): LevelInfo {
  let level = 1
  let remaining = Math.max(0, xp)
  while (level < leveling.maxLevel) {
    const need = xpToNext(level, leveling)
    if (remaining < need) return { level, xpIntoLevel: remaining, xpForNext: need, progress: remaining / need }
    remaining -= need
    level++
  }
  return { level: leveling.maxLevel, xpIntoLevel: 0, xpForNext: 0, progress: 1 }
}

/**
 * Your character level: the level of your "average stat" (total XP ÷ number of stats).
 * So raising one stat helps, but a high character level needs all-round progress.
 */
export function characterLevel(statXp: number[], leveling: Rules['leveling']): LevelInfo & { totalXp: number } {
  const totalXp = statXp.reduce((a, b) => a + b, 0)
  const avg = statXp.length ? totalXp / statXp.length : 0
  return { ...levelFromXp(avg, leveling), totalXp }
}
