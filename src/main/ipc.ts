// Answers the window's requests (see LifeApi in src/shared/api.ts).
import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { mkdirSync } from 'node:fs'
import { basename } from 'node:path'
import { IPC, type AppSettings, type FileAnalysis, type KeyName } from '@shared/api'
import { dayOf } from '@shared/character'
import { sanitizeLook } from '@shared/look'
import type { Draft } from '@shared/types'
import { DATA_DIR, paths } from './config'
import { readJson, writeJson } from './jsonFile'
import type { Analyzer } from './ai/analyzer'
import { claudePlanStatus } from './ai/claudeCli'
import { analyzeFile, UPLOAD_EXTENSIONS } from './ai/files'
import { analyzeText } from './ai/inputs'
import { HevyClient, HevyError, type Fetch } from './hevy/api'
import { prepareHevySync } from './hevy/sync'
import type { Keys } from './keys'
import { setDecayEnabled } from './rulesFile'
import type { LifeService } from './service'

// Your Claude plan is the default: it costs nothing extra.
const DEFAULT_SETTINGS: AppSettings = { characterName: 'Adventurer', aiBackend: 'plan' }

export function loadSettings(): AppSettings {
  const raw = (readJson(paths.settings) ?? {}) as Partial<AppSettings>
  const name = typeof raw.characterName === 'string' ? raw.characterName.trim().slice(0, 40) : ''
  return {
    characterName: name || DEFAULT_SETTINGS.characterName,
    aiBackend: raw.aiBackend === 'api' ? 'api' : DEFAULT_SETTINGS.aiBackend
  }
}

/** Drafts come from the window: keep only the fields we expect. */
function cleanDraft(raw: unknown): Draft {
  const d = (raw ?? {}) as Partial<Draft>
  const sources: Draft['source'][] = ['prompt', 'file', 'hevy', 'manual']
  if (!sources.includes(d.source as Draft['source'])) throw new Error('Unknown entry source')
  return {
    source: d.source as Draft['source'],
    summary: String(d.summary ?? '').slice(0, 2000) || '(no description)',
    details: typeof d.details === 'string' ? d.details.slice(0, 20000) : null,
    day: String(d.day ?? ''),
    isWorkout: !!d.isWorkout,
    externalId: typeof d.externalId === 'string' ? d.externalId.slice(0, 200) : null,
    comment: typeof d.comment === 'string' ? d.comment.slice(0, 1000) : undefined,
    changes: (Array.isArray(d.changes) ? d.changes : []).slice(0, 30).map((c) => ({
      stat: String(c?.stat ?? ''),
      xp: Number(c?.xp) || 0,
      suggestedXp: Number(c?.suggestedXp) || 0,
      reason: String(c?.reason ?? ''),
      activity: typeof c?.activity === 'string' && c.activity ? c.activity : null,
      notes: []
    }))
  }
}

const keyName = (n: unknown): KeyName => {
  if (n !== 'anthropic' && n !== 'hevy') throw new Error('Unknown key')
  return n
}

