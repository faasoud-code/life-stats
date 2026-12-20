// A progress bar (stat bar, character XP bar or thin title bar). Its look comes from the theme:
// pencil hatching in the logbook, rows of bulbs on the scoreboard. `--i` staggers the fill animation.
export function Bar({ progress, variant, index = 0 }: { progress: number; variant: 'stat' | 'xp' | 'thin'; index?: number }) {
  const pct = Math.max(0, Math.min(1, progress)) * 100
  return (
    <div
      className={`bar bar-${variant}`}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ '--i': index } as React.CSSProperties}
    >
      <div className="bar-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}
