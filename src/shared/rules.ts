// The stat list and every XP rule, read from rules.json (defaults: config/default-rules.json).
// mergeRules() takes your rules.json and fills in anything missing or broken from the defaults,
// so a typo in your file can never crash the app or hand out unlimited XP.
import defaults from '../../config/default-rules.json'

export interface StatDef {
  id: string // short code shown in the window, e.g. "STR"
  name: string
  color: string
  description: string
}

export interface ActivityRule {
  stat: string
  xp: number
  per: string
}

export type AchievementType = 'entries' | 'workouts' | 'statXp' | 'streak' | 'allStatsLevel' | 'characterLevel'

export interface AchievementDef {
  id: string
  title: string
  description: string
  type: AchievementType
  count: number
  stat?: string
}

export interface Rules {
  stats: StatDef[]
  leveling: { baseXp: number; exponent: number; maxLevel: number }
  limits: { maxXpPerStatPerEntry: number; maxXpPerEntry: number; maxXpPerStatPerDay: number }
  diminishingReturns: { sameActivityPerDay: number[] }
  activities: Record<string, ActivityRule>
  hevy: {
    strBase: number
    strPerTonne: number
    strPerPr: number
    endPerCardioMinute: number
    endPerWorkoutMinute: number
    disPerWorkout: number
  }
  decay: { enabled: boolean; graceDays: number; xpPerDay: number }
  achievements: AchievementDef[]
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStr = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const ACHIEVEMENT_TYPES: AchievementType[] = ['entries', 'workouts', 'statXp', 'streak', 'allStatsLevel', 'characterLevel']

/** Numbers: keep yours when it's a number in [min, max], otherwise use the default. */
function nums<T extends Record<string, unknown>>(base: T, raw: unknown, min = 0, max = 1e6): T {
  const out: Record<string, unknown> = { ...base }
  if (!isObj(raw)) return out as T
  for (const [key, def] of Object.entries(base)) {
    const v = raw[key]
    if (typeof def === 'number' && isNum(v) && v >= min && v <= max) out[key] = v
    if (typeof def === 'boolean' && typeof v === 'boolean') out[key] = v
  }
  return out as T
}

const stripComments = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_'))) as T

export const DEFAULT_RULES: Rules = mergeRules(null)

/** Your rules.json on top of the defaults. Pass null to get the plain defaults. */
export function mergeRules(raw: unknown): Rules {
  const d = defaults as unknown as Rules
  const r = isObj(raw) ? raw : {}

  // Stats: your list replaces the default list (so you can remove stats), if it has at least one valid stat.
  const stats: StatDef[] = []
  if (Array.isArray(r.stats)) {
    for (const s of r.stats.slice(0, 20)) {
      if (!isObj(s) || !isStr(s.id, 6) || !/^[A-Z0-9]+$/i.test(s.id)) continue
      const id = s.id.toUpperCase()
      if (stats.some((x) => x.id === id)) continue
      stats.push({
        id,
        name: isStr(s.name, 40) ? s.name : id,
        color: isColor(s.color) ? s.color : '#9aa5b1',
        description: typeof s.description === 'string' ? s.description.slice(0, 200) : ''
      })
    }
  }
  const finalStats = stats.length ? stats : d.stats.map((s) => ({ ...s }))
  const statIds = new Set(finalStats.map((s) => s.id))

  const leveling = nums(stripComments(d.leveling), r.leveling)
  leveling.baseXp = Math.max(1, leveling.baseXp)
  leveling.exponent = Math.min(4, Math.max(0, leveling.exponent))
  leveling.maxLevel = Math.min(999, Math.max(2, Math.round(leveling.maxLevel)))

  const limits = nums(stripComments(d.limits), r.limits, 1, 100000)

  let dim = d.diminishingReturns.sameActivityPerDay
  const rawDim = isObj(r.diminishingReturns) ? r.diminishingReturns.sameActivityPerDay : undefined
  if (Array.isArray(rawDim) && rawDim.length && rawDim.every((x) => isNum(x) && x >= 0 && x <= 1)) dim = rawDim as number[]

  const activities: Record<string, ActivityRule> = {}
  const rawActs = isObj(r.activities) ? { ...stripComments(d.activities), ...r.activities } : stripComments(d.activities)
  for (const [key, a] of Object.entries(rawActs)) {
    if (key.startsWith('_') || !isObj(a)) continue
    const stat = typeof a.stat === 'string' ? a.stat.toUpperCase() : ''
    if (!statIds.has(stat) || !isNum(a.xp) || a.xp < 0) continue
    activities[key.slice(0, 60)] = { stat, xp: Math.min(a.xp, limits.maxXpPerStatPerEntry), per: String(a.per ?? key).slice(0, 100) }
  }

  const achievements: AchievementDef[] = []
  const rawAch = Array.isArray(r.achievements) ? r.achievements : d.achievements
  for (const a of rawAch.slice(0, 200)) {
    if (!isObj(a) || !isStr(a.id, 60) || !isStr(a.title, 60) || !isNum(a.count) || a.count < 1) continue
    if (!ACHIEVEMENT_TYPES.includes(a.type as AchievementType)) continue
    if (achievements.some((x) => x.id === a.id)) continue
    achievements.push({
      id: a.id,
      title: a.title,
      description: typeof a.description === 'string' ? a.description.slice(0, 200) : '',
      type: a.type as AchievementType,
      count: a.count,
      ...(typeof a.stat === 'string' ? { stat: a.stat.toUpperCase() } : {})
    })
  }

  return {
    stats: finalStats,
    leveling,
    limits,
    diminishingReturns: { sameActivityPerDay: dim },
    activities,
    hevy: nums(stripComments(d.hevy), r.hevy),
    decay: nums(stripComments(d.decay), r.decay),
    achievements
  }
}
