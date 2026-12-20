// A pretend Hevy server (LIFE_FAKE_HEVY=1, and in tests): answers like the real API with generated
// workouts, so syncing can be tried without a Hevy Pro key. Never used otherwise.
import type { Fetch, HevyWorkout } from './api'

export function fakeWorkouts(count = 34, now = new Date()): HevyWorkout[] {
  const list: HevyWorkout[] = []
  for (let i = 0; i < count; i++) {
    const start = new Date(now.getTime() - (count - i) * 2.2 * 86400000)
    start.setHours(18, 0, 0, 0)
    const end = new Date(start.getTime() + 55 * 60000)
    const bench = 60 + Math.floor(i / 4) * 2.5 // slowly getting stronger: PRs now and then
    const push = i % 2 === 0
    list.push({
      id: `fake-${String(i).padStart(4, '0')}`,
      title: push ? 'Push Day' : 'Pull + Cardio',
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      exercises: push
        ? [
            {
              title: 'Bench Press (Barbell)',
              exercise_template_id: 'BENCH',
              sets: [
                { type: 'warmup', weight_kg: 40, reps: 10 },
                { type: 'normal', weight_kg: bench, reps: 8 },
                { type: 'normal', weight_kg: bench, reps: 7 },
                { type: 'normal', weight_kg: bench, reps: 6 }
              ]
            },
            { title: 'Overhead Press (Barbell)', exercise_template_id: 'OHP', sets: [{ type: 'normal', weight_kg: 40, reps: 8 }, { type: 'normal', weight_kg: 40, reps: 8 }] }
          ]
        : [
            { title: 'Lat Pulldown (Cable)', exercise_template_id: 'LAT', sets: [{ type: 'normal', weight_kg: 55, reps: 10 }, { type: 'normal', weight_kg: 55, reps: 10 }] },
            { title: 'Treadmill', exercise_template_id: 'TREAD', sets: [{ type: 'normal', duration_seconds: 1200, distance_meters: 3000 }] }
          ]
    })
  }
  return list.reverse() // newest first, like Hevy
}

/** A fetch() that serves the given workouts the way api.hevyapp.com does. Counts requests for tests. */
export function fakeHevyFetch(workouts: HevyWorkout[], stats = { requests: 0 }): Fetch {
  return (async (input: string | URL | Request) => {
    stats.requests++
    const url = new URL(String(input))
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
    if (url.pathname === '/v1/user/info') return json({ data: { name: 'Fake' } })
    if (url.pathname === '/v1/workouts/count') return json({ workout_count: workouts.length })
    if (url.pathname === '/v1/workouts') {
      const page = Number(url.searchParams.get('page')) || 1
      const size = Number(url.searchParams.get('pageSize')) || 10
      if (size > 10) return new Response('Invalid page size', { status: 400 })
      const pageCount = Math.max(1, Math.ceil(workouts.length / size))
      return json({ page, page_count: pageCount, workouts: workouts.slice((page - 1) * size, page * size) })
    }
    return new Response('not found', { status: 404 })
  }) as Fetch
}
