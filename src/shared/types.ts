// Data shapes shared by the Node side and the window.

export type EntrySource = 'prompt' | 'file' | 'hevy' | 'demo'

/** One input you gave the app (a typed message, an uploaded file, a Hevy workout). */
export interface Entry {
  id: number
  source: EntrySource
  /** What you typed, the file name, or the workout title. */
  summary: string
  /** When it was saved (ISO time). */
  createdAt: string
  /** The day it counts for (local date, YYYY-MM-DD). */
  day: string
  isWorkout: boolean
  undone: boolean
  /** Hevy workout id or stored file name, when there is one. */
  externalId?: string | null
}

/** One stat change, always linked to the entry that caused it. */
export interface XpEvent {
  id: number
  entryId: number
  stat: string
  xp: number
  reason: string
  /** Activity key from rules.activities (used for diminishing returns), or null. */
  activity: string | null
  day: string
  createdAt: string
}

export interface StatState {
  id: string
  name: string
  color: string
  description: string
  xp: number
  level: number
  xpIntoLevel: number
  xpForNext: number
  progress: number
  /** Days in a row (ending today or yesterday) with XP for this stat. */
  streak: number
  bestStreak: number
  lastDay: string | null
  /** XP currently lost to decay (0 when decay is off). */
  decay: number
}

export interface AchievementState {
  id: string
  title: string
  description: string
  unlockedAt: string | null
  /** 0..1 */
  progress: number
}

export interface LevelUp {
  /** Stat id, or "CHAR" for your character level. */
  stat: string
  level: number
  day: string
  entryId: number
}

export interface Character {
  name: string
  /** Title of your most recent achievement, or a beginner title. */
  title: string
  level: number
  xpIntoLevel: number
  xpForNext: number
  progress: number
  totalXp: number
  stats: StatState[]
  achievements: AchievementState[]
  levelUps: LevelUp[]
  entryCount: number
  workoutCount: number
  demo: boolean
}
