// Answers the window's requests (see LifeApi in src/shared/api.ts).
import { ipcMain, shell } from 'electron'
import { mkdirSync } from 'node:fs'
import { IPC, type AppSettings } from '@shared/api'
import { buildCharacter, dayOf } from '@shared/character'
import { sanitizeLook } from '@shared/look'
import { DATA_DIR, paths } from './config'
import { demoData } from './demo'
import { readJson, writeJson } from './jsonFile'
import { loadRules } from './rulesFile'

const DEFAULT_SETTINGS: AppSettings = { characterName: 'Adventurer' }

export function loadSettings(): AppSettings {
  const raw = (readJson(paths.settings) ?? {}) as Partial<AppSettings>
  const name = typeof raw.characterName === 'string' ? raw.characterName.trim().slice(0, 40) : ''
  return { characterName: name || DEFAULT_SETTINGS.characterName }
}

export function registerIpc(): void {
  ipcMain.handle(IPC.getRules, () => loadRules(paths.rules))

  ipcMain.handle(IPC.getCharacter, () => {
    const rules = loadRules(paths.rules)
    // Stage 1: fake history only. The real event log arrives with the database.
    const { entries, events } = demoData(rules)
    return buildCharacter(entries, events, rules, { name: loadSettings().characterName, today: dayOf(new Date()), demo: true })
  })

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
