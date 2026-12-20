// Settings → API Keys. A key is checked with its service, then saved encrypted in
// ~/life-stats-data/secrets. This window never gets the key back: only "saved" and the last 4 characters.
import { useEffect, useState } from 'react'
import type { KeyName, KeysInfo } from '@shared/api'
import { Panel } from '../components/Panel'
import { errorText } from '../lib/errors'

const KEYS: { name: KeyName; label: string; help: string; url: string; placeholder: string }[] = [
  {
    name: 'anthropic',
    label: 'Anthropic (Claude)',
    help: 'Needed for typed messages and document uploads. Create one at console.anthropic.com → API Keys. You pay per use (usually well under a cent per message).',
    url: 'https://console.anthropic.com/settings/keys',
    placeholder: 'sk-ant-…'
  },
  {
    name: 'hevy',
    label: 'Hevy',
    help: 'Optional, for syncing workouts. API keys come with Hevy Pro: log in at developers.hevy.com → "API key & webhooks" and generate or copy your key.',
    url: 'https://developers.hevy.com/api-key',
    placeholder: 'xxxxxxxx-xxxx-…'
  }
]

export function KeysSection() {
  const [info, setInfo] = useState<KeysInfo | null>(null)

  useEffect(() => {
    window.life.keysInfo().then(setInfo)
  }, [])

  return (
    <Panel title="API Keys" className="settings-panel">
      {info && !info.keychain && (
        <div className="error-box">
          No secure keychain was found (GNOME Keyring / KWallet on Linux), so keys can't be saved safely. Install or unlock
          your keyring and restart the app.
        </div>
      )}
      {KEYS.map((k) => (
        <KeyRow key={k.name} def={k} status={info?.[k.name]} onChange={setInfo} />
      ))}
      <p className="muted small">
        Keys are encrypted with your system keychain and stored in <code>life-stats-data/secrets</code>. They never go into the
        code folder or Git.
      </p>
    </Panel>
  )
}

function KeyRow({
  def,
  status,
  onChange
}: {
  def: (typeof KEYS)[number]
  status?: { saved: boolean; hint: string | null }
  onChange: (i: KeysInfo) => void
}) {
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const save = async () => {
    setBusy(true)
    setMsg(null)
    try {
      onChange(await window.life.keySave(def.name, value))
      setValue('')
      setMsg({ ok: true, text: 'Checked and saved.' })
    } catch (e) {
      setMsg({ ok: false, text: errorText(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="key-row">
      <div className="field">
        <span className="field-label">{def.label}</span>
        {status?.saved ? <span className="key-saved">Saved {status.hint}</span> : <span className="muted">not set</span>}
        {status?.saved && (
          <button className="link-btn" onClick={async () => onChange(await window.life.keyRemove(def.name))}>
            remove
          </button>
        )}
      </div>
      <div className="field">
        <input
          className="text-input key-input"
          type="password"
          autoComplete="off"
          placeholder={status?.saved ? 'Paste a new key to replace it' : def.placeholder}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && value && save()}
        />
        <button className="btn" disabled={!value.trim() || busy} onClick={save}>
          {busy ? 'Checking…' : 'Save'}
        </button>
      </div>
      {msg && <div className={`quest-note ${msg.ok ? '' : 'error'}`}>{msg.text}</div>}
      <p className="muted small">
        {def.help}{' '}
        <a href={def.url} target="_blank" rel="noreferrer">
          Open
        </a>
      </p>
    </div>
  )
}
