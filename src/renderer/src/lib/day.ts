// Dates for the screen. Stored as YYYY-MM-DD; shown the way you'd write them in a logbook.
import { dayOf } from '@shared/character'

/** Today's date in your time zone, as YYYY-MM-DD. */
export const today = (): string => dayOf(new Date())

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-12-15" → "15 Dec" (plus the year when it isn't this year). */
export function shortDate(day: string): string {
  const [y, m, d] = day.split('-')
  const s = `${Number(d)} ${MONTHS[Number(m) - 1] ?? m}`
  return y === today().slice(0, 4) ? s : `${s} ${y}`
}

/** "2026-12-15" → "Tuesday 15 Dec", "Today", or "Yesterday". */
export function dayHeading(day: string): string {
  const t = today()
  if (day === t) return 'Today'
  const y = new Date(`${t}T12:00:00`)
  y.setDate(y.getDate() - 1)
  if (day === dayOf(y)) return 'Yesterday'
  const weekday = new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' })
  return `${weekday} ${shortDate(day)}`
}
