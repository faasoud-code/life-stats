// Settings → Rules: the decay switch, plus a read-only summary of your stats and XP rules.
// Everything else is changed in rules.json (the "Open rules.json" button), then "Reload".
import { useEffect, useState } from 'react'
import type { Rules } from '@shared/rules'
import { totalXpForLevel } from '@shared/leveling'
import { Panel } from '../components/Panel'
import { errorText } from '../lib/errors'

export function RulesSection({ onSaved }: { onSaved: () => void }) {
  const [rules, setRules] = useState<Rules | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const load = () => window.life.getRules().then(setRules)
  useEffect(() => {
    load()
  }, [])

  const toggleDecay = async (enabled: boolean) => {
    try {
      setRules(await window.life.setDecay(enabled))
      onSaved()
      setMsg(null)
    } catch (e) {
      setMsg(errorText(e))
    }
  }

  if (!rules) return null
  const L = rules.leveling
  return (
    <Panel title="Rules" className="settings-panel">
      <label className="field checkbox">
        <input type="checkbox" checked={rules.decay.enabled} onChange={(e) => toggleDecay(e.target.checked)} />
        <span>
          Stat decay: a stat you neglect for {rules.decay.graceDays} days loses {rules.decay.xpPerDay} XP per day (never a whole level)
        </span>
      </label>
      {msg && <div className="quest-note error">{msg}</div>}

      <div className="rules-grid">
        <div>
          <h3 className="field-label">Stats</h3>
          <ul className="rules-list">
            {rules.stats.map((s) => (
              <li key={s.id} style={{ '--stat-color': s.color } as React.CSSProperties}>
                <span className="swatch" /> <strong>{s.id}</strong> {s.name}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="field-label">Leveling</h3>
          <ul className="rules-list">
            <li>
              Level L → L+1 costs {L.baseXp} × L^{L.exponent} XP (max level {L.maxLevel})
            </li>
            <li>Level 10 = {totalXpForLevel(10, L).toLocaleString('en-US')} XP total</li>
            <li>Level 30 = {totalXpForLevel(30, L).toLocaleString('en-US')} XP total</li>
          </ul>
          <h3 className="field-label">Caps</h3>
          <ul className="rules-list">
            <li>{rules.limits.maxXpPerStatPerEntry} XP per stat per entry</li>
            <li>{rules.limits.maxXpPerEntry} XP per entry</li>
            <li>{rules.limits.maxXpPerStatPerDay} XP per stat per day</li>
            <li>Repeats on one day: {rules.diminishingReturns.sameActivityPerDay.map((f) => `${Math.round(f * 100)}%`).join(' → ')}</li>
          </ul>
        </div>
      </div>

      <div className="field">
        <button className="btn" onClick={() => window.life.openRulesFile().catch((e) => setMsg(errorText(e)))}>
          Open rules.json
        </button>
        <button
          className="btn"
          onClick={async () => {
            await load()
            onSaved()
            setMsg('Rules reloaded.')
          }}
        >
          Reload
        </button>
      </div>
      <p className="muted small">
        Edit <code>rules.json</code> to rename, add or remove stats, change XP amounts, caps, Hevy formulas and titles. Anything
        invalid falls back to the default. See the README for every option.
      </p>
    </Panel>
  )
}
