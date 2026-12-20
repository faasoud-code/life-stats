import type { ClampedChange } from './clamp'

// Data shapes shared by the Node side and the window.

export type EntrySource = 'prompt' | 'file' | 'hevy' | 'manual' | 'demo'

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
  /** Extra info: Claude's notes, extracted facts, workout numbers. */
  details?: string | null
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
  /** What was suggested before the rules clamped it. */
  suggestedXp?: number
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
  /** What caused it (the entry's summary). */
  summary: string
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

/** An entry with its stat changes, for the Log screen. */
export interface LoggedEntry extends Entry {
  events: XpEvent[]
}

/**
 * A proposed entry, shown to you for confirmation before anything is saved.
 * Made by Claude (prompt / file), by Hevy sync, or by hand.
 */
export interface Draft {
  source: Exclude<EntrySource, 'demo'>
  summary: string
  details?: string | null
  day: string
  isWorkout: boolean
  externalId?: string | null
  changes: ClampedChange[]
  /** Short note from Claude about what it understood (shown, not saved as XP). */
  comment?: string
}

/** What changed after saving: shown as the "level up" popup. */
export interface ChangeReport {
  entryIds: number[]
  stats: { stat: string; name: string; color: string; xp: number; levelBefore: number; levelAfter: number }[]
  levelBefore: number
  levelAfter: number
  newAchievements: { id: string; title: string; description: string }[]
}
