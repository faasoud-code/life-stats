// Settings → Look: which style the Stats Window uses, plus a few personal tweaks.
// Saved in ~/life-stats-data/look.json. The styles themselves live in src/renderer/src/theme/presets.ts.

export const PRESET_IDS = ['hud', 'fantasy', 'pixel'] as const
export type PresetId = (typeof PRESET_IDS)[number]

export interface LookSettings {
  preset: PresetId
  /** Your own accent color (null = the preset's). */
  accent: string | null
  /** Glow, scanlines and animations. Turn off for a calmer look. */
  effects: boolean
  /** Size of everything, 0.8 to 1.4. */
  scale: number
  /** Use each stat's own color for its bar (false = accent color for all). */
  statColors: boolean
}

export const DEFAULT_LOOK: LookSettings = { preset: 'hud', accent: null, effects: true, scale: 1, statColors: true }

export const isHexColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

/** Keeps only sensible values (a hand-edited look.json can't break the app). */
export function sanitizeLook(raw: unknown): LookSettings {
  const r = (typeof raw === 'object' && raw ? raw : {}) as Partial<Record<keyof LookSettings, unknown>>
  return {
    preset: PRESET_IDS.includes(r.preset as PresetId) ? (r.preset as PresetId) : DEFAULT_LOOK.preset,
    accent: isHexColor(r.accent) ? r.accent : null,
    effects: typeof r.effects === 'boolean' ? r.effects : DEFAULT_LOOK.effects,
    scale: typeof r.scale === 'number' && r.scale >= 0.8 && r.scale <= 1.4 ? r.scale : DEFAULT_LOOK.scale,
    statColors: typeof r.statColors === 'boolean' ? r.statColors : DEFAULT_LOOK.statColors
  }
}
