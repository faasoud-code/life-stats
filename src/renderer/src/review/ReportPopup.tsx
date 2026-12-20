// The "what changed" popup after saving (or undoing): XP per stat, level-ups and new titles.
// A level-up gets its own moment (ink ring in the logbook, amber flash on the scoreboard); a new title
// lands like a highlighter swipe / a stamp. All of it is still when motion is off.
import { useEffect } from 'react'
import type { ChangeReport } from '@shared/types'
import { Panel } from '../components/Panel'
import { themeColor } from '../theme/presets'

export function ReportPopup({ report, onClose }: { report: ChangeReport; onClose: () => void }) {
  const leveled = report.levelAfter > report.levelBefore
  const dropped = report.levelAfter < report.levelBefore
  const nothing = report.stats.length === 0 && report.newAchievements.length === 0
  const takenBack = report.stats.length > 0 && report.stats.every((s) => s.xp <= 0)
  const title = leveled ? 'Level up' : nothing ? 'Nothing changed' : takenBack ? 'Taken back' : 'Saved'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <Panel title={title} className={`modal report ${leveled ? 'leveled' : ''}`}>
          {(leveled || dropped) && (
            <div className="level-moment">
              <span className="lm-label">Character level</span>
              <span className="lm-old">{report.levelBefore}</span>
              <span className="lm-arrow" aria-hidden>
                →
              </span>
              <span className="lm-new">
                {report.levelAfter}
                {leveled && (
                  <svg className="ink-ring" viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden>
                    <path d="M64 7 C30 1 3 14 6 34 C9 55 72 61 93 41 C106 28 85 5 44 7" pathLength={1} />
                  </svg>
                )}
              </span>
            </div>
          )}
          {nothing && <p className="faint">No XP moved. Either it was already counted, or the rules trimmed it to zero.</p>}
          <ul className="report-stats">
            {report.stats.map((s, i) => (
              <li key={s.stat} style={{ '--stat-color': themeColor(s.stat, s.color), '--i': i } as React.CSSProperties}>
                <span className="swatch" />
                <span className="report-id">{s.stat}</span>
                <span className="report-name">{s.name}</span>
                <span className={`report-xp ${s.xp >= 0 ? 'gain' : 'loss'}`}>
                  {s.xp >= 0 ? '+' : '−'}
                  {Math.abs(s.xp)} XP
                </span>
                <span className={`report-lvl ${s.levelAfter > s.levelBefore ? 'up' : s.levelAfter < s.levelBefore ? 'down' : ''}`}>
                  {s.levelAfter !== s.levelBefore ? `level ${s.levelBefore} → ${s.levelAfter}` : ''}
                </span>
              </li>
            ))}
          </ul>
          {report.newAchievements.map((a) => (
            <div key={a.id} className="report-title">
              <span className="t-new">New title</span>
              <span className="t-stamp">{a.title}</span>
              <span className="faint">{a.description}</span>
            </div>
          ))}
          <div className="modal-actions">
            <div className="spacer" />
            <button className="btn primary" onClick={onClose} autoFocus>
              {leveled ? 'Back to it' : 'Done'}
            </button>
          </div>
        </Panel>
      </div>
    </div>
  )
}
