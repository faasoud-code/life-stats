// Settings: Look (style, accent, effects, size) and General (character name, data folder).
// API keys get their own section in a later stage.
import { useEffect, useRef, useState } from 'react'
import type { AppSettings } from '@shared/api'
import { DEFAULT_LOOK, PRESET_IDS, type LookSettings } from '@shared/look'
import { Panel } from '../components/Panel'
import { PRESETS, applyLook } from '../theme/presets'
import { KeysSection } from './KeysSection'
import { RulesSection } from './RulesSection'

type Section = 'look' | 'keys' | 'rules' | 'general'
const SECTIONS: { id: Section; label: string }[] = [
  { id: 'look', label: 'Look' },
  { id: 'keys', label: 'API Keys' },
  { id: 'rules', label: 'Rules' },
  { id: 'general', label: 'General' }
]

export type { Section as SettingsSection }

export function SettingsScreen({ initialLook, onSaved, initialSection = 'look' }: { initialLook: LookSettings; onSaved: () => void; initialSection?: Section }) {
  const [section, setSection] = useState<Section>(initialSection)
  return (
    <div className="settings-layout">
      <div className="settings-nav">
        {SECTIONS.map((s) => (
          <button key={s.id} className={`tab ${section === s.id ? 'active' : ''}`} onClick={() => setSection(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      {section === 'look' && <LookSection initialLook={initialLook} />}
      {section === 'keys' && <KeysSection />}
      {section === 'rules' && <RulesSection onSaved={onSaved} />}
      {section === 'general' && <GeneralSection onSaved={onSaved} />}
    </div>
  )
}

function LookSection({ initialLook }: { initialLook: LookSettings }) {
  const [look, setLook] = useState<LookSettings>(initialLook)
  const first = useRef(true)

  useEffect(() => {
    window.life.lookGet().then(setLook)
  }, [])

  // Show changes immediately, save them a moment later.
  useEffect(() => {
    applyLook(look)
    if (first.current) {
      first.current = false
      return
    }
    const t = setTimeout(() => window.life.lookSave(look), 300)
    return () => clearTimeout(t)
  }, [look])

  const set = (patch: Partial<LookSettings>) => setLook((l) => ({ ...l, ...patch }))
  const presetAccent = PRESETS[look.preset].vars['--accent']

  return (
    <Panel title="Look" className="settings-panel">
      <h3 className="field-label">Style</h3>
      <div className="preset-grid">
        {PRESET_IDS.map((id) => (
          <button key={id} className={`preset-card ${look.preset === id ? 'active' : ''}`} onClick={() => set({ preset: id, accent: null })}>
            <span
              className="preset-swatch"
              style={{
                background: PRESETS[id].vars['--panel'],
                borderColor: PRESETS[id].vars['--border'],
                color: PRESETS[id].vars['--accent'],
                fontFamily: PRESETS[id].vars['--title-font']
              }}
            >
              LV 12
            </span>
            <span className="preset-name">{PRESETS[id].label}</span>
            <span className="preset-desc">{PRESETS[id].description}</span>
          </button>
        ))}
      </div>

      <label className="field">
        <span className="field-label">Accent color</span>
        <input type="color" value={look.accent ?? presetAccent} onChange={(e) => set({ accent: e.target.value })} />
        {look.accent && (
          <button className="link-btn" onClick={() => set({ accent: null })}>
            use the style's color
          </button>
        )}
      </label>

      <label className="field">
        <span className="field-label">Size</span>
        <input type="range" min={0.8} max={1.4} step={0.05} value={look.scale} onChange={(e) => set({ scale: Number(e.target.value) })} />
        <span className="muted">{Math.round(look.scale * 100)}%</span>
      </label>

      <label className="field checkbox">
        <input type="checkbox" checked={look.effects} onChange={(e) => set({ effects: e.target.checked })} />
        <span>Glow and animations</span>
      </label>

      <label className="field checkbox">
        <input type="checkbox" checked={look.statColors} onChange={(e) => set({ statColors: e.target.checked })} />
        <span>Give every stat its own bar color</span>
      </label>

      <button className="btn" onClick={() => setLook({ ...DEFAULT_LOOK })}>
        Reset look
      </button>
    </Panel>
  )
}

function GeneralSection({ onSaved }: { onSaved: () => void }) {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [name, setName] = useState('')
  const [dataDir, setDataDir] = useState<string | null>(null)

  useEffect(() => {
    window.life.settingsGet().then((s) => {
      setSettings(s)
      setName(s.characterName)
    })
  }, [])

  const save = async () => {
    setSettings(await window.life.settingsSave({ characterName: name }))
    onSaved()
  }

  return (
    <Panel title="General" className="settings-panel">
      <label className="field">
        <span className="field-label">Character name</span>
        <input className="text-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={!settings || name === settings.characterName} onClick={save}>
          Save
        </button>
      </label>

      <div className="field">
        <span className="field-label">Your data</span>
        <button className="btn" onClick={async () => setDataDir(await window.life.openDataFolder())}>
          Open data folder
        </button>
        {dataDir && <span className="muted">{dataDir}</span>}
      </div>
      <p className="muted small">
        Everything personal (stats database, uploads, settings, encrypted API keys) is stored in the <code>life-stats-data</code>{' '}
        folder in your home folder. Edit <code>rules.json</code> there to change the stat list and XP rules.
      </p>
    </Panel>
  )
}
