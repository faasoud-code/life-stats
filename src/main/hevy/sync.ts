// "Sync Hevy": fetch your workouts, keep only the ones not imported yet (by workout id), and turn them
// into drafts for ONE confirmation. The first sync pages through your whole history (10 per page);
// later syncs stop as soon as a page contains only workouts that were already imported.
import type { HevySyncResult } from '@shared/api'
import type { LifeService } from '../service'
import type { HevyClient, HevyWorkout } from './api'
import { findPrs, workoutStats, workoutToDraft, type ExerciseBests } from './convert'

/** Cache of each Hevy workout's best lifts, used to recognise PRs. Not XP, just Hevy data. */
type BestsCache = Record<string, { start: string; bests: ExerciseBests }>

const CACHE_KEY = 'hevy.bests'
const FULL_SYNC_KEY = 'hevy.fullSyncDone'
const LAST_SYNC_KEY = 'hevy.lastSync'
const MAX_PAGES = 1000 // 10,000 workouts: a safety stop, never reached in practice


export type SyncProgress = (p: { page: number; pageCount: number }) => void

export async function prepareHevySync(client: HevyClient, service: LifeService, onProgress?: SyncProgress): Promise<HevySyncResult> {
  const store = service.store
  const imported = store.externalIds('hevy')
  const cache = store.kvGet<BestsCache>(CACHE_KEY) ?? {}
  const fullSyncDone = store.kvGet<boolean>(FULL_SYNC_KEY) === true
  const total = await client.workoutCount()

  const fresh: HevyWorkout[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const r = await client.workouts(page)
    onProgress?.({ page, pageCount: r.pageCount })
    for (const w of r.workouts) {
      if (!w?.id || !w.start_time) continue
      cache[w.id] = { start: w.start_time, bests: workoutStats(w).bests }
      if (!imported.has(w.id)) fresh.push(w)
    }
    const allKnown = r.workouts.length > 0 && r.workouts.every((w) => imported.has(w.id))
    if (page >= r.pageCount || r.workouts.length === 0 || (fullSyncDone && allKnown)) break
  }

  // Oldest first, so PRs are judged against everything that came before.
  fresh.sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time))
  const freshIds = new Set(fresh.map((w) => w.id))
  const timeline = Object.entries(cache).sort(([, a], [, b]) => Date.parse(a.start) - Date.parse(b.start))
  const running: ExerciseBests = {}
  const prsFor = new Map<string, string[]>()
  for (const [id, item] of timeline) {
    if (freshIds.has(id)) prsFor.set(id, findPrs({ bests: item.bests } as ReturnType<typeof workoutStats>, running))
    for (const [ex, v] of Object.entries(item.bests)) running[ex] = Math.max(running[ex] ?? 0, v)
  }

  const rules = service.rules()
  const drafts = fresh.map((w) => {
    const prs = prsFor.get(w.id) ?? []
    const names = prs.map((key) => w.exercises?.find((e) => (e.exercise_template_id || e.title) === key)?.title ?? key)
    return workoutToDraft(w, workoutStats(w), prs, rules, names)
  })

  store.kvSet(CACHE_KEY, cache)
  store.kvSet(FULL_SYNC_KEY, true)
  store.kvSet(LAST_SYNC_KEY, new Date().toISOString())
  return { drafts: service.previewMany(drafts), total, alreadyImported: imported.size }
}
