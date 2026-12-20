// History: your character level and every stat over time, plus a feed of level-up moments.
// One small chart per stat (same scales, so you can compare), a shared hover, and a table view.
import { useEffect, useMemo, useState } from 'react'
import { clipPoints, shiftDay, type History } from '@shared/history'
import type { Character } from '@shared/types'
import { Panel } from '../components/Panel'
import { shortDate } from '../lib/day'
import { themeColor } from '../theme/presets'
import { LevelChart, valueAt } from './LevelChart'

type Range = '30' | '90' | '365' | 'all'
const RANGES: { id: Range; label: string }[] = [
  { id: '30', label: '30 days' },
  { id: '90', label: '90 days' },
  { id: '365', label: '1 year' },
  { id: 'all', label: 'All' }
]

const lv = (v: number) => `Level ${Math.floor(v)}`

export function HistoryScreen({ character }: { character: Character }) {
  const [history, setHistory] = useState<History | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [range, setRange] = useState<Range>('90')
  const [hoverDay, setHoverDay] = useState<string | null>(null)
  const [asTable, setAsTable] = useState(false)
  const [feedLimit, setFeedLimit] = useState(30)

  useEffect(() => {
    window.life
      .getHistory()
      .then((h) => {
        setHistory(h)
        setFailed(null)
      })
      .catch((e: Error) => setFailed(e.message))
  }, [character])

  const view = useMemo(() => {
    if (!history?.firstDay) return null
    const to = history.lastDay
    const from = range === 'all' ? history.firstDay : maxDay(history.firstDay, shiftDay(to, -Number(range)))
    const stats = history.stats.map((s) => ({ ...s, points: clipPoints(s.points, from) }))
    const character = clipPoints(history.character, from)
    const yMax = Math.max(2, Math.ceil(Math.max(...stats.flatMap((s) => s.points.map((p) => p.level)))))
    return { from, to, stats, character, yMax, charMax: Math.max(2, Math.ceil(Math.max(...character.map((p) => p.level)))) }
  }, [history, range])

  const statName = (id: string) => (id === 'CHAR' ? 'You' : (character.stats.find((s) => s.id === id)?.name ?? id))
  const feed = [...character.levelUps].reverse()

  return (
    <div className="history-layout">
      <div className="history-main">
        <Panel title="History" className="sheet">
          {failed ? (
            <div className="note error" role="alert">
              <span>Couldn't add up your history. {failed}</span>
            </div>
          ) : !history ? (
            <div className="loading">Adding it all up…</div>
          ) : !view ? (
            <div className="empty">
              <p className="empty-title">No lines to draw yet.</p>
              <p>The charts start on the day of your first entry. Come back after a week of logging and you'll see the slope.</p>
            </div>
          ) : (
            <>
              <div className="filter-row">
                <div className="segmented" role="radiogroup" aria-label="Time range">
                  {RANGES.map((r) => (
                    <button key={r.id} role="radio" aria-checked={range === r.id} className={range === r.id ? 'on' : ''} onClick={() => setRange(r.id)}>
                      {r.label}
                    </button>
                  ))}
                </div>
                <div className="spacer" />
                <button className="text-btn" onClick={() => setAsTable((t) => !t)}>
                  {asTable ? 'Show charts' : 'Show as table'}
                </button>
              </div>

              {asTable ? (
                <table className="history-table">
                  <thead>
                    <tr>
                      <th>Stat</th>
                      <th>{view.from}</th>
                      <th>{view.to}</th>
                      <th>Gained</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[{ id: 'CHAR', name: 'You', points: view.character }, ...view.stats].map((s) => {
                      const a = s.points[0]
                      const b = s.points.at(-1)
                      return (
                        <tr key={s.id}>
                          <td>{s.id === 'CHAR' ? 'Character level' : `${s.id} ${s.name}`}</td>
                          <td>{a ? lv(a.level) : '–'}</td>
                          <td>{b ? lv(b.level) : '–'}</td>
                          <td>
                            {a && b ? `+${Math.floor(b.level) - Math.floor(a.level)} levels` : '–'}
                            {s.id !== 'CHAR' && a && b ? ` · +${(b.xp - a.xp).toLocaleString('en-US')} XP` : ''}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : (
                <>
                  <div className="chart-card char-chart">
                    <div className="chart-head">
                      <span className="chart-title">Character level</span>
                      <span className="chart-value">
                        {hoverDay ? `${shortDate(hoverDay)} · ` : ''}
                        {lv((hoverDay ? valueAt(view.character, hoverDay) : view.character.at(-1))?.level ?? 1)}
                      </span>
                    </div>
                    <LevelChart
                      points={view.character}
                      color="var(--ink)"
                      from={view.from}
                      to={view.to}
                      yMax={view.charMax}
                      height={150}
                      hoverDay={hoverDay}
                      onHover={setHoverDay}
                      label="Character level over time"
                    />
                  </div>
                  <div className="multiples">
                    {view.stats.map((s) => {
                      const v = (hoverDay ? valueAt(s.points, hoverDay) : s.points.at(-1))?.level ?? 1
                      return (
                        <div key={s.id} className="chart-card" style={{ '--stat-color': themeColor(s.id, s.color) } as React.CSSProperties}>
                          <div className="chart-head">
                            <span className="chart-title">
                              <span className="swatch" /> {s.id} <span className="chart-sub">{s.name}</span>
                            </span>
                            <span className="chart-value">{lv(v)}</span>
                          </div>
                          <LevelChart
                            points={s.points}
                            color={themeColor(s.id, s.color)}
                            from={view.from}
                            to={view.to}
                            yMax={view.yMax}
                            height={96}
                            hoverDay={hoverDay}
                            onHover={setHoverDay}
                            xLabels={false}
                            label={`${s.name} level over time`}
                          />
                        </div>
                      )
                    })}
                  </div>
                  <p className="faint small">All seven share one scale, so a taller line really is a higher level. Hover to line up a day.</p>
                </>
              )}
            </>
          )}
        </Panel>
      </div>

      <Panel variant="quiet" title="Level-ups" aside={feed.length ? `${feed.length}` : undefined} className="history-feed">
        {feed.length === 0 && <p className="quiet-empty">Nothing here yet. Each level-up lands here with the entry that tipped it over.</p>}
        <ul className="feed">
          {feed.slice(0, feedLimit).map((u, i) => (
            <li key={i} className={u.stat === 'CHAR' ? 'char' : ''}>
              <div className="lu-what">
                {statName(u.stat)} reached <strong>{u.level}</strong>
              </div>
              <div className="feed-cause" title={u.summary}>
                {u.summary}
              </div>
              <div className="lu-day">{shortDate(u.day)}</div>
            </li>
          ))}
        </ul>
        {feed.length > feedLimit && (
          <button className="text-btn more" onClick={() => setFeedLimit((n) => n + 50)}>
            Earlier level-ups
          </button>
        )}
      </Panel>
    </div>
  )
}

const maxDay = (a: string, b: string) => (a > b ? a : b)
