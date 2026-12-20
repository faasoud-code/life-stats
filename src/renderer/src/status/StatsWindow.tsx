// The Status screen. The sheet (your level and the stat list) is the main thing; totals are one quiet
// line at its foot, and titles + level-ups sit beside it without frames.
import type { Analysis } from '@shared/api'
import type { Character, StatState } from '@shared/types'
import { Bar } from '../components/Bar'
import { Digits } from '../components/Digits'
import { Panel } from '../components/Panel'
import { shortDate } from '../lib/day'
import { themeColor } from '../theme/presets'
import { QuestInput } from './QuestInput'

const fmt = (n: number) => Math.round(n).toLocaleString('en-US')

interface Props {
  character: Character
  onProposal: (a: Analysis) => void
  onUpload: () => void
  onHevy: () => void
  onOpenKeys: () => void
}

export function StatsWindow({ character: c, onProposal, onUpload, onHevy, onOpenKeys }: Props) {
  const unlocked = c.achievements.filter((a) => a.unlockedAt).sort((a, b) => b.unlockedAt!.localeCompare(a.unlockedAt!))
  const locked = c.achievements.filter((a) => !a.unlockedAt).sort((a, b) => b.progress - a.progress)
  const recent = [...c.levelUps].reverse().slice(0, 5)
  const statName = (id: string) => (id === 'CHAR' ? 'You' : (c.stats.find((s) => s.id === id)?.name ?? id))
  const fresh = c.entryCount === 0
  // The stat closest to its next level, for the "nothing yet" line.
  const closest = [...c.stats].sort((a, b) => a.xpForNext - a.xpIntoLevel - (b.xpForNext - b.xpIntoLevel))[0]

  return (
    <div className="status">
      <QuestInput onProposal={onProposal} onUpload={onUpload} onHevy={onHevy} onOpenKeys={onOpenKeys} />

      <Panel className="sheet">
        <header className="sheet-head">
          <div className="level-mark" title={`Character level ${c.level}: the level of your average stat`}>
            <span className="level-label">Level</span>
            <Digits value={c.level} className="level-num" />
          </div>
          <div className="who">
            <h1 className="char-name">{c.name}</h1>
            <div className="char-title">{c.title}</div>
            <div className="char-xp">
              <Bar progress={c.progress} variant="xp" />
              <span className="char-xp-text">
                <Digits value={c.xpIntoLevel} /> of {fmt(c.xpForNext)} XP to level {c.level + 1}
              </span>
            </div>
          </div>
        </header>

        {fresh && (
          <p className="sheet-empty">
            Nothing written down yet. Start with something small you did today: a walk, a chapter, an early night. It all
            counts.
          </p>
        )}

        <ol className="stat-list">
          {c.stats.map((s, i) => (
            <StatRow key={s.id} stat={s} index={i} />
          ))}
        </ol>

        {!fresh && (
          <footer className="sheet-foot">
            {fmt(c.totalXp)} XP so far · {fmt(c.entryCount)} {c.entryCount === 1 ? 'entry' : 'entries'} · {fmt(c.workoutCount)}{' '}
            {c.workoutCount === 1 ? 'workout' : 'workouts'}
          </footer>
        )}
      </Panel>

      <aside className="status-side">
        <Panel variant="quiet" title="Titles" aside={`${unlocked.length} of ${c.achievements.length}`}>
          <ul className="title-list">
            {unlocked.map((a) => (
              <li key={a.id} className="unlocked" title={a.description}>
                <span className="t-name">{a.title}</span>
                <span className="t-desc">
                  {a.description} · {shortDate(a.unlockedAt!.slice(0, 10))}
                </span>
              </li>
            ))}
            {locked.slice(0, unlocked.length ? 3 : 4).map((a) => (
              <li key={a.id} className="locked" title={a.description}>
                <span className="t-name">{a.title}</span>
                <span className="t-desc">{a.description}</span>
                <Bar progress={a.progress} variant="thin" />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel variant="quiet" title="Recent level-ups">
          {recent.length === 0 ? (
            <p className="quiet-empty">
              None yet. {closest.name} is {fmt(closest.xpForNext - closest.xpIntoLevel)} XP from level {closest.level + 1}.
            </p>
          ) : (
            <ul className="levelup-list">
              {recent.map((u, i) => (
                <li key={i} className={u.stat === 'CHAR' ? 'char' : ''} title={u.summary}>
                  <span className="lu-what">
                    {statName(u.stat)} reached <strong>{u.level}</strong>
                  </span>
                  <span className="lu-day">{shortDate(u.day)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </aside>
    </div>
  )
}

function StatRow({ stat: s, index }: { stat: StatState; index: number }) {
  return (
    <li className="stat-row" style={{ '--stat-color': themeColor(s.id, s.color), '--i': index } as React.CSSProperties} title={s.description}>
      <span className="stat-id">{s.id}</span>
      <span className="stat-name">{s.name}</span>
      <span className="stat-level">
        <Digits value={s.level} index={index} />
      </span>
      <Bar progress={s.progress} variant="stat" index={index} />
      <span className="stat-xp">
        <Digits value={s.xpIntoLevel} index={index} />
        <span className="of">/{fmt(s.xpForNext)}</span>
      </span>
      <span className="stat-streak" title={s.streak ? `Logged ${s.streak} days in a row (best: ${s.bestStreak})` : `Best streak: ${s.bestStreak} days`}>
        {s.streak > 1 ? `${s.streak} days` : ''}
      </span>
      {s.decay > 0 && (
        <span className="stat-decay" title="XP lost to decay. You can switch decay off in Settings → Rules.">
          −{fmt(s.decay)}
        </span>
      )}
    </li>
  )
}
