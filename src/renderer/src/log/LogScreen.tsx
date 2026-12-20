// The Log: every entry you made, newest first, with the stat changes it caused.
// Undo takes an entry's XP away again (and Redo brings it back); nothing is ever deleted.
import { useCallback, useEffect, useState } from 'react'
import type { Rules } from '@shared/rules'
import type { ChangeReport, Draft, LoggedEntry } from '@shared/types'
import { Panel } from '../components/Panel'
import { today } from '../lib/day'

const PAGE = 100
const SOURCE_LABEL: Record<string, string> = { prompt: 'Text', file: 'File', hevy: 'Hevy', manual: 'Manual', demo: 'Demo' }

export function LogScreen({ rules, onReport, onReview }: { rules: Rules; onReport: (r: ChangeReport) => void; onReview: (d: Draft[]) => void }) {
  const [entries, setEntries] = useState<LoggedEntry[]>([])
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<number | null>(null)

  const load = useCallback(() => {
    window.life.listEntries(limit).then(setEntries)
  }, [limit])
  useEffect(() => {
    load()
    return window.life.onChanged(load)
  }, [load])

  const toggle = async (e: LoggedEntry) => {
    onReport(await window.life.setUndone(e.id, !e.undone))
    load()
  }

  const manual = () =>
    onReview([{ source: 'manual', summary: '', day: today(), isWorkout: false, changes: [{ stat: rules.stats[0].id, xp: 10, suggestedXp: 10, reason: '', activity: null, notes: [] }] }])

  const color = (id: string) => rules.stats.find((s) => s.id === id)?.color

  // Group by day for readability.
  const days: { day: string; items: LoggedEntry[] }[] = []
  for (const e of entries) {
    if (days.at(-1)?.day !== e.day) days.push({ day: e.day, items: [] })
    days.at(-1)!.items.push(e)
  }

  return (
    <div className="log-layout">
      <Panel title="Log">
        <div className="log-toolbar">
          <span className="muted">Every stat change points back to the entry that caused it. Undo removes its XP.</span>
          <div className="spacer" />
          <button className="btn" onClick={manual}>
            + Add by hand
          </button>
        </div>
        {entries.length === 0 && <p className="muted">Nothing logged yet. Tell the Status screen what you did, upload a file, or sync Hevy.</p>}
        {days.map(({ day, items }) => (
          <div key={day} className="log-day">
            <div className="log-day-label">{day}</div>
            {items.map((e) => {
              const xp = e.events.reduce((s, v) => s + v.xp, 0)
              return (
                <div key={e.id} className={`log-entry ${e.undone ? 'undone' : ''}`}>
                  <span className={`source-badge src-${e.source}`}>{SOURCE_LABEL[e.source] ?? e.source}</span>
                  <button className="log-summary" onClick={() => setOpen(open === e.id ? null : e.id)} title="Show details">
                    {e.summary}
                  </button>
                  <span className="log-chips">
                    {e.events.map((v) => (
                      <span
                        key={v.id}
                        className="chip"
                        style={{ '--stat-color': color(v.stat) } as React.CSSProperties}
                        title={`${v.reason}${v.suggestedXp && v.suggestedXp > v.xp ? ` (suggested ${v.suggestedXp}, clamped by the rules)` : ''}`}
                      >
                        +{v.xp} {v.stat}
                      </span>
                    ))}
                    {e.events.length === 0 && <span className="muted small">no XP</span>}
                  </span>
                  <button className="btn small" onClick={() => toggle(e)} title={e.undone ? 'Count this entry again' : `Remove its ${xp} XP`}>
                    {e.undone ? 'Redo' : 'Undo'}
                  </button>
                  {open === e.id && (
                    <div className="log-details">
                      {e.events.map((v) => (
                        <div key={v.id}>
                          <strong>
                            +{v.xp} {v.stat}
                          </strong>{' '}
                          {v.reason}
                          {v.activity && <span className="muted"> · {v.activity}</span>}
                          {v.suggestedXp && v.suggestedXp > v.xp ? <span className="muted"> · suggested {v.suggestedXp}</span> : null}
                        </div>
                      ))}
                      {e.details && <pre className="details-text">{e.details}</pre>}
                      <div className="muted small">
                        Saved {new Date(e.createdAt).toLocaleString()} · entry #{e.id}
                        {e.externalId ? ` · ${e.externalId}` : ''}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
        {entries.length === limit && (
          <button className="btn" onClick={() => setLimit((l) => l + PAGE)}>
            Show more
          </button>
        )}
      </Panel>
    </div>
  )
}
