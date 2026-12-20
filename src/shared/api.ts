// The contract between the window and the Node side. The window can ONLY call these functions
// (exposed as window.life by the preload script). Add new features here first.
import type { History } from './history'
import type { LookSettings } from './look'
import type { Rules } from './rules'
import type { ChangeReport, Character, Draft, LoggedEntry } from './types'

export const IPC = {
  getCharacter: 'character:get',
  getRules: 'rules:get',
  getHistory: 'history:get',
  listEntries: 'entries:list',
  previewDraft: 'draft:preview',
  commitDrafts: 'draft:commit',
  setUndone: 'entries:undo',
  analyzeText: 'ai:analyze-text',
  analyzeFiles: 'ai:analyze-files',
  pickFiles: 'files:pick',
  hevySync: 'hevy:sync',
  /** Node → window: Hevy sync progress. */
  hevyProgress: 'hevy:progress',
  claudePlanStatus: 'ai:plan-status',
  keysInfo: 'keys:info',
  keySave: 'keys:save',
  keyRemove: 'keys:remove',
  openDataFolder: 'data:open',
  openRulesFile: 'rules:open',
  setDecay: 'rules:decay',
  lookGet: 'look:get',
  lookSave: 'look:save',
  settingsGet: 'settings:get',
  settingsSave: 'settings:save',
  /** Node → window: the data changed, reload. */
  changed: 'data:changed'
} as const

export type KeyName = 'anthropic' | 'hevy'

export interface KeysInfo {
  /** False when no OS keychain is available: keys can't be saved safely. */
  keychain: boolean
  anthropic: { saved: boolean; hint: string | null }
  hevy: { saved: boolean; hint: string | null }
}

/** What Claude proposed for a message or a file. Nothing is saved yet. */
export interface Analysis {
  drafts: Draft[]
  facts: string[]
  /** Claude's short note (also explains when nothing earned XP). */
  comment: string
}

export interface FileAnalysis extends Analysis {
  /** Files that could not be read (wrong type, too big, already uploaded...), with the reason. */
  errors: string[]
}

export interface HevySyncResult {
  drafts: Draft[]
  /** Workouts on your Hevy account. */
  total: number
  /** Workouts that were already imported before (skipped). */
  alreadyImported: number
}

/**
 * How Claude runs: 'plan' = your Claude Pro/Max plan through the Claude Code program (no extra cost),
 * 'api' = the Anthropic API with your own key (pay per use). The app never switches by itself.
 */
export type AiBackend = 'plan' | 'api'

/** Is Claude Code installed and logged in? (for the 'plan' backend) */
export interface ClaudePlanStatus {
  installed: boolean
  loggedIn: boolean
  /** e.g. "pro", "max". */
  plan?: string
  version?: string
  /** What's wrong and how to fix it, when it can't be used. */
  problem?: string
}

/** General settings (settings.json). API keys are NOT here: they are stored encrypted, separately. */
export interface AppSettings {
  characterName: string
  aiBackend: AiBackend
}

export interface LifeApi {
  getCharacter(): Promise<Character>
  getRules(): Promise<Rules>
  /** Every stat's level over time, for the History charts. */
  getHistory(): Promise<History>
  /** Your log, newest first. */
  listEntries(limit?: number, offset?: number): Promise<LoggedEntry[]>
  /** Applies the XP rules to a draft (diminishing returns + caps) without saving. */
  previewDraft(draft: Draft): Promise<Draft>
  /** Saves confirmed drafts (clamped again) and reports what changed. */
  commitDrafts(drafts: Draft[]): Promise<ChangeReport>
  /** Undo (true) or redo (false) an entry. */
  setUndone(entryId: number, undone: boolean): Promise<ChangeReport>
  /** Sends a message like "ran 5k and read 40 pages" to Claude and returns proposed changes (not saved). */
  analyzeText(text: string): Promise<Analysis>
  /** Sends documents to Claude (one by one) and returns all proposed changes (not saved). */
  analyzeFiles(paths: string[]): Promise<FileAnalysis>
  /** Opens the "choose files" dialog. Returns the chosen paths (empty if cancelled). */
  pickFiles(): Promise<string[]>
  /** The real path of a file dropped onto the window. */
  pathForFile(file: File): string
  /** Fetches your Hevy workouts and returns drafts for the ones not imported yet (not saved). */
  hevySync(): Promise<HevySyncResult>
  onHevyProgress(callback: (p: { page: number; pageCount: number }) => void): () => void
  /** Checks whether Claude Code is installed and logged in. */
  claudePlanStatus(): Promise<ClaudePlanStatus>
  keysInfo(): Promise<KeysInfo>
  /** Checks the key with the service first; throws a friendly error if it doesn't work. */
  keySave(name: KeyName, value: string): Promise<KeysInfo>
  keyRemove(name: KeyName): Promise<KeysInfo>
  /** Opens rules.json in your text editor. Returns its path. */
  openRulesFile(): Promise<string>
  /** Switches slow stat decay on or off (writes "decay.enabled" in rules.json, nothing else). */
  setDecay(enabled: boolean): Promise<Rules>
  /** Opens ~/life-stats-data in the file manager. Returns the path. */
  openDataFolder(): Promise<string>
  lookGet(): Promise<LookSettings>
  lookSave(look: LookSettings): Promise<LookSettings>
  settingsGet(): Promise<AppSettings>
  settingsSave(settings: Partial<AppSettings>): Promise<AppSettings>
  onChanged(callback: () => void): () => void
}
