// The safe bridge: gives the window exactly the functions in LifeApi, nothing more.
import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC, type LifeApi } from '@shared/api'

const api: LifeApi = {
  getCharacter: () => ipcRenderer.invoke(IPC.getCharacter),
  getRules: () => ipcRenderer.invoke(IPC.getRules),
  getHistory: () => ipcRenderer.invoke(IPC.getHistory),
  listEntries: (limit, offset) => ipcRenderer.invoke(IPC.listEntries, limit, offset),
  previewDraft: (draft) => ipcRenderer.invoke(IPC.previewDraft, draft),
  commitDrafts: (drafts) => ipcRenderer.invoke(IPC.commitDrafts, drafts),
  setUndone: (entryId, undone) => ipcRenderer.invoke(IPC.setUndone, entryId, undone),
  analyzeText: (text) => ipcRenderer.invoke(IPC.analyzeText, text),
  analyzeFiles: (paths) => ipcRenderer.invoke(IPC.analyzeFiles, paths),
  pickFiles: () => ipcRenderer.invoke(IPC.pickFiles),
  pathForFile: (file) => webUtils.getPathForFile(file),
  hevySync: () => ipcRenderer.invoke(IPC.hevySync),
  onHevyProgress: (callback) => {
    const listener = (_e: Electron.IpcRendererEvent, p: { page: number; pageCount: number }) => callback(p)
    ipcRenderer.on(IPC.hevyProgress, listener)
    return () => ipcRenderer.removeListener(IPC.hevyProgress, listener)
  },
  claudePlanStatus: () => ipcRenderer.invoke(IPC.claudePlanStatus),
  keysInfo: () => ipcRenderer.invoke(IPC.keysInfo),
  keySave: (name, value) => ipcRenderer.invoke(IPC.keySave, name, value),
  keyRemove: (name) => ipcRenderer.invoke(IPC.keyRemove, name),
  openDataFolder: () => ipcRenderer.invoke(IPC.openDataFolder),
  openRulesFile: () => ipcRenderer.invoke(IPC.openRulesFile),
  setDecay: (enabled) => ipcRenderer.invoke(IPC.setDecay, enabled),
  lookGet: () => ipcRenderer.invoke(IPC.lookGet),
  lookSave: (look) => ipcRenderer.invoke(IPC.lookSave, look),
  settingsGet: () => ipcRenderer.invoke(IPC.settingsGet),
  settingsSave: (settings) => ipcRenderer.invoke(IPC.settingsSave, settings),
  onChanged: (callback) => {
    const listener = () => callback()
    ipcRenderer.on(IPC.changed, listener)
    return () => ipcRenderer.removeListener(IPC.changed, listener)
  }
}

contextBridge.exposeInMainWorld('life', api)
