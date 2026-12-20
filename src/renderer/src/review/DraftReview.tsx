// Shows proposed stat changes before anything is saved. You can edit the XP, remove or add changes,
// change the day, then Confirm. Every edit is re-checked against the XP rules (shown as notes).
import { useEffect, useRef, useState } from 'react'
import type { Rules } from '@shared/rules'
import type { Draft } from '@shared/types'
import { Panel } from '../components/Panel'
import { themeColor } from '../theme/presets'

const SOURCE: Record<string, string> = { prompt: 'typed', file: 'from a file', hevy: 'Hevy', manual: 'by hand' }

interface Props {
  drafts: Draft[]
  rules: Rules
  title?: string
  busy?: boolean
  onConfirm: (drafts: Draft[]) => void
  onCancel: () => void
}

export function DraftReview({ drafts: initial, rules, title = 'Check before saving', busy, onConfirm, onCancel }: Props) {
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
      <div role="dialog" aria-modal="true" aria-label={title}>
      <Panel title={title} aside={<span className="faint">Nothing is saved until you say so</span>} className="modal draft-review">
        {drafts.map((d, i) => (
          <div key={i} className="draft">
            <div className="draft-head">
              <input
                className="text-input draft-summary"
                value={d.summary}
                placeholder="What happened, in a few words"
                aria-label="Entry"
                onChange={(e) => update(i, { ...d, summary: e.target.value })}
              />
              <input type="date" className="text-input draft-day" value={d.day} onChange={(e) => e.target.value && update(i, { ...d, day: e.target.value })} />
            </div>
            <div className="draft-meta">
              <span className="source">{SOURCE[d.source] ?? d.source}</span>
              {d.comment && <span className="draft-comment">Claude: {d.comment}</span>}
            </div>
            {d.source === 'file' && d.details && (
              <details className="draft-details">
                <summary className="faint small">What Claude read in the file</summary>
                <pre className="details-text">{d.details}</pre>
              </details>
            )}
            {d.changes.length === 0 && <p className="faint">No stat changes in this one. Add one below, or discard it.</p>}
            <ul className="change-list">
              {d.changes.map((c, k) => (
                <li key={k} style={{ '--stat-color': themeColor(c.stat, stat(c.stat)?.color) } as React.CSSProperties}>
                  <span className="swatch" />
                  <select
                    aria-label="Stat"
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
                      aria-label="XP"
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
                    aria-label="Why"
                    placeholder="Why"
                    className="text-input change-reason"
                    value={c.reason}
                    onChange={(e) => update(i, { ...d, changes: d.changes.map((x, m) => (m === k ? { ...x, reason: e.target.value } : x)) })}
                  />
                  <button className="icon-btn" title="Remove this change" aria-label="Remove this change" onClick={() => update(i, { ...d, changes: d.changes.filter((_, m) => m !== k) })}>
                    ✕
                  </button>
                  {c.notes.length > 0 && (
                    <span className="clamp-note">
                      Trimmed by your rules: {c.notes.join(' · ')}
                      {c.suggestedXp !== c.xp && ` (asked for ${c.suggestedXp})`}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <button
              className="text-btn add"
              onClick={() =>
                update(i, { ...d, changes: [...d.changes, { stat: rules.stats[0].id, xp: 10, suggestedXp: 10, reason: '', activity: null, notes: [] }] })
              }
            >
              Add another stat
            </button>
          </div>
        ))}
        <div className="modal-actions">
          <div className="spacer" />
          <button className="btn ghost" onClick={onCancel} disabled={busy}>
            Discard
          </button>
          <button className="btn primary" onClick={() => onConfirm(drafts)} disabled={busy || total === 0}>
            {busy ? 'Saving…' : total === 0 ? 'Nothing to save' : `Save +${total} XP`}
          </button>
        </div>
      </Panel>
      </div>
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
