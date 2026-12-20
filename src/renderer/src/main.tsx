// The window's starting point.
import '@fontsource-variable/inter'
import '@fontsource/orbitron/500.css'
import '@fontsource/orbitron/700.css'
import '@fontsource/orbitron/900.css'
import '@fontsource/rajdhani/500.css'
import '@fontsource/rajdhani/600.css'
import '@fontsource/rajdhani/700.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/press-start-2p'
import '@fontsource/vt323'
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
