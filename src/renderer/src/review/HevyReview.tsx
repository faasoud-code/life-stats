// The Hevy import summary: all new workouts at once, with XP totals after the rules, confirmed with
// ONE click (no clicking through workouts one by one). The list below shows each workout's XP.
import type { HevySyncResult } from '@shared/api'
import type { Rules } from '@shared/rules'
import type { Draft } from '@shared/types'
import { Panel } from '../components/Panel'
import { shortDate } from '../lib/day'
import { themeColor } from '../theme/presets'

interface Props {
  result: HevySyncResult
  rules: Rules
  busy?: boolean
  onConfirm: (drafts: Draft[]) => void
  onCancel: () => void
}

export function HevyReview({ result, rules, busy, onConfirm, onCancel }: Props) {
  const { drafts } = result
  const totals = new Map<string, number>()
  for (const d of drafts) for (const c of d.changes) totals.set(c.stat, (totals.get(c.stat) ?? 0) + c.xp)
  const days = drafts.map((d) => d.day).sort()
  const prs = drafts.filter((d) => d.details?.includes('PRs:')).length
  const color = (id: string) => themeColor(id, rules.stats.find((s) => s.id === id)?.color)

  return (
    <div className="modal-backdrop">
      <div role="dialog" aria-modal="true" aria-label="Workouts from Hevy">
      <Panel title="Workouts from Hevy" className="modal hevy-review">
        {drafts.length === 0 ? (
          <div className="empty">
            <p className="empty-title">You're up to date.</p>
            <p>
              {result.total === 0
                ? "Hevy didn't send any workouts. Once you log one there, it'll show up here."
                : `All ${result.total.toLocaleString('en-US')} of your Hevy workouts are already in the log.`}
            </p>
          </div>
        ) : (
          <>
            <p className="hevy-headline">
              <strong>{drafts.length}</strong> new workout{drafts.length === 1 ? '' : 's'}
              {days.length > 1 ? `, ${shortDate(days[0])} to ${shortDate(days.at(-1)!)}` : `, ${shortDate(days[0])}`}
              {prs > 0 && <span className="faint"> · {prs} with a personal record</span>}
              {result.alreadyImported > 0 && <span className="faint"> · {result.alreadyImported} already in, skipped</span>}
            </p>
            <div className="hevy-totals">
              {[...totals].map(([id, xp]) => (
                <span key={id} className="chip big" style={{ '--stat-color': color(id) } as React.CSSProperties}>
                  +{xp.toLocaleString('en-US')} {id}
                </span>
              ))}
            </div>
            <p className="faint small">Already trimmed by your rules (daily caps, repeats). Each workout becomes its own log entry, so you can take any one back later.</p>
            <ul className="hevy-list">
              {[...drafts].reverse().map((d) => (
                <li key={d.externalId}>
                  <span className="hevy-day">{shortDate(d.day)}</span>
                  <span className="hevy-name" title={d.details ?? ''}>
                    <span className="hevy-title">{d.summary}</span>
                    {d.details?.includes('PRs:') && <span className="pr-badge">PR</span>}
                  </span>
                  <span className="log-chips">
                    {d.changes.map((c) => (
                      <span key={c.stat} className="chip" style={{ '--stat-color': color(c.stat) } as React.CSSProperties} title={c.reason}>
                        +{c.xp} {c.stat}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="modal-actions">
          <div className="spacer" />
          <button className="btn ghost" onClick={onCancel} disabled={busy}>
            {drafts.length ? 'Not now' : 'Close'}
          </button>
          {drafts.length > 0 && (
            <button className="btn primary" onClick={() => onConfirm(drafts)} disabled={busy}>
              {busy ? 'Importing…' : `Import ${drafts.length} workout${drafts.length === 1 ? '' : 's'}`}
            </button>
          )}
        </div>
      </Panel>
      </div>
    </div>
  )
}
