// The window: a tab bar on top and one screen below it.
import { useCallback, useEffect, useState } from 'react'
import type { LookSettings } from '@shared/look'
import type { Character } from '@shared/types'
import { SettingsScreen } from './settings/SettingsScreen'
import { StatsWindow } from './status/StatsWindow'

export type Tab = 'status' | 'settings'

const TABS: { id: Tab; label: string }[] = [
  { id: 'status', label: 'Status' },
  { id: 'settings', label: 'Settings' }
]

declare global {
  interface Window {
    /** Test helper for screenshots: switch tabs. */
    __tab?: (tab: Tab) => void
  }
}

export function App({ initialLook }: { initialLook: LookSettings }) {
  const [tab, setTab] = useState<Tab>('status')
  const [character, setCharacter] = useState<Character | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(() => {
    window.life
      .getCharacter()
      .then((c) => {
        setCharacter(c)
        setError(null)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  useEffect(() => {
    reload()
    window.__tab = setTab
    return window.life.onChanged(reload)
  }, [reload])

  return (
    <div className="app">
      <nav className="tabbar">
        <div className="brand">LIFE STATS</div>
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
        <div className="spacer" />
        {character?.demo && <span className="demo-badge" title="Showing example data">DEMO DATA</span>}
      </nav>
      <main className="screen">
        {error && <div className="error-box">Couldn't load your stats: {error}</div>}
        {tab === 'status' && character && <StatsWindow character={character} />}
        {tab === 'settings' && <SettingsScreen initialLook={initialLook} onSaved={reload} />}
      </main>
    </div>
  )
}
