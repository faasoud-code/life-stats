// Settings → Claude & keys. First: how Claude runs (your Claude plan, or a paid API key).
// Then the keys: each is checked with its service, then saved encrypted in ~/life-stats-data/secrets.
// This window never gets a key back: only "saved" and the last 4 characters.
import { useEffect, useState } from 'react'
import type { AiBackend, ClaudePlanStatus, KeyName, KeysInfo } from '@shared/api'
import { Panel } from '../components/Panel'
import { errorText } from '../lib/errors'

const KEYS: { name: KeyName; label: string; help: string; url: string; placeholder: string }[] = [
  {
    name: 'anthropic',
    label: 'Anthropic (Claude)',
    help: 'Only needed when Claude runs on an API key (above). Make one at console.anthropic.com → API Keys and add credit under Billing. You pay per use: about 1 to 3 cents per message, more for long documents.',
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
    <Panel title="Claude and keys" className="sheet settings-panel">
      <ClaudeChoice apiKeySaved={!!info?.anthropic.saved} />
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

/** Your Claude plan (via Claude Code, no extra cost) or the paid API. Never changes by itself. */
function ClaudeChoice({ apiKeySaved }: { apiKeySaved: boolean }) {
  const [backend, setBackend] = useState<AiBackend | null>(null)
  const [plan, setPlan] = useState<ClaudePlanStatus | null>(null)
  const [checking, setChecking] = useState(false)

  const check = async () => {
    setChecking(true)
    try {
      setPlan(await window.life.claudePlanStatus())
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    window.life.settingsGet().then((s) => setBackend(s.aiBackend))
    check()
  }, [])

  const choose = async (b: AiBackend) => setBackend((await window.life.settingsSave({ aiBackend: b })).aiBackend)

  const options: { id: AiBackend; label: string }[] = [
    { id: 'plan', label: 'Your Claude plan' },
    { id: 'api', label: 'API key' }
  ]

  return (
    <div className="key-row">
      <div className="field">
        <span className="field-label">How Claude runs</span>
        <div className="segmented" role="radiogroup" aria-label="How Claude runs">
          {options.map((o) => (
            <button key={o.id} role="radio" aria-checked={backend === o.id} className={backend === o.id ? 'on' : ''} disabled={!backend} onClick={() => choose(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
      {backend === 'plan' && (
        <>
          {(checking || !plan) && <div className="loading">Looking for Claude Code…</div>}
          {!checking && plan?.loggedIn && (
            <div className="note ok" role="status">
              <span>
                Claude Code {plan.version} is logged in{plan.plan ? ` (${plan.plan[0].toUpperCase()}${plan.plan.slice(1)} plan)` : ''}. Ready to go.
              </span>
            </div>
          )}
          {!checking && plan && !plan.loggedIn && (
            <div className="note error" role="alert">
              <span className="pre-line">{plan.problem}</span>
              <button className="text-btn" onClick={check}>
                Check again
              </button>
            </div>
          )}
          <p className="faint small">
            Uses the Claude Code program with your Claude Pro or Max account. No extra cost: it counts toward your plan's usage
            limits. Claude only gets your message (or the one file you add) and can't touch anything else on your computer.
          </p>
        </>
      )}
      {backend === 'api' && (
        <>
          {!apiKeySaved && (
            <div className="note error" role="alert">
              <span>No Anthropic key saved yet. Add one below, or switch back to your Claude plan.</span>
            </div>
          )}
          <p className="faint small">
            Uses your Anthropic key below. Billed separately from any Claude subscription: about 1 to 3 cents per message, more
            for long documents.
          </p>
        </>
      )}
    </div>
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
