// The main "Status" screen: character header, one bar per stat, titles and recent level-ups.
import type { Analysis } from '@shared/api'
import type { Character, StatState } from '@shared/types'
import { Bar } from '../components/Bar'
import { Panel } from '../components/Panel'
import { QuestInput } from './QuestInput'

const fmt = (n: number) => Math.round(n).toLocaleString('en-US')

export function StatsWindow({ character: c, onProposal, onUpload, onHevy }: { character: Character; onProposal: (a: Analysis) => void; onUpload: () => void; onHevy: () => void }) {
  const unlocked = c.achievements.filter((a) => a.unlockedAt).sort((a, b) => b.unlockedAt!.localeCompare(a.unlockedAt!))
  const locked = c.achievements.filter((a) => !a.unlockedAt).sort((a, b) => b.progress - a.progress)
  const recent = [...c.levelUps].reverse().slice(0, 6)
  const statName = (id: string) => (id === 'CHAR' ? 'Character' : (c.stats.find((s) => s.id === id)?.name ?? id))

  return (
    <div className="status-layout">
      <div className="status-input">
        <QuestInput onProposal={onProposal} onUpload={onUpload} onHevy={onHevy} />
      </div>
      <Panel title="Status" className="status-main">
        <header className="char-header">
          <div className="level-badge" title={`Character level ${c.level}`}>
            <span className="lv">LV</span>
            <span className="num">{c.level}</span>
          </div>
          <div className="char-info">
            <div className="char-name">{c.name}</div>
            <div className="char-title">「{c.title}」</div>
            <div className="char-xp">
              <Bar progress={c.progress} variant="xp" />
              <span className="xp-text">
                EXP {fmt(c.xpIntoLevel)} / {fmt(c.xpForNext)}
              </span>
            </div>
          </div>
          <div className="char-totals">
            <div>
              <span className="k">TOTAL EXP</span>
              <span className="v">{fmt(c.totalXp)}</span>
            </div>
            <div>
              <span className="k">ENTRIES</span>
              <span className="v">{fmt(c.entryCount)}</span>
            </div>
            <div>
              <span className="k">WORKOUTS</span>
              <span className="v">{fmt(c.workoutCount)}</span>
            </div>
          </div>
        </header>

        <div className="stat-list">
          {c.stats.map((s) => (
            <StatRow key={s.id} stat={s} />
          ))}
        </div>
      </Panel>

      <div className="status-side">
        <Panel title="Titles">
          <ul className="title-list">
            {unlocked.map((a) => (
              <li key={a.id} className="unlocked" title={a.description}>
                <span className="t-name">{a.title}</span>
                <span className="t-desc">{a.description}</span>
              </li>
            ))}
            {locked.slice(0, 4).map((a) => (
              <li key={a.id} className="locked" title={a.description}>
                <span className="t-name">{a.title}</span>
                <span className="t-desc">{a.description}</span>
                <Bar progress={a.progress} variant="thin" />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Level Ups">
          {recent.length === 0 && <p className="muted">No level-ups yet. Log something!</p>}
          <ul className="levelup-list">
            {recent.map((u, i) => (
              <li key={i} className={u.stat === 'CHAR' ? 'char' : ''}>
                <span className="lu-stat">{statName(u.stat)}</span>
                <span className="lu-arrow">▲</span>
                <span className="lu-level">Lv {u.level}</span>
                <span className="lu-day">{u.day}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}

function StatRow({ stat: s }: { stat: StatState }) {
  return (
    <div className="stat-row" style={{ '--stat-color': s.color } as React.CSSProperties} title={s.description}>
      <span className="stat-id">{s.id}</span>
      <span className="stat-name">{s.name}</span>
      <span className="stat-level">
        <small>Lv</small>
        {s.level}
      </span>
      <Bar progress={s.progress} variant="stat" />
      <span className="stat-xp">
        {fmt(s.xpIntoLevel)}/{fmt(s.xpForNext)}
      </span>
      <span className={`stat-streak ${s.streak ? 'on' : ''}`} title={`Streak: ${s.streak} days (best ${s.bestStreak})`}>
        {s.streak ? `${s.streak}d` : '–'}
      </span>
      {s.decay > 0 && (
        <span className="stat-decay" title="XP lost to decay (you can switch decay off in rules.json)">
          −{fmt(s.decay)}
        </span>
      )}
    </div>
  )
}
