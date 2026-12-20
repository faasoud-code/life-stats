import { describe, expect, it } from 'vitest'
import { buildHistory, clipPoints, shiftDay } from '@shared/history'
import { totalXpForLevel } from '@shared/leveling'
import { DEFAULT_RULES } from '@shared/rules'
import type { Entry, XpEvent } from '@shared/types'

const entry = (id: number, day: string, undone = false): Entry => ({ id, source: 'prompt', summary: `e${id}`, createdAt: `${day}T10:00:00Z`, day, isWorkout: false, undone })
const ev = (id: number, e: Entry, stat: string, xp: number): XpEvent => ({ id, entryId: e.id, stat, xp, reason: '', activity: null, day: e.day, createdAt: e.createdAt })

describe('buildHistory', () => {
  it('makes one point per changed day, starting at level 1 the day before', () => {
    const a = entry(1, '2026-03-01')
    const b = entry(2, '2026-03-05')
    const lvl5 = totalXpForLevel(5, DEFAULT_RULES.leveling)
    const h = buildHistory([a, b], [ev(1, a, 'STR', lvl5), ev(2, b, 'INT', 30)], DEFAULT_RULES, '2026-03-10')
    const str = h.stats.find((s) => s.id === 'STR')!
    expect(h.firstDay).toBe('2026-02-28')
    expect(str.points.map((p) => [p.day, Math.floor(p.level)])).toEqual([
      ['2026-02-28', 1],
      ['2026-03-01', 5],
      ['2026-03-05', 5],
      ['2026-03-10', 5]
    ])
    expect(h.character.at(-1)!.xp).toBe(lvl5 + 30)
  })

  it('ignores undone entries and is empty without history', () => {
    const a = entry(1, '2026-03-01', true)
    expect(buildHistory([a], [ev(1, a, 'STR', 100)], DEFAULT_RULES, '2026-03-10').firstDay).toBeNull()
  })

  it('clips to a range, keeping the value from before it', () => {
    const pts = [
      { day: '2026-01-01', xp: 0, level: 1 },
      { day: '2026-02-01', xp: 50, level: 3 },
      { day: '2026-03-05', xp: 90, level: 4 }
    ]
    expect(clipPoints(pts, '2026-03-01')).toEqual([
      { day: '2026-03-01', xp: 50, level: 3 },
      { day: '2026-03-05', xp: 90, level: 4 }
    ])
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28')
  })
})
