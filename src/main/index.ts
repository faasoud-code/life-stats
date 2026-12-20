// The app's starting point (the Node side). Opens the window and connects it to your data.
import { app, BrowserWindow, dialog, shell } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Analyzer } from './ai/analyzer'
import { apiAnalyzer, testAnthropicKey } from './ai/apiAnalyzer'
import { planAnalyzer } from './ai/planAnalyzer'
import { fakeAnalyzer } from './ai/fakeAnalyzer'
import { DATA_DIR, paths } from './config'
import { HevyClient } from './hevy/api'
import { fakeHevyFetch, fakeWorkouts } from './hevy/fake'
import { openDb } from './db'
import { seedDemo } from './demo'
import { maybeTakeScreenshot } from './devScreenshot'
import { loadSettings, registerIpc } from './ipc'
import { Keys } from './keys'
import { ensureRulesFile, loadRules } from './rulesFile'
import { chooseKeychain, SecretStore } from './secrets'
import { LifeService } from './service'

// Demo mode: fake history in a throw-away in-memory database (your real data is not touched).
const isDemo = process.argv.includes('--demo') || process.env.LIFE_DEMO === '1'

// Electron's own cache files go in the normal app-data place (~/.config/life-stats on Linux),
// the same for the dev and the installed app. Your actual data is in ~/life-stats-data.
app.setPath('userData', join(app.getPath('appData'), 'life-stats'))
// Screenshot runs get their own Electron profile, so they work while your real app is open
// (the single-instance lock is per profile). Your data folder is chosen separately (config.ts).
// One fixed folder, reused by every screenshot run (they run one after another).
if (process.env.LIFE_SCREENSHOT) app.setPath('userData', join(app.getPath('temp'), 'life-stats-screenshot-profile'))

chooseKeychain() // must happen before the app is ready

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 640,
    title: 'Life Stats',
    backgroundColor: '#05070f', // no white flash while loading
    icon: join(__dirname, '../../resources/icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  mainWindow.setMenu(null)
  mainWindow.once('ready-to-show', () => mainWindow?.show())

  // Links to websites open in the browser, never inside the app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault())

  // Handy keys: Ctrl+R reloads, Ctrl+Shift+I opens developer tools.
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !input.control) return
    const key = input.key.toLowerCase()
    if (key === 'r' && !input.shift) {
      mainWindow?.webContents.reload()
      event.preventDefault()
    } else if (key === 'i' && input.shift) {
      mainWindow?.webContents.toggleDevTools()
      event.preventDefault()
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL) // `npm run dev`
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
  maybeTakeScreenshot(mainWindow)
  mainWindow.on('closed', () => (mainWindow = null))
}

function start(): void {
  try {
    mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 })
    ensureRulesFile(paths.rules)
    const db = openDb(isDemo ? ':memory:' : paths.db)
    if (isDemo) seedDemo(db, loadRules(paths.rules))
    const service = new LifeService(db, {
      loadRules: () => loadRules(paths.rules),
      characterName: () => loadSettings().characterName,
      demo: isDemo
    })
    const keys = new Keys(new SecretStore(paths.secrets), async (name, value) => {
      if (name === 'anthropic') await testAnthropicKey(value)
      if (name === 'hevy') await new HevyClient(value).userInfo()
    })
    // Settings → Claude & keys decides, for every request, whether your plan or your API key answers.
    const viaApi = apiAnalyzer(() => keys.get('anthropic'))
    const chosen: Analyzer = (input, rules, today) =>
      (loadSettings().aiBackend === 'api' ? viaApi : planAnalyzer)(input, rules, today)
    registerIpc(service, {
      keys,
      analyzer: process.env.LIFE_FAKE_AI === '1' ? fakeAnalyzer : chosen,
      hevyFetch: process.env.LIFE_FAKE_HEVY === '1' ? fakeHevyFetch(fakeWorkouts()) : undefined
    })
  } catch (err) {
    dialog.showErrorBox('Life Stats could not start', `${(err as Error).message}\n\nData folder: ${DATA_DIR}`)
    app.quit()
    return
  }
  createWindow()
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow?.isMinimized()) mainWindow.restore()
    mainWindow?.focus()
  })
  app.whenReady().then(start)
  app.on('window-all-closed', () => app.quit())
}
