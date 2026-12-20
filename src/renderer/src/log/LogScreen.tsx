// The Log: every entry you made, newest first, with the stat changes it caused.
// Undo takes an entry's XP away again (and Redo brings it back); nothing is ever deleted.
import { useCallback, useEffect, useState } from 'react'
import type { Rules } from '@shared/rules'
import type { ChangeReport, Draft, LoggedEntry } from '@shared/types'
import { Panel } from '../components/Panel'
import { dayHeading, today } from '../lib/day'
import { themeColor } from '../theme/presets'

const PAGE = 100
const SOURCE_LABEL: Record<string, string> = { prompt: 'typed', file: 'from a file', hevy: 'Hevy', manual: 'by hand', demo: 'example' }

export function LogScreen({ rules, onReport, onReview }: { rules: Rules; onReport: (r: ChangeReport) => void; onReview: (d: Draft[]) => void }) {
  const [entries, setEntries] = useState<LoggedEntry[]>([])
  const [limit, setLimit] = useState(PAGE)
  const [open, setOpen] = useState<number | null>(null)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(() => {
    window.life.listEntries(limit).then((e) => {
      setEntries(e)
      setLoaded(true)
    })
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

  const color = (id: string) => themeColor(id, rules.stats.find((s) => s.id === id)?.color)

  // Group by day for readability.
  const days: { day: string; items: LoggedEntry[] }[] = []
  for (const e of entries) {
    if (days.at(-1)?.day !== e.day) days.push({ day: e.day, items: [] })
    days.at(-1)!.items.push(e)
  }

  return (
    <div className="log-layout">
      <Panel
        className="sheet log-sheet"
        title="Log"
        aside={
          <button className="btn" onClick={manual}>
            Write one by hand
          </button>
        }
      >
        <p className="sheet-intro">Newest first. Each XP change traces back to the entry that caused it. Undo takes the XP back out; nothing is ever deleted.</p>
        {!loaded && <div className="loading">Turning the pages…</div>}
        {loaded && entries.length === 0 && (
          <div className="empty">
            <p className="empty-title">The log is empty.</p>
            <p>
              Everything you add shows up here: what you type on the Status screen, files you drop in, workouts from Hevy. Any of it
              can be taken back later.
            </p>
          </div>
        )}
        {days.map(({ day, items }) => (
          <div key={day} className="log-day">
            <h3 className="log-day-label">{dayHeading(day)}</h3>
            {items.map((e) => {
              const xp = e.events.reduce((s, v) => s + v.xp, 0)
              return (
                <div key={e.id} className={`log-entry ${e.undone ? 'undone' : ''}`}>
                  <button className="log-summary" onClick={() => setOpen(open === e.id ? null : e.id)} aria-expanded={open === e.id} title="Show details">
                    {e.summary}
                    <span className="source">{SOURCE_LABEL[e.source] ?? e.source}</span>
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
                    {e.events.length === 0 && <span className="faint small">no XP</span>}
                  </span>
                  <button className="text-btn undo" onClick={() => toggle(e)} title={e.undone ? 'Count this entry again' : `Take its ${xp} XP back out`}>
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
                          {v.activity && <span className="faint"> · {v.activity}</span>}
                          {v.suggestedXp && v.suggestedXp > v.xp ? <span className="faint"> · suggested {v.suggestedXp}</span> : null}
                        </div>
                      ))}
                      {e.details && <pre className="details-text">{e.details}</pre>}
                      <div className="faint small">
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
          <button className="text-btn more" onClick={() => setLimit((l) => l + PAGE)}>
            Older entries
          </button>
        )}
      </Panel>
    </div>
  )
}
