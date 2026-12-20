import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_RULES } from '@shared/rules'
import type { Draft } from '@shared/types'
import { openDb } from '../src/main/db'
import { LifeService } from '../src/main/service'

const draft = (over: Partial<Draft> = {}): Draft => ({
  source: 'prompt',
  summary: 'ran 5k and read 40 pages',
  day: '2026-03-10',
  isWorkout: false,
  changes: [
    { stat: 'END', xp: 40, suggestedXp: 40, reason: '5k run', activity: 'run_5k', notes: [] },
    { stat: 'INT', xp: 25, suggestedXp: 25, reason: '40 pages', activity: 'read_30_pages', notes: [] }
  ],
  ...over
})

const service = () =>
  new LifeService(openDb(':memory:'), { loadRules: () => DEFAULT_RULES, characterName: () => 'Test', today: () => '2026-03-10' })

describe('event log', () => {
  it('saves entries with their events and reports the change', () => {
    const s = service()
    const report = s.commit([draft()])
    expect(report.entryIds).toHaveLength(1)
    expect(report.stats.map((x) => [x.stat, x.xp])).toEqual([
      ['END', 40],
      ['INT', 25]
    ])
    expect(report.newAchievements.map((a) => a.id)).toContain('first-step')
    const [logged] = s.store.recent()
    expect(logged.events.every((e) => e.entryId === logged.id)).toBe(true)
  })

  it('undo removes the XP, redo brings it back, nothing is deleted', () => {
    const s = service()
    const { entryIds } = s.commit([draft()])
    const undo = s.setUndone(entryIds[0], true)
    expect(undo.stats.find((x) => x.stat === 'END')!.xp).toBe(-40)
    expect(s.character().totalXp).toBe(0)
    expect(s.store.events()).toHaveLength(2)
    s.setUndone(entryIds[0], false)
    expect(s.character().totalXp).toBe(65)
  })

  it('clamps again on save, so edited numbers cannot pass the caps', () => {
    const s = service()
    s.commit([draft({ changes: [{ stat: 'STR', xp: 100000, suggestedXp: 100000, reason: 'x', activity: null, notes: [] }] })])
    const [ev] = s.store.events()
    expect(ev.xp).toBe(DEFAULT_RULES.limits.maxXpPerStatPerEntry)
    expect(ev.suggestedXp).toBe(100000)
  })

  it('applies diminishing returns across entries on the same day', () => {
    const s = service()
    s.commit([draft()])
    const preview = s.preview(draft())
    expect(preview.changes[0].xp).toBe(20)
  })

  it('applies the rules once, not twice, when saving a previewed draft', () => {
    const s = service()
    s.commit([draft()])
    const second = s.preview(draft())
    expect(second.changes[0].xp).toBe(20)
    s.commit([second])
    const ends = s.store.events().filter((e) => e.stat === 'END').map((e) => e.xp)
    expect(ends).toEqual([40, 20])
  })

  it('previews a batch with drafts on the same day counting against each other', () => {
    const [a, b] = service().previewMany([draft(), draft()])
    expect(a.changes[0].xp).toBe(40)
    expect(b.changes[0].xp).toBe(20)
  })

  it('never saves the same external id twice (also after undo)', () => {
    const s = service()
    const hevy = draft({ source: 'hevy', externalId: 'w-1', isWorkout: true })
    const first = s.commit([hevy])
    s.setUndone(first.entryIds[0], true)
    const again = s.commit([hevy, draft({ source: 'hevy', externalId: 'w-2' })])
    expect(again.entryIds).toHaveLength(1)
    expect(s.store.externalIds('hevy')).toEqual(new Set(['w-1', 'w-2']))
  })

  it('rejects invalid days', () => {
    expect(() => service().commit([draft({ day: 'yesterday' })])).toThrow(/Invalid day/)
  })
})

describe('database file', () => {
  let dir: string
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('keeps data across reopening', () => {
    dir = mkdtempSync(join(tmpdir(), 'life-stats-'))
    const path = join(dir, 'stats.db')
    const db1 = openDb(path)
    new LifeService(db1, { loadRules: () => DEFAULT_RULES, characterName: () => 'T' }).commit([draft()])
    db1.close() // Windows can't delete open files
    const db2 = openDb(path)
    expect(new LifeService(db2, { loadRules: () => DEFAULT_RULES, characterName: () => 'T' }).store.entries()).toHaveLength(1)
    db2.close()
  })
})
