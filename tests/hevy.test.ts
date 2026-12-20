import { describe, expect, it } from 'vitest'
import { DEFAULT_RULES } from '@shared/rules'
import { HevyClient, type HevyWorkout } from '../src/main/hevy/api'
import { findPrs, workoutStats, workoutToDraft } from '../src/main/hevy/convert'
import { fakeHevyFetch, fakeWorkouts } from '../src/main/hevy/fake'
import { prepareHevySync } from '../src/main/hevy/sync'
import { openDb } from '../src/main/db'
import { LifeService } from '../src/main/service'

const workout = (over: Partial<HevyWorkout> = {}): HevyWorkout => ({
  id: 'w1',
  title: 'Leg Day',
  start_time: '2026-03-01T17:00:00Z',
  end_time: '2026-03-01T18:00:00Z',
  exercises: [
    {
      title: 'Squat (Barbell)',
      exercise_template_id: 'SQ',
      sets: [
        { type: 'warmup', weight_kg: 60, reps: 10 },
        { type: 'normal', weight_kg: 100, reps: 5 },
        { type: 'normal', weight_kg: 100, reps: 5 }
      ]
    },
    { title: 'Bike', exercise_template_id: 'BIKE', sets: [{ type: 'normal', duration_seconds: 600, distance_meters: 4000 }] }
  ],
  ...over
})

const service = () => new LifeService(openDb(':memory:'), { loadRules: () => DEFAULT_RULES, characterName: () => 'T' })

describe('workout conversion', () => {
  it('counts volume without warm-ups, cardio and time', () => {
    const s = workoutStats(workout())
    expect(s).toMatchObject({ minutes: 60, workingSets: 2, volumeKg: 1000, cardioMinutes: 10, distanceKm: 4 })
    expect(s.bests.SQ).toBeCloseTo(100 * (1 + 5 / 30))
  })

  it('turns a workout into STR / END / DIS XP with the rules.json formulas', () => {
    const h = DEFAULT_RULES.hevy
    const d = workoutToDraft(workout(), workoutStats(workout()), ['SQ'], DEFAULT_RULES, ['Squat (Barbell)'])
    const xp = Object.fromEntries(d.changes.map((c) => [c.stat, c.xp]))
    expect(xp.STR).toBe(Math.round(h.strBase + h.strPerTonne * 1 + h.strPerPr))
    expect(xp.END).toBe(Math.round(h.endPerCardioMinute * 10 + h.endPerWorkoutMinute * 60))
    expect(xp.DIS).toBe(h.disPerWorkout)
    expect(d).toMatchObject({ source: 'hevy', externalId: 'w1', isWorkout: true, summary: 'Leg Day' })
    expect(d.details).toContain('PRs: Squat (Barbell)')
  })

  it('only counts a PR when an earlier workout had the exercise and was beaten', () => {
    const s = workoutStats(workout())
    expect(findPrs(s, {})).toEqual([]) // first time ever: not a PR
    expect(findPrs(s, { SQ: 90 })).toEqual(['SQ'])
    expect(findPrs(s, { SQ: 200 })).toEqual([])
  })

  it('survives odd data', () => {
    const s = workoutStats({ id: 'x', start_time: 'nope', end_time: 'nope', exercises: [{ sets: [{ weight_kg: null, reps: null }] }] })
    expect(s).toMatchObject({ minutes: 0, volumeKg: 0, workingSets: 0 })
  })
})

describe('Hevy sync', () => {
  it('imports the whole history in one go, 10 per page, and then nothing twice', async () => {
    const all = fakeWorkouts(34, new Date('2026-03-10T12:00:00Z'))
    const stats = { requests: 0 }
    const client = new HevyClient('k', fakeHevyFetch(all, stats))
    const s = service()
    const pages: number[] = []

    const first = await prepareHevySync(client, s, (p) => pages.push(p.page))
    expect(first.drafts).toHaveLength(34)
    expect(pages).toEqual([1, 2, 3, 4])
    expect(first.drafts[0].day < first.drafts.at(-1)!.day).toBe(true) // oldest first
    expect(first.drafts.some((d) => d.details?.includes('PRs: Bench Press'))).toBe(true)
    s.commit(first.drafts)
    expect(s.character().workoutCount).toBe(34)

    // A new workout appears: the next sync stops after the first page and only returns the new one.
    const newer = { ...all[0], id: 'brand-new', start_time: '2026-03-10T17:00:00Z', end_time: '2026-03-10T18:00:00Z' }
    stats.requests = 0
    const second = await prepareHevySync(new HevyClient('k', fakeHevyFetch([newer, ...all], stats)), s)
    expect(second.drafts.map((d) => d.externalId)).toEqual(['brand-new'])
    expect(second.alreadyImported).toBe(34)
    expect(stats.requests).toBeLessThanOrEqual(3) // count + page 1 + page 2

    s.commit(second.drafts)
    const third = await prepareHevySync(new HevyClient('k', fakeHevyFetch([newer, ...all])), s)
    expect(third.drafts).toEqual([])
  })

  it('gives friendly errors for a wrong key', async () => {
    const refuse = (async () => new Response('no', { status: 401 })) as typeof fetch
    await expect(new HevyClient('bad', refuse).userInfo()).rejects.toThrow(/refused the API key/)
    const offline = (async () => {
      throw new TypeError('fetch failed')
    }) as typeof fetch
    await expect(new HevyClient('k', offline).workoutCount()).rejects.toThrow(/Could not reach Hevy/)
  })
})
