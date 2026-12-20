// THE place for colors and fonts. Each look preset is a set of CSS variables; components only use
// the variables (var(--accent) etc.), never hard-coded colors. Settings → Look picks a preset and
// can override the accent color, effects and size. See README → "Changing the look".
import type { LookSettings, PresetId } from '@shared/look'

export interface Preset {
  id: PresetId
  label: string
  description: string
  vars: Record<string, string>
}

const HUD: Preset = {
  id: 'hud',
  label: 'System HUD',
  description: 'Dark navy panels with glowing cyan edges',
  vars: {
    '--bg': '#04060d',
    '--bg-glow': 'radial-gradient(ellipse at 50% -10%, #0d2a4a 0%, #04060d 60%)',
    '--panel': 'rgba(8, 18, 34, 0.86)',
    '--panel-2': 'rgba(14, 30, 54, 0.9)',
    '--border': '#2b6c9e',
    '--text': '#dff4ff',
    '--muted': '#7fa3bd',
    '--accent': '#38d9ff',
    '--good': '#5cffb1',
    '--bad': '#ff6b81',
    '--gold': '#ffd866',
    '--title-font': "'Orbitron', sans-serif",
    '--body-font': "'Rajdhani', 'Inter Variable', sans-serif",
    '--num-font': "'Orbitron', sans-serif",
    '--body-size': '17px',
    '--title-spacing': '0.14em',
    '--radius': '2px',
    '--bar-height': '12px',
    '--bar-bg': 'rgba(56, 217, 255, 0.08)',
    '--bar-radius': '1px'
  }
}

const FANTASY: Preset = {
  id: 'fantasy',
  label: 'Fantasy RPG',
  description: 'Dark leather and gold trim, like a classic character sheet',
  vars: {
    '--bg': '#120d09',
    '--bg-glow': 'radial-gradient(ellipse at 50% 0%, #3a2414 0%, #120d09 65%)',
    '--panel': 'rgba(34, 24, 16, 0.94)',
    '--panel-2': 'rgba(48, 34, 22, 0.95)',
    '--border': '#a8803f',
    '--text': '#f3e6cc',
    '--muted': '#b09a78',
    '--accent': '#e8b64c',
    '--good': '#9be36b',
    '--bad': '#e5664f',
    '--gold': '#ffd36b',
    '--title-font': "'Cinzel', serif",
    '--body-font': "'Inter Variable', sans-serif",
    '--num-font': "'Cinzel', serif",
    '--body-size': '15px',
    '--title-spacing': '0.08em',
    '--radius': '6px',
    '--bar-height': '12px',
    '--bar-bg': 'rgba(0, 0, 0, 0.45)',
    '--bar-radius': '6px'
  }
}

const PIXEL: Preset = {
  id: 'pixel',
  label: 'Retro Pixel',
  description: 'Chunky 16-bit console style',
  vars: {
    '--bg': '#0f0e1c',
    '--bg-glow': 'linear-gradient(#17153a, #0f0e1c)',
    '--panel': '#1b1a3a',
    '--panel-2': '#262556',
    '--border': '#f0f0f0',
    '--text': '#f8f8f8',
    '--muted': '#9d9dc7',
    '--accent': '#7cf05a',
    '--good': '#7cf05a',
    '--bad': '#ff5470',
    '--gold': '#ffe04a',
    '--title-font': "'Press Start 2P', monospace",
    '--body-font': "'VT323', monospace",
    '--num-font': "'Press Start 2P', monospace",
    '--body-size': '21px',
    '--title-spacing': '0.02em',
    '--radius': '0px',
    '--bar-height': '14px',
    '--bar-bg': '#0b0a1a',
    '--bar-radius': '0px'
  }
}

export const PRESETS: Record<PresetId, Preset> = { hud: HUD, fantasy: FANTASY, pixel: PIXEL }

/** Puts the chosen look on the page as CSS variables + data attributes. */
export function applyLook(look: LookSettings): void {
  const root = document.documentElement
  const preset = PRESETS[look.preset] ?? HUD
  for (const [key, value] of Object.entries(preset.vars)) root.style.setProperty(key, value)
  if (look.accent) root.style.setProperty('--accent', look.accent)
  root.style.setProperty('--scale', String(look.scale))
  root.dataset.preset = preset.id
  root.dataset.effects = look.effects ? 'on' : 'off'
  root.dataset.statColors = look.statColors ? 'on' : 'off'
}
