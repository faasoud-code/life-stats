// Developer helper: LIFE_SCREENSHOT=/path/shot.png saves a picture of the window after a few
// seconds and quits. Used to check the look without clicking around.
// Optional: LIFE_SCREENSHOT_EVAL=<javascript> runs a test action in the window first
//           (e.g. "__tab('settings')"), LIFE_SCREENSHOT_EVAL_AT=<ms> says when (default 1200),
//           LIFE_SCREENSHOT_DELAY=<ms> when the picture is taken (default 3000).
import { app, type BrowserWindow } from 'electron'
import { writeFile } from 'node:fs/promises'

export function maybeTakeScreenshot(win: BrowserWindow): void {
  const path = process.env.LIFE_SCREENSHOT
  if (!path) return
  const delay = Number(process.env.LIFE_SCREENSHOT_DELAY) || 3000
  const action = process.env.LIFE_SCREENSHOT_EVAL
  const actionAt = Number(process.env.LIFE_SCREENSHOT_EVAL_AT) || 1200
  win.webContents.once('did-finish-load', () => {
    if (action) {
      setTimeout(() => {
        win.webContents
          .executeJavaScript(`Promise.resolve(${action}).then((r) => JSON.stringify(r ?? null))`)
          .then((r) => console.log('[screenshot] action result:', String(r).slice(0, 2000)))
          .catch((e) => console.log('[screenshot] action failed:', e.message))
      }, actionAt)
    }
    setTimeout(async () => {
      const image = await win.webContents.capturePage()
      await writeFile(path, image.toPNG())
      console.log(`[screenshot] saved ${path}`)
      app.quit()
    }, delay)
  })
}
