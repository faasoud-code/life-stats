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
    help: 'Lets Claude read what you type and the files you add. Make one at console.anthropic.com → API Keys. You pay per use; one message usually costs well under a cent.',
    url: 'https://console.anthropic.com/settings/keys',
    placeholder: 'sk-ant-…'
  },
  {
    name: 'hevy',
    label: 'Hevy',
    help: 'Optional. Pulls your workouts in. Keys come with Hevy Pro: log in at developers.hevy.com → "API key & webhooks" and copy yours.',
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
    <Panel title="Keys for Claude and Hevy" className="sheet settings-panel">
      {!info && <div className="loading">Checking your keychain…</div>}
      {info && !info.keychain && (
        <div className="note error" role="alert">
          <span>
            There's no secure keychain to lock keys away in (GNOME Keyring or KWallet on Linux), so the app won't save any. Install or
            unlock your keyring, then restart Life Stats.
          </span>
        </div>
      )}
      {KEYS.map((k) => (
        <KeyRow key={k.name} def={k} status={info?.[k.name]} onChange={setInfo} />
      ))}
      <p className="faint small">
        Each key is checked with its service first, then encrypted with your system keychain and stored in{' '}
        <code>life-stats-data/secrets</code>. This window never sees a saved key again, only its last four characters.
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
      setMsg({ ok: true, text: 'Works. Saved and locked away.' })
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
        {status?.saved ? <span className="key-state saved">Saved, ends in {status.hint?.replace(/^[^A-Za-z0-9]+/, '')}</span> : <span className="key-state">Not set</span>}
        {status?.saved && (
          <button className="text-btn" onClick={async () => onChange(await window.life.keyRemove(def.name))}>
            Remove
          </button>
        )}
      </div>
      <div className="field">
        <input
          className="text-input key-input"
          type="password"
          autoComplete="off"
          placeholder={status?.saved ? 'Paste a new key to replace it' : def.placeholder}
          aria-label={`${def.label} key`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && value && save()}
        />
        <button className="btn" disabled={!value.trim() || busy} onClick={save}>
          {busy ? 'Checking…' : 'Save'}
        </button>
      </div>
      {msg && (
        <div className={`note ${msg.ok ? 'ok' : 'error'}`} role={msg.ok ? 'status' : 'alert'}>
          <span>{msg.text}</span>
        </div>
      )}
      <p className="faint small">
        {def.help}{' '}
        <a href={def.url} target="_blank" rel="noreferrer">
          Get a key
        </a>
      </p>
    </div>
  )
}
