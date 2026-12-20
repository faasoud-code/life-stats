// Settings → Rules: the decay switch, plus a read-only summary of your stats and XP rules.
// Everything else is changed in rules.json (the "Open rules.json" button), then "Reload".
import { useEffect, useState } from 'react'
import type { Rules } from '@shared/rules'
import { totalXpForLevel } from '@shared/leveling'
import { Panel } from '../components/Panel'
import { themeColor } from '../theme/presets'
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

  if (!rules)
    return (
      <Panel title="How XP is counted" className="sheet settings-panel">
        <div className="loading">Reading rules.json…</div>
      </Panel>
    )
  const L = rules.leveling
  return (
    <Panel title="How XP is counted" className="sheet settings-panel">
      <label className="field-control check">
        <input type="checkbox" checked={rules.decay.enabled} onChange={(e) => toggleDecay(e.target.checked)} />
        <span>
          Stat decay
          <span className="faint small block">
            A stat you leave alone for {rules.decay.graceDays} days loses {rules.decay.xpPerDay} XP a day. It never costs you a whole
            level.
          </span>
        </span>
      </label>
      {msg && (
        <div className={`note ${msg === 'Rules reloaded.' ? 'ok' : 'error'}`}>
          <span>{msg}</span>
        </div>
      )}

      <div className="rules-grid">
        <div>
          <h3 className="field-label">Stats</h3>
          <ul className="rules-list">
            {rules.stats.map((s) => (
              <li key={s.id} className="stat-line" style={{ '--stat-color': themeColor(s.id, s.color) } as React.CSSProperties}>
                <span className="swatch" /> <strong>{s.id}</strong> {s.name}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="field-label">Leveling</h3>
          <ul className="rules-list">
            <li>
              Level n costs {L.baseXp} × n^{L.exponent} XP, up to level {L.maxLevel}
            </li>
            <li>Level 10 takes {totalXpForLevel(10, L).toLocaleString('en-US')} XP in total</li>
            <li>Level 30 takes {totalXpForLevel(30, L).toLocaleString('en-US')} XP in total</li>
          </ul>
          <h3 className="field-label">Limits</h3>
          <ul className="rules-list">
            <li>At most {rules.limits.maxXpPerStatPerEntry} XP per stat per entry</li>
            <li>At most {rules.limits.maxXpPerEntry} XP per entry</li>
            <li>At most {rules.limits.maxXpPerStatPerDay} XP per stat per day</li>
            <li>Doing the same thing again that day: {rules.diminishingReturns.sameActivityPerDay.map((f) => `${Math.round(f * 100)}%`).join(', ')}</li>
          </ul>
        </div>
      </div>

      <div className="panel-actions">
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
      <p className="faint small">
        Everything else lives in <code>rules.json</code>: rename, add or remove stats, change XP amounts, limits, the Hevy formulas and
        titles. A typo can't break anything; a bad value just falls back to the default. The README lists every option.
      </p>
    </Panel>
  )
}
