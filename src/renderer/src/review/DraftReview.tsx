// Shows proposed stat changes before anything is saved. You can edit the XP, remove or add changes,
// change the day, then Confirm. Every edit is re-checked against the XP rules (shown as notes).
import { useEffect, useRef, useState } from 'react'
import type { Rules } from '@shared/rules'
import type { Draft } from '@shared/types'
import { Panel } from '../components/Panel'

interface Props {
  drafts: Draft[]
  rules: Rules
  title?: string
  busy?: boolean
  onConfirm: (drafts: Draft[]) => void
  onCancel: () => void
}

export function DraftReview({ drafts: initial, rules, title = 'Confirm changes', busy, onConfirm, onCancel }: Props) {
  const [drafts, setDrafts] = useState<Draft[]>(initial)
  const version = useRef(0)

  // Re-check edits against the rules (diminishing returns + caps), a moment after you stop typing.
  const update = (i: number, next: Draft) => {
    setDrafts((ds) => ds.map((d, j) => (j === i ? next : d)))
    const v = ++version.current
    setTimeout(async () => {
      if (v !== version.current) return
      const checked = await window.life.previewDraft({
        ...next,
        changes: next.changes.map((c) => ({ ...c, suggestedXp: c.suggestedXp || c.xp }))
      })
      if (v === version.current) setDrafts((ds) => ds.map((d, j) => (j === i ? { ...next, changes: mergeNotes(next, checked) } : d)))
    }, 400)
  }

  useEffect(() => setDrafts(initial), [initial])

  const total = drafts.reduce((sum, d) => sum + d.changes.reduce((s, c) => s + c.xp, 0), 0)
  const stat = (id: string) => rules.stats.find((s) => s.id === id)

  return (
    <div className="modal-backdrop">
      <Panel title={title} className="modal draft-review">
        {drafts.map((d, i) => (
          <div key={i} className="draft">
            <div className="draft-head">
              <span className={`source-badge src-${d.source}`}>{d.source}</span>
              <input className="text-input draft-summary" value={d.summary} onChange={(e) => update(i, { ...d, summary: e.target.value })} />
              <input type="date" className="text-input draft-day" value={d.day} onChange={(e) => e.target.value && update(i, { ...d, day: e.target.value })} />
            </div>
            {d.comment && <p className="draft-comment">{d.comment}</p>}
            {d.source === 'file' && d.details && (
              <details className="draft-details">
                <summary className="muted small">What Claude found</summary>
                <pre className="details-text">{d.details}</pre>
              </details>
            )}
            {d.changes.length === 0 && <p className="muted">No stat changes found.</p>}
            <ul className="change-list">
              {d.changes.map((c, k) => (
                <li key={k} style={{ '--stat-color': stat(c.stat)?.color } as React.CSSProperties}>
                  <select
                    className="text-input"
                    value={c.stat}
                    onChange={(e) => update(i, { ...d, changes: d.changes.map((x, m) => (m === k ? { ...x, stat: e.target.value } : x)) })}
                  >
                    {rules.stats.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id}
                      </option>
                    ))}
                  </select>
                  <span className="xp-edit">
                    +
                    <input
                      type="number"
                      min={0}
                      className="text-input"
                      value={c.xp}
                      onChange={(e) =>
                        update(i, {
                          ...d,
                          changes: d.changes.map((x, m) => (m === k ? { ...x, xp: Math.max(0, Number(e.target.value) || 0), suggestedXp: Math.max(0, Number(e.target.value) || 0) } : x))
                        })
                      }
                    />
                    XP
                  </span>
                  <input
                    className="text-input change-reason"
                    value={c.reason}
                    onChange={(e) => update(i, { ...d, changes: d.changes.map((x, m) => (m === k ? { ...x, reason: e.target.value } : x)) })}
                  />
                  <button className="icon-btn" title="Remove" onClick={() => update(i, { ...d, changes: d.changes.filter((_, m) => m !== k) })}>
                    ✕
                  </button>
                  {c.notes.length > 0 && (
                    <span className="clamp-note">
                      Rules: {c.notes.join(' · ')}
                      {c.suggestedXp !== c.xp && ` (suggested ${c.suggestedXp})`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <button
              className="link-btn"
              onClick={() =>
                update(i, { ...d, changes: [...d.changes, { stat: rules.stats[0].id, xp: 10, suggestedXp: 10, reason: '', activity: null, notes: [] }] })
              }
            >
              + add a stat change
            </button>
          </div>
        ))}
        <div className="modal-actions">
          <span className="muted">Total: +{total} XP</span>
          <div className="spacer" />
          <button className="btn ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => onConfirm(drafts)} disabled={busy || total === 0}>
            {busy ? 'Saving…' : 'Confirm'}
          </button>
        </div>
      </Panel>
    </div>
  )
}

/** Keeps what you typed, but takes the rules' final XP and notes from the checked version. */
function mergeNotes(mine: Draft, checked: Draft): Draft['changes'] {
  return mine.changes.map((c, i) => {
    const k = checked.changes[i]
    return k && k.stat === c.stat ? { ...c, notes: k.notes, xp: k.xp, suggestedXp: k.suggestedXp } : c
  })
}
