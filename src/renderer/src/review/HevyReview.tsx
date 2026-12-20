// The Hevy import summary: all new workouts at once, with XP totals after the rules, confirmed with
// ONE click (no clicking through workouts one by one). The list below shows each workout's XP.
import type { HevySyncResult } from '@shared/api'
import type { Rules } from '@shared/rules'
import type { Draft } from '@shared/types'
import { Panel } from '../components/Panel'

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
  const stat = (id: string) => rules.stats.find((s) => s.id === id)

  return (
    <div className="modal-backdrop">
      <Panel title="Hevy Sync" className="modal hevy-review">
        {drafts.length === 0 ? (
          <p>
            Everything is up to date. {result.total} workout{result.total === 1 ? '' : 's'} on Hevy, all already imported.
          </p>
        ) : (
          <>
            <p className="hevy-headline">
              <strong>{drafts.length}</strong> new workout{drafts.length === 1 ? '' : 's'}
              {days.length > 1 ? ` from ${days[0]} to ${days.at(-1)}` : ` on ${days[0]}`}
              {prs > 0 && <span className="muted"> · {prs} with PRs</span>}
              {result.alreadyImported > 0 && <span className="muted"> · {result.alreadyImported} already imported, skipped</span>}
            </p>
            <div className="hevy-totals">
              {[...totals].map(([id, xp]) => (
                <span key={id} className="chip big" style={{ '--stat-color': stat(id)?.color } as React.CSSProperties}>
                  +{xp.toLocaleString('en-US')} {id}
                </span>
              ))}
            </div>
            <p className="muted small">XP after the rules (daily caps and repeats). Each workout becomes its own entry in the Log, so you can undo any of them later.</p>
            <ul className="hevy-list">
              {[...drafts].reverse().map((d) => (
                <li key={d.externalId}>
                  <span className="hevy-day">{d.day}</span>
                  <span className="hevy-name" title={d.details ?? ''}>
                    <span className="hevy-title">{d.summary}</span>
                    {d.details?.includes('PRs:') && <span className="pr-badge">PR</span>}
                  </span>
                  <span className="log-chips">
                    {d.changes.map((c) => (
                      <span key={c.stat} className="chip" style={{ '--stat-color': stat(c.stat)?.color } as React.CSSProperties} title={c.reason}>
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
            {drafts.length ? 'Cancel' : 'Close'}
          </button>
          {drafts.length > 0 && (
            <button className="btn primary" onClick={() => onConfirm(drafts)} disabled={busy}>
              {busy ? 'Importing…' : `Import ${drafts.length} workout${drafts.length === 1 ? '' : 's'}`}
            </button>
          )}
        </div>
      </Panel>
    </div>
  )
}
