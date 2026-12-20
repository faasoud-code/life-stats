// The contract between the window and the Node side. The window can ONLY call these functions
// (exposed as window.life by the preload script). Add new features here first.
import type { LookSettings } from './look'
import type { Rules } from './rules'
import type { ChangeReport, Character, Draft, LoggedEntry } from './types'

export const IPC = {
  getCharacter: 'character:get',
  getRules: 'rules:get',
  listEntries: 'entries:list',
  previewDraft: 'draft:preview',
  commitDrafts: 'draft:commit',
  setUndone: 'entries:undo',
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
  /** Your log, newest first. */
  listEntries(limit?: number, offset?: number): Promise<LoggedEntry[]>
  /** Applies the XP rules to a draft (diminishing returns + caps) without saving. */
  previewDraft(draft: Draft): Promise<Draft>
  /** Saves confirmed drafts (clamped again) and reports what changed. */
  commitDrafts(drafts: Draft[]): Promise<ChangeReport>
  /** Undo (true) or redo (false) an entry. */
  setUndone(entryId: number, undone: boolean): Promise<ChangeReport>
  /** Opens ~/life-stats-data in the file manager. Returns the path. */
  openDataFolder(): Promise<string>
  lookGet(): Promise<LookSettings>
  lookSave(look: LookSettings): Promise<LookSettings>
  settingsGet(): Promise<AppSettings>
  settingsSave(settings: Partial<AppSettings>): Promise<AppSettings>
  onChanged(callback: () => void): () => void
}
