// Turns a Hevy workout into a Draft: volume, sets, PRs and time → STR / END / DIS XP.
// The formulas use the "hevy" section of rules.json; the result is clamped by the normal XP rules.
// Pure functions (no network), so they are easy to test.
import { dayOf } from '@shared/character'
import type { Rules } from '@shared/rules'
import type { Draft } from '@shared/types'
import type { HevyWorkout } from './api'

/** Best estimated one-rep max per exercise in one workout (Epley: weight × (1 + reps/30)). */
export type ExerciseBests = Record<string, number>

export interface WorkoutStats {
  minutes: number
  workingSets: number
  volumeKg: number
  cardioMinutes: number
  distanceKm: number
  bests: ExerciseBests
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

export function workoutStats(w: HevyWorkout): WorkoutStats {
  const start = Date.parse(w.start_time)
  const end = Date.parse(w.end_time)
  const minutes = Number.isFinite(start) && Number.isFinite(end) && end > start ? Math.min((end - start) / 60000, 600) : 0
  let workingSets = 0
  let volumeKg = 0
  let cardioSeconds = 0
  let distance = 0
  const bests: ExerciseBests = {}
  for (const ex of w.exercises ?? []) {
    const key = ex.exercise_template_id || ex.title || '?'
    for (const s of ex.sets ?? []) {
      if (s.type === 'warmup') continue // warm-ups don't count
      const weight = num(s.weight_kg)
      const reps = num(s.reps)
      if (weight && reps) {
        workingSets++
        volumeKg += weight * reps
        const e1rm = weight * (1 + Math.min(reps, 30) / 30)
        bests[key] = Math.max(bests[key] ?? 0, e1rm)
      } else if (reps) {
        workingSets++ // bodyweight sets
      }
      if (!weight && (num(s.duration_seconds) || num(s.distance_meters))) {
        cardioSeconds += num(s.duration_seconds)
        distance += num(s.distance_meters)
      }
    }
  }
  return { minutes, workingSets, volumeKg, cardioMinutes: cardioSeconds / 60, distanceKm: distance / 1000, bests }
}

/** Exercises where this workout beat every EARLIER workout (the first time you do an exercise isn't a PR). */
export function findPrs(stats: WorkoutStats, earlierBests: ExerciseBests): string[] {
  return Object.entries(stats.bests)
    .filter(([key, v]) => earlierBests[key] !== undefined && v > earlierBests[key] * 1.0001)
    .map(([key]) => key)
}

export function workoutToDraft(w: HevyWorkout, stats: WorkoutStats, prs: string[], rules: Rules, prNames: string[] = prs): Draft {
  const h = rules.hevy
  const lifted = stats.volumeKg > 0 || stats.workingSets > 0
  const str = lifted ? Math.round(h.strBase + h.strPerTonne * (stats.volumeKg / 1000) + h.strPerPr * prs.length) : 0
  const end = Math.round(h.endPerCardioMinute * stats.cardioMinutes + h.endPerWorkoutMinute * stats.minutes)
  const dis = Math.round(h.disPerWorkout)

  const parts = [
    `${Math.round(stats.minutes)} min`,
    stats.workingSets ? `${stats.workingSets} sets` : '',
    stats.volumeKg ? `${(stats.volumeKg / 1000).toFixed(1)} t volume` : '',
    stats.cardioMinutes ? `${Math.round(stats.cardioMinutes)} min cardio` : '',
    stats.distanceKm ? `${stats.distanceKm.toFixed(1)} km` : '',
    prs.length ? `${prs.length} PR${prs.length > 1 ? 's' : ''}` : ''
  ].filter(Boolean)

  const changes: Draft['changes'] = []
  const add = (stat: string, xp: number, reason: string, activity: string) => {
    if (xp > 0) changes.push({ stat, xp, suggestedXp: xp, reason, activity, notes: [] })
  }
  add('STR', str, `Lifting: ${(stats.volumeKg / 1000).toFixed(1)} t${prs.length ? `, PR: ${prNames.join(', ')}` : ''}`, 'hevy_strength')
  add('END', end, stats.cardioMinutes ? `${Math.round(stats.cardioMinutes)} min cardio` : `${Math.round(stats.minutes)} min training`, 'hevy_endurance')
  add('DIS', dis, 'Showed up and trained', 'hevy_discipline')

  return {
    source: 'hevy',
    summary: (w.title || 'Hevy workout').slice(0, 200),
    details: `Hevy workout ${w.id}\n${parts.join(' · ')}${prs.length ? `\nPRs: ${prNames.join(', ')}` : ''}`,
    day: dayOf(new Date(w.start_time)),
    isWorkout: true,
    externalId: w.id,
    changes
  }
}
