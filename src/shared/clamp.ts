// The XP rules referee. Claude (or you) can SUGGEST any amount; this decides what you actually get,
// using rules.json: diminishing returns for repeating an activity on one day, and hard caps per stat
// per entry, per entry, and per stat per day. Pure function: easy to test, used for preview AND save.
import type { Rules } from './rules'

export interface ProposedChange {
  stat: string
  xp: number
  reason: string
  /** Activity key from rules.activities (e.g. "run_5k"), or null. Drives diminishing returns. */
  activity: string | null
}

export interface ClampedChange extends ProposedChange {
  /** What was suggested before the rules were applied. */
  suggestedXp: number
  /** Why it was lowered (empty when unchanged). */
  notes: string[]
}

/** XP already earned on the same day (from other, not-undone entries). */
export interface DayEvent {
  stat: string
  xp: number
  activity: string | null
}

export function clampChanges(changes: ProposedChange[], rules: Rules, sameDay: DayEvent[]): ClampedChange[] {
  const statIds = new Set(rules.stats.map((s) => s.id))
  const dim = rules.diminishingReturns.sameActivityPerDay
  const { maxXpPerStatPerEntry, maxXpPerEntry, maxXpPerStatPerDay } = rules.limits

  const activityCount = new Map<string, number>()
  for (const e of sameDay) if (e.activity) activityCount.set(e.activity, (activityCount.get(e.activity) ?? 0) + 1)
  const dayStatXp = new Map<string, number>()
  for (const e of sameDay) dayStatXp.set(e.stat, (dayStatXp.get(e.stat) ?? 0) + e.xp)
  const entryStatXp = new Map<string, number>()
  let entryTotal = 0

  const out: ClampedChange[] = []
  for (const c of changes) {
    const stat = String(c.stat ?? '').toUpperCase()
    if (!statIds.has(stat)) continue // unknown stat: ignored
    const suggested = Number.isFinite(c.xp) ? Math.max(0, Math.round(c.xp)) : 0
    const notes: string[] = []
    let xp = suggested

    if (c.activity) {
      const n = activityCount.get(c.activity) ?? 0
      const mult = dim[Math.min(n, dim.length - 1)]
      if (mult < 1) {
        const next = Math.round(xp * mult)
        if (next < xp) notes.push(`repeat #${n + 1} of "${c.activity}" today → ${Math.round(mult * 100)}%`)
        xp = next
      }
      activityCount.set(c.activity, n + 1)
    }

    const cap = (limit: number, used: number, label: string) => {
      const room = Math.max(0, limit - used)
      if (xp > room) {
        notes.push(`${label} (max ${limit})`)
        xp = room
      }
    }
    cap(maxXpPerStatPerEntry, entryStatXp.get(stat) ?? 0, `${stat} cap per entry`)
    cap(maxXpPerEntry, entryTotal, 'total cap per entry')
    cap(maxXpPerStatPerDay, dayStatXp.get(stat) ?? 0, `${stat} cap per day`)

    entryStatXp.set(stat, (entryStatXp.get(stat) ?? 0) + xp)
    dayStatXp.set(stat, (dayStatXp.get(stat) ?? 0) + xp)
    entryTotal += xp
    out.push({
      stat,
      xp,
      suggestedXp: suggested,
      reason: String(c.reason ?? '').slice(0, 300),
      activity: c.activity ? String(c.activity).slice(0, 60) : null,
      notes
    })
  }
  return out
}
