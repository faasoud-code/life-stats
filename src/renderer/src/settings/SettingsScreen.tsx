// Settings: Look (style, accent, motion, size), Claude & keys, Rules and General (name, data folder).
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
  { id: 'keys', label: 'Claude & keys' },
  { id: 'rules', label: 'Rules' },
  { id: 'general', label: 'General' }
]

export type { Section as SettingsSection }

export function SettingsScreen({ initialLook, onSaved, initialSection = 'look' }: { initialLook: LookSettings; onSaved: () => void; initialSection?: Section }) {
  const [section, setSection] = useState<Section>(initialSection)
  useEffect(() => setSection(initialSection), [initialSection])

  return (
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings">
        {SECTIONS.map((s) => (
          <button key={s.id} aria-current={section === s.id} className={`side-tab ${section === s.id ? 'active' : ''}`} onClick={() => setSection(s.id)}>
            {s.label}
          </button>
        ))}
      </nav>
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
    <Panel title="Pick a look" className="sheet settings-panel">
      <div className="preset-grid" role="radiogroup" aria-label="Look">
        {PRESET_IDS.map((id) => {
          const p = PRESETS[id]
          const v = p.vars
          return (
            <button
              key={id}
              role="radio"
              aria-checked={look.preset === id}
              className={`preset-card ${look.preset === id ? 'active' : ''}`}
              onClick={() => set({ preset: id, accent: null })}
            >
              {/* A small piece of the real thing, drawn in that look's own colors and number font. */}
              <span className={`preset-sample sample-${id}`} style={{ background: v['--surface'], color: v['--ink'], borderColor: v['--rule'] }} aria-hidden>
                <span className="ps-num" style={{ fontFamily: v['--num-font'] }}>
                  14
                </span>
                <span className="ps-lines">
                  {p.statPalette.slice(0, 4).map((c, i) => (
                    <span key={c} className="ps-line" style={{ background: c, width: `${[70, 45, 85, 30][i]}%` }} />
                  ))}
                </span>
              </span>
              <span className="preset-name">{p.label}</span>
              <span className="preset-desc">{p.description}</span>
            </button>
          )
        })}
      </div>

      <div className="field-grid">
        <span className="field-label">Accent</span>
        <div className="field-control">
          <input type="color" value={look.accent ?? presetAccent} onChange={(e) => set({ accent: e.target.value })} aria-label="Accent color" />
          <span className="faint small">Marks progress: level-ups, titles, the tab you're on.</span>
          {look.accent && (
            <button className="text-btn" onClick={() => set({ accent: null })}>
              Use the look's own
            </button>
          )}
        </div>

        <span className="field-label">Size</span>
        <div className="field-control">
          <input
            type="range"
            min={0.8}
            max={1.4}
            step={0.05}
            value={look.scale}
            onChange={(e) => set({ scale: Number(e.target.value) })}
            aria-label="Size"
          />
          <span className="num small">{Math.round(look.scale * 100)}%</span>
        </div>

        <span className="field-label">Motion</span>
        <label className="field-control check">
          <input type="checkbox" checked={look.motion} onChange={(e) => set({ motion: e.target.checked })} />
          <span>
            Pencil fills, flipping digits, the level-up moment
            <span className="faint small block">Always off when your system asks for reduced motion.</span>
          </span>
        </label>

        <span className="field-label">Stat colors</span>
        <label className="field-control check">
          <input type="checkbox" checked={look.statColors} onChange={(e) => set({ statColors: e.target.checked })} />
          <span>
            Give every stat its own color
            <span className="faint small block">Off: every bar in plain ink.</span>
          </span>
        </label>
      </div>

      <div className="panel-actions">
        <button className="text-btn" onClick={() => setLook({ ...DEFAULT_LOOK })}>
          Back to the default look
        </button>
      </div>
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

  const dirty = !!settings && name !== settings.characterName
  const save = async () => {
    setSettings(await window.life.settingsSave({ characterName: name }))
    onSaved()
  }

  return (
    <Panel title="Name and data" className="sheet settings-panel">
      <div className="field-grid">
        <label className="field-label" htmlFor="char-name">
          Name on the sheet
        </label>
        <div className="field-control">
          <input
            id="char-name"
            className="text-input"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && dirty && save()}
          />
          <button className="btn" disabled={!dirty} onClick={save}>
            Save
          </button>
        </div>

        <span className="field-label">Your data</span>
        <div className="field-control">
          <button className="btn" onClick={async () => setDataDir(await window.life.openDataFolder())}>
            Open the data folder
          </button>
          {dataDir && <code className="small">{dataDir}</code>}
        </div>
      </div>
      <p className="faint small">
        Everything personal lives in <code>life-stats-data</code> in your home folder: the stats database, uploaded files, these
        settings and your encrypted API keys. None of it is in the app's code folder or on GitHub.
      </p>
    </Panel>
  )
}
