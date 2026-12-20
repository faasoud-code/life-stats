// The window's starting point.
// Fonts are bundled (no network): Recursive + Atkinson Hyperlegible Next for the logbook,
// Big Shoulders Display + Sofia Sans for the scoreboard. Recursive's full.css has the casual/mono axes.
import '@fontsource-variable/recursive/full.css'
import '@fontsource-variable/atkinson-hyperlegible-next'
import '@fontsource-variable/big-shoulders-display'
import '@fontsource-variable/sofia-sans'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { DEFAULT_LOOK, type LookSettings } from '@shared/look'
import { App } from './App'
import './styles/global.css'
import { applyLook } from './theme/presets'

// Load your look first, so the window doesn't flash in the default style.
window.life
  .lookGet()
  .catch((): LookSettings => DEFAULT_LOOK)
  .then((look) => {
    applyLook(look)
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App initialLook={look} />
      </StrictMode>
    )
  })
