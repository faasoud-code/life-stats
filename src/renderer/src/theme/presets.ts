// THE place for colors and fonts. Each look is a real object the screen is built from, written down
// as CSS variables; components only use the variables (var(--ink) etc.), never hard-coded colors.
// Settings → Look picks a preset and can override the accent, motion and size.
// See README → "Changing the look".
//
// Variables every preset sets:
//   --bg, --surface, --surface-2      page, the main sheet/board, inset cells and inputs
//   --ink, --ink-2, --ink-3           text: main, secondary, faint - all three pass WCAG AA (4.5:1) on every surface
//   --rule, --rule-strong             lines and borders
//   --accent, --on-accent             progress: level-ups, titles, active tab (and text drawn on it)
//   --primary, --on-primary           the one main button per screen
//   --gain, --loss                    XP up / XP down (decay, undo)
//   --display-font, --body-font
//   --num-font, --small-num-font      big numbers (levels) / small numbers (XP counts, dates, chips)
//   --radius                          one radius for the whole look
//   --row                             stat row height (density)
//   --focus                           keyboard focus ring
//   --num-axes, --display-axes        font-variation-settings (Recursive's casual/mono axes in the logbook)
//   --off                             an unlit bulb / an empty box
import { DEFAULT_RULES } from '@shared/rules'
import type { LookSettings, PresetId } from '@shared/look'

export interface Preset {
  id: PresetId
  label: string
  description: string
  /** Stat colors in rules order, checked for colorblind separation on this look's surface. */
  statPalette: string[]
  vars: Record<string, string>
}

const LOGBOOK: Preset = {
  id: 'logbook',
  label: 'Training logbook',
  description: 'Ruled paper, ink and pencil. Calm enough for every day.',
  // Light-mode reference palette: passes CVD + normal-vision separation on #f3f4ef. Four of these are under
  // 3:1 against paper, so bars get an ink outline and every value is also written in ink.
  statPalette: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'],
  vars: {
    '--bg': '#e9ebe4',
    '--surface': '#f3f4ef',
    '--surface-2': '#fbfbf8',
    '--ink': '#1f2a44',
    '--ink-2': '#444c59',
    '--ink-3': '#626a76',
    '--rule': '#cdd6e2',
    '--rule-strong': '#1f2a44',
    '--margin': '#e3a3a3',
    '--accent': '#ffe066',
    '--on-accent': '#1f2a44',
    '--primary': '#1f2a44',
    '--on-primary': '#f3f4ef',
    '--gain': '#2f7d32',
    '--loss': '#b3261e',
    '--display-font': "'Recursive Variable', ui-monospace, monospace",
    '--body-font': "'Atkinson Hyperlegible Next Variable', sans-serif",
    '--num-font': "'Recursive Variable', ui-monospace, monospace",
    '--small-num-font': "'Recursive Variable', ui-monospace, monospace",
    '--body-size': '15px',
    '--radius': '4px',
    '--row': '46px',
    '--focus': '#1f2a44',
    '--off': '#e2e6ea',
    '--num-axes': "'MONO' 1, 'CASL' 1",
    '--small-num-axes': "'MONO' 1, 'CASL' 0.4",
    '--display-axes': "'MONO' 0, 'CASL' 0.6"
  }
}

const SCOREBOARD: Preset = {
  id: 'scoreboard',
  label: 'Stadium scoreboard',
  description: 'Matte board, split-flap digits, amber bulbs. Dark and bold.',
  // Dark reference palette: passes every check (incl. 3:1 contrast) on the #1d2023 cells.
  statPalette: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'],
  vars: {
    '--bg': '#0c0d0e',
    '--surface': '#121416',
    '--surface-2': '#1d2023',
    '--ink': '#f4f1e8',
    '--ink-2': '#b4b9be',
    '--ink-3': '#858c93',
    '--rule': '#2c3035',
    '--rule-strong': '#454b52',
    '--margin': 'transparent',
    '--accent': '#ffb000',
    '--on-accent': '#121416',
    '--primary': '#ffb000',
    '--on-primary': '#121416',
    '--gain': '#ffb000',
    '--loss': '#ff6b5b',
    '--display-font': "'Big Shoulders Display Variable', 'Arial Narrow', sans-serif",
    '--body-font': "'Sofia Sans Variable', sans-serif",
    '--num-font': "'Big Shoulders Display Variable', 'Arial Narrow', sans-serif",
    // The stadium face is for big numbers only; small counts use Sofia Sans with tabular figures.
    '--small-num-font': "'Sofia Sans Variable', sans-serif",
    '--body-size': '16px',
    '--radius': '2px',
    '--row': '52px',
    '--focus': '#ffb000',
    '--off': '#2a2e33',
    '--num-axes': 'normal',
    '--small-num-axes': 'normal',
    '--display-axes': 'normal'
  }
}

export const PRESETS: Record<PresetId, Preset> = { logbook: LOGBOOK, scoreboard: SCOREBOARD }

let current: Preset = LOGBOOK

/**
 * The color to draw a stat with in the current look. Stats still on their default color get this look's
 * checked palette; a color you set yourself in rules.json is always kept.
 */
export function themeColor(statId: string, color: string | undefined): string {
  const i = DEFAULT_RULES.stats.findIndex((s) => s.id === statId)
  const isDefault = i >= 0 && color?.toLowerCase() === DEFAULT_RULES.stats[i].color.toLowerCase()
  if (isDefault && current.statPalette[i]) return current.statPalette[i]
  return color ?? 'var(--ink-2)'
}

/** Puts the chosen look on the page as CSS variables + data attributes. */
export function applyLook(look: LookSettings): void {
  const root = document.documentElement
  current = PRESETS[look.preset] ?? LOGBOOK
  for (const [key, value] of Object.entries(current.vars)) root.style.setProperty(key, value)
  if (look.accent) root.style.setProperty('--accent', look.accent)
  root.style.setProperty('--scale', String(look.scale))
  root.dataset.preset = current.id
  root.dataset.motion = look.motion ? 'on' : 'off'
  root.dataset.statColors = look.statColors ? 'on' : 'off'
}
