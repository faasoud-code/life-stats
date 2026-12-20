// Talks to the Hevy API (https://api.hevyapp.com, docs: https://developers.hevy.com).
// Auth: your Hevy Pro API key in the "api-key" header. Workouts come 10 per page (the API's maximum).

export const HEVY_BASE = 'https://api.hevyapp.com'

export interface HevySet {
  index?: number
  type?: string // normal | warmup | dropset | failure
  weight_kg?: number | null
  reps?: number | null
  distance_meters?: number | null
  duration_seconds?: number | null
  rpe?: number | null
}

export interface HevyExercise {
  index?: number
  title?: string
  exercise_template_id?: string
  sets?: HevySet[]
}

export interface HevyWorkout {
  id: string
  title?: string
  start_time: string
  end_time: string
  exercises?: HevyExercise[]
}

export class HevyError extends Error {}

export type Fetch = typeof fetch

export class HevyClient {
  constructor(
    private key: string,
    private fetchFn: Fetch = fetch
  ) {}

  private async get<T>(path: string): Promise<T> {
    let res: Response
    try {
      res = await this.fetchFn(`${HEVY_BASE}${path}`, { headers: { 'api-key': this.key, accept: 'application/json' } })
    } catch {
      throw new HevyError('Could not reach Hevy. Check your internet connection.')
    }
    if (res.status === 401 || res.status === 403) throw new HevyError('Hevy refused the API key. Check it in Settings → Claude & keys (it needs Hevy Pro).')
    if (res.status === 429) throw new HevyError('Hevy is limiting requests right now. Try again in a minute.')
    if (!res.ok) throw new HevyError(`Hevy API error ${res.status}.`)
    return (await res.json()) as T
  }

  /** Cheap request to check that a key works. */
  async userInfo(): Promise<unknown> {
    return this.get('/v1/user/info')
  }

  async workoutCount(): Promise<number> {
    const r = await this.get<{ workout_count?: number }>('/v1/workouts/count')
    return Number(r.workout_count) || 0
  }

  /** One page of workouts (newest first). */
  async workouts(page: number): Promise<{ page: number; pageCount: number; workouts: HevyWorkout[] }> {
    const r = await this.get<{ page?: number; page_count?: number; workouts?: HevyWorkout[] }>(`/v1/workouts?page=${page}&pageSize=10`)
    return { page: Number(r.page) || page, pageCount: Number(r.page_count) || 0, workouts: Array.isArray(r.workouts) ? r.workouts : [] }
  }
}
