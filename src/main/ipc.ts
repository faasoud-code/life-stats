// Answers the window's requests (see LifeApi in src/shared/api.ts).
import { ipcMain, shell } from 'electron'
import { mkdirSync } from 'node:fs'
import { IPC, type AppSettings } from '@shared/api'
import { sanitizeLook } from '@shared/look'
import type { Draft } from '@shared/types'
import { DATA_DIR, paths } from './config'
import { readJson, writeJson } from './jsonFile'
import type { LifeService } from './service'

const DEFAULT_SETTINGS: AppSettings = { characterName: 'Adventurer' }

export function loadSettings(): AppSettings {
  const raw = (readJson(paths.settings) ?? {}) as Partial<AppSettings>
  const name = typeof raw.characterName === 'string' ? raw.characterName.trim().slice(0, 40) : ''
  return { characterName: name || DEFAULT_SETTINGS.characterName }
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

export function registerIpc(service: LifeService): void {
  ipcMain.handle(IPC.getRules, () => service.rules())
  ipcMain.handle(IPC.getCharacter, () => service.character())
  ipcMain.handle(IPC.listEntries, (_e, limit?: number, offset?: number) =>
    service.store.recent(Math.min(500, Number(limit) || 100), Math.max(0, Number(offset) || 0))
  )
  ipcMain.handle(IPC.previewDraft, (_e, draft: unknown) => service.preview(cleanDraft(draft)))
  ipcMain.handle(IPC.commitDrafts, (_e, drafts: unknown) => service.commit((Array.isArray(drafts) ? drafts : []).map(cleanDraft)))
  ipcMain.handle(IPC.setUndone, (_e, id: number, undone: boolean) => service.setUndone(Number(id), !!undone))

  ipcMain.handle(IPC.openDataFolder, async () => {
    mkdirSync(DATA_DIR, { recursive: true })
    await shell.openPath(DATA_DIR)
    return DATA_DIR
  })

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
    writeJson(paths.settings, next)
    return next
  })
}
