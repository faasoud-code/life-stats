// The "what changed" popup after saving (or undoing): XP per stat, level-ups and new titles.
import { useEffect } from 'react'
import type { ChangeReport } from '@shared/types'
import { Panel } from '../components/Panel'

export function ReportPopup({ report, onClose }: { report: ChangeReport; onClose: () => void }) {
  const leveled = report.levelAfter > report.levelBefore
  const nothing = report.stats.length === 0 && report.newAchievements.length === 0

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <Panel title={leveled ? 'Level Up!' : 'Status Updated'} className={`modal report ${leveled ? 'leveled' : ''}`}>
        <div onClick={(e) => e.stopPropagation()}>
          {leveled && (
            <div className="report-level">
              LEVEL {report.levelBefore} <span className="arrow">➜</span> <strong>{report.levelAfter}</strong>
            </div>
          )}
          {nothing && <p className="muted">No stat changes (already imported, or 0 XP after the rules).</p>}
          <ul className="report-stats">
            {report.stats.map((s) => (
              <li key={s.stat} style={{ '--stat-color': s.color } as React.CSSProperties}>
                <span className="stat-id">{s.stat}</span>
                <span className="report-name">{s.name}</span>
                <span className={s.xp >= 0 ? 'gain' : 'loss'}>
                  {s.xp >= 0 ? '+' : ''}
                  {s.xp} XP
                </span>
                {s.levelAfter !== s.levelBefore && (
                  <span className={s.levelAfter > s.levelBefore ? 'lvl-up' : 'lvl-down'}>
                    Lv {s.levelBefore} ➜ {s.levelAfter}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {report.newAchievements.map((a) => (
            <div key={a.id} className="report-title">
              <span className="t-new">New title</span> ★ {a.title} <span className="muted">· {a.description}</span>
            </div>
          ))}
          <div className="modal-actions">
            <div className="spacer" />
            <button className="btn primary" onClick={onClose} autoFocus>
              OK
            </button>
          </div>
        </div>
      </Panel>
    </div>
  )
}
