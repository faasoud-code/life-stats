// The contract between the window and the Node side. The window can ONLY call these functions
// (exposed as window.life by the preload script). Add new features here first.
import type { LookSettings } from './look'
import type { Rules } from './rules'
import type { Character } from './types'

export const IPC = {
  getCharacter: 'character:get',
  getRules: 'rules:get',
  openDataFolder: 'data:open',
  lookGet: 'look:get',
  lookSave: 'look:save',
  settingsGet: 'settings:get',
  settingsSave: 'settings:save',
  /** Node → window: the data changed, reload. */
  changed: 'data:changed'
} as const

/** General settings (settings.json). API keys are NOT here: they are stored encrypted, separately. */
export interface AppSettings {
  characterName: string
}

export interface LifeApi {
  getCharacter(): Promise<Character>
  getRules(): Promise<Rules>
  /** Opens ~/life-stats-data in the file manager. Returns the path. */
  openDataFolder(): Promise<string>
  lookGet(): Promise<LookSettings>
  lookSave(look: LookSettings): Promise<LookSettings>
  settingsGet(): Promise<AppSettings>
  settingsSave(settings: Partial<AppSettings>): Promise<AppSettings>
  onChanged(callback: () => void): () => void
}
