// Understanding your Claude plan's usage limits from what Claude Code reports.
// (Copied from milky-vault, without the usage tracker this app doesn't have.)
import type { RateLimitInfo } from './claudeStream'

/** Claude Code reports times in seconds; we use milliseconds. */
const toMs = (seconds?: number): number | undefined =>
  typeof seconds === 'number' && seconds > 0 ? (seconds < 1e12 ? seconds * 1000 : seconds) : undefined

export interface LimitHit {
  message: string
  resetsAt?: number
}

function resetText(resetsAt?: number): string {
  if (!resetsAt) return ''
  const d = new Date(resetsAt)
  const sameDay = d.toDateString() === new Date().toDateString()
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return sameDay ? ` It resets at ${time}.` : ` It resets ${d.toLocaleDateString([], { weekday: 'long' })} at ${time}.`
}

/** Was the request refused because a limit was reached? (from the structured report) */
export function limitFromReport(info: RateLimitInfo): LimitHit | null {
  const refused = (s?: string) => !!s && s !== 'allowed' && s !== 'allowed_warning'
  const windows = Object.entries(info.unifiedWindows ?? {})
  const hit = windows.find(([, w]) => refused(w.status))
  if (!refused(info.status) && !hit) return null
  const resetsAt = toMs(hit?.[1].resetsAt ?? info.resetsAt)
  const which = (hit?.[0] ?? info.rateLimitType) === 'seven_day' ? 'weekly' : '5-hour'
  return { message: `Your Claude plan's ${which} limit is reached.${resetText(resetsAt)}`, resetsAt }
}

/** Was the request refused because a limit was reached? (from an error message) */
export function limitFromErrorText(text: string): LimitHit | null {
  if (!/usage limit|rate limit|hit your limit|limit reached|too many requests|\b429\b/i.test(text)) return null
  // Older Claude Code versions put the reset time after a "|": "Claude AI usage limit reached|1796001000"
  const epoch = text.match(/\|(\d{10,13})\b/)
  const resetsAt = epoch ? toMs(Number(epoch[1])) : undefined
  return { message: `Your Claude plan's usage limit is reached.${resetText(resetsAt)}`, resetsAt }
}