export function registerIpc(service: LifeService, deps: { keys: Keys; analyzer: Analyzer; hevyFetch?: Fetch }): void {
  let syncing = false
  ipcMain.handle(IPC.hevySync, async (e) => {
    if (syncing) throw new HevyError('A Hevy sync is already running.')
    const key = (await deps.keys.get('hevy')) ?? (deps.hevyFetch ? 'fake-key' : null) // fake Hevy needs no key
    if (!key) throw new HevyError('No Hevy API key saved yet. Add one in Settings → Claude & keys.')
    syncing = true
    try {
      return await prepareHevySync(new HevyClient(key, deps.hevyFetch), service, (p) => e.sender.send(IPC.hevyProgress, p))
    } finally {
      syncing = false
    }
  })

  ipcMain.handle(IPC.analyzeText, (_e, text: unknown) => analyzeText(deps.analyzer, service, String(text ?? ''), dayOf(new Date())))
  ipcMain.handle(IPC.analyzeFiles, async (_e, files: unknown) => {
    const list = (Array.isArray(files) ? files : []).filter((p): p is string => typeof p === 'string').slice(0, 20)
    const out: FileAnalysis = { drafts: [], facts: [], comment: '', errors: [] }
    const comments: string[] = []
    for (const path of list) {
      try {
        const a = await analyzeFile(deps.analyzer, service, paths.uploads, path, dayOf(new Date()))
        out.drafts.push(...a.drafts)
        out.facts.push(...a.facts)
        if (a.comment) comments.push(list.length > 1 ? `${basename(path)}: ${a.comment}` : a.comment)
      } catch (err) {
        out.errors.push((err as Error).message)
      }
    }
    out.comment = comments.join('\n')
    return out
  })
  ipcMain.handle(IPC.pickFiles, async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const opts = {
      title: 'Upload documents',
      properties: ['openFile', 'multiSelections'] as ('openFile' | 'multiSelections')[],
      filters: [{ name: 'Documents', extensions: UPLOAD_EXTENSIONS }]
    }
    const r = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    return r.canceled ? [] : r.filePaths
  })
  ipcMain.handle(IPC.keysInfo, () => deps.keys.info())
  ipcMain.handle(IPC.keySave, (_e, name: unknown, value: unknown) => deps.keys.save(keyName(name), String(value ?? '')))
  ipcMain.handle(IPC.keyRemove, (_e, name: unknown) => deps.keys.remove(keyName(name)))

  ipcMain.handle(IPC.getRules, () => service.rules())
  ipcMain.handle(IPC.getCharacter, () => service.character())
  ipcMain.handle(IPC.getHistory, () => service.history())
  ipcMain.handle(IPC.listEntries, (_e, limit?: number, offset?: number) =>
    service.store.recent(Math.min(500, Number(limit) || 100), Math.max(0, Number(offset) || 0))
  )
  ipcMain.handle(IPC.previewDraft, (_e, draft: unknown) => service.preview(cleanDraft(draft)))
  ipcMain.handle(IPC.commitDrafts, (_e, drafts: unknown) => service.commit((Array.isArray(drafts) ? drafts : []).map(cleanDraft)))
  ipcMain.handle(IPC.setUndone, (_e, id: number, undone: boolean) => service.setUndone(Number(id), !!undone))

  ipcMain.handle(IPC.openRulesFile, async () => {
    const err = await shell.openPath(paths.rules)
    if (err) throw new Error(`Could not open rules.json: ${err}`)
    return paths.rules
  })
  ipcMain.handle(IPC.setDecay, (_e, enabled: unknown) => {
    setDecayEnabled(paths.rules, enabled === true)
    return service.rules()
  })

  ipcMain.handle(IPC.openDataFolder, async () => {
    mkdirSync(DATA_DIR, { recursive: true })
    await shell.openPath(DATA_DIR)
    return DATA_DIR
  })

  ipcMain.handle(IPC.claudePlanStatus, () => claudePlanStatus())

  ipcMain.handle(IPC.lookGet, () => sanitizeLook(readJson(paths.look)))
  ipcMain.handle(IPC.lookSave, (_e, look: unknown) => {
    const clean = sanitizeLook(look)
    writeJson(paths.look, clean)
    return clean
  })

  ipcMain.handle(IPC.settingsGet, () => loadSettings())
  ipcMain.handle(IPC.settingsSave, (_e, patch: Partial<AppSettings>) => {
    const next = { ...loadSettings() }
    if (typeof patch?.characterName === 'string') next.characterName = patch.characterName.trim().slice(0, 40) || DEFAULT_SETTINGS.characterName
    if (patch?.aiBackend === 'plan' || patch?.aiBackend === 'api') next.aiBackend = patch.aiBackend
    writeJson(paths.settings, next)
    return next
  })
}
