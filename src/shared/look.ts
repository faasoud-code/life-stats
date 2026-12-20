// Settings → Look: which style the app uses, plus a few personal tweaks.
// Saved in ~/life-stats-data/look.json. The styles themselves live in src/renderer/src/theme/presets.ts.

export const PRESET_IDS = ['logbook', 'scoreboard'] as const
export type PresetId = (typeof PRESET_IDS)[number]

export interface LookSettings {
  preset: PresetId
  /** Your own accent color (null = the preset's). The accent marks progress: level-ups, titles, the active tab. */
  accent: string | null
  /** Pencil fills, flipping digits and the level-up moment. Always off when the system asks for reduced motion. */
  motion: boolean
  /** Size of everything, 0.8 to 1.4. */
  scale: number
  /** Use each stat's own color for its bar (false = one ink color for all). */
  statColors: boolean
}

export const DEFAULT_LOOK: LookSettings = { preset: 'logbook', accent: null, motion: true, scale: 1, statColors: true }

/** Looks from before the redesign, mapped to the closest new one. */
const OLD_PRESETS: Record<string, PresetId> = { hud: 'scoreboard', pixel: 'scoreboard', fantasy: 'logbook' }

export const isHexColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

/** Keeps only sensible values (a hand-edited or older look.json can't break the app). */
export function sanitizeLook(raw: unknown): LookSettings {
  const r = (typeof raw === 'object' && raw ? raw : {}) as Record<string, unknown>
  const preset = PRESET_IDS.includes(r.preset as PresetId) ? (r.preset as PresetId) : (OLD_PRESETS[r.preset as string] ?? DEFAULT_LOOK.preset)
  // A look.json from an old preset had an accent picked for that preset; it would clash with the new one.
  const accent = preset === r.preset && isHexColor(r.accent) ? r.accent : null
  const motion = typeof r.motion === 'boolean' ? r.motion : typeof r.effects === 'boolean' ? r.effects : DEFAULT_LOOK.motion
  return {
    preset,
    accent,
    motion,
    scale: typeof r.scale === 'number' && r.scale >= 0.8 && r.scale <= 1.4 ? r.scale : DEFAULT_LOOK.scale,
    statColors: typeof r.statColors === 'boolean' ? r.statColors : DEFAULT_LOOK.statColors
  }
}
