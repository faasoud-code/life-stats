// A progress bar (stat bar, XP bar or thin achievement bar). Its colors come from the theme.
export function Bar({ progress, variant }: { progress: number; variant: 'stat' | 'xp' | 'thin' }) {
  const pct = Math.max(0, Math.min(1, progress)) * 100
  return (
    <div className={`bar bar-${variant}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="bar-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}
