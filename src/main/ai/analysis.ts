// Turning "ran 5k and read 40 pages" (or a document) into proposed stat changes.
// This file has no network code: it builds the instructions + JSON schema for Claude and turns
// Claude's JSON answer into Drafts. The XP is NOT final here; clampChanges() decides that.
import type { Rules } from '@shared/rules'
import type { Draft } from '@shared/types'

/** The exact JSON shape Claude must answer with (structured outputs). Built from your stat list. */
export function analysisSchema(rules: Rules): Record<string, unknown> {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['entries', 'facts', 'comment'],
    properties: {
      entries: {
        type: 'array',
        description: 'One entry per day on which something happened. Usually exactly one.',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['day', 'summary', 'is_workout', 'changes'],
          properties: {
            day: { type: 'string', description: 'YYYY-MM-DD: the day it happened' },
            summary: { type: 'string', description: 'Short title, max ~80 characters' },
            is_workout: { type: 'boolean', description: 'true if this includes a gym/strength/sport workout' },
            changes: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['stat', 'xp', 'activity', 'reason'],
                properties: {
                  stat: { type: 'string', enum: rules.stats.map((s) => s.id) },
                  xp: { type: 'integer', description: 'Suggested XP (0 or more)' },
                  activity: { type: 'string', description: 'Matching activity key from the reference table, or "" if none fits' },
                  reason: { type: 'string', description: 'Short reason shown to the user, e.g. "5 km run"' }
                }
              }
            }
          }
        }
      },
      facts: {
        type: 'array',
        items: { type: 'string' },
        description: 'For documents: the relevant facts you found (numbers, dates, results). Empty for short messages.'
      },
      comment: { type: 'string', description: 'One or two friendly sentences about what you understood, or why nothing counts.' }
    }
  }
}

/** The fixed instructions (identical for every request, so they can be cached). */
export function systemPrompt(rules: Rules): string {
  const stats = rules.stats.map((s) => `- ${s.id} (${s.name}): ${s.description}`).join('\n')
  const acts = Object.entries(rules.activities)
    .map(([key, a]) => `- ${key}: ${a.xp} ${a.stat} XP per ${a.per}`)
    .join('\n')
  return `You are the game master of "Life Stats", an RPG-style character sheet for the user's real life.
The user tells you what they did (or uploads a document). You propose XP for their stats.

Stats:
${stats}

Reference XP (scale proportionally: a 10 km run is about twice a 5 km run, 15 pages is about half of 30 pages):
${acts}

Rules for your answer:
- Only give XP for things the user actually DID or achieved. No XP for plans, intentions, wishes or questions.
- Use the reference table when an activity fits; put its key in "activity". Otherwise use "" and pick a fair amount
  compared to the table.
- One activity can feed more than one stat when it clearly does (e.g. a hard training session done despite
  being tired can also give a little DIS). Do not spread XP thinly over many stats.
- Be fair and modest. Big XP is for genuinely big achievements (a PR, a finished course, a marathon).
  The app applies hard caps (max ${rules.limits.maxXpPerStatPerEntry} XP per stat per entry, ${rules.limits.maxXpPerEntry} per entry,
  ${rules.limits.maxXpPerStatPerDay} per stat per day) and diminishing returns for repeats, so never try to exceed them.
- Dates: the user message says what "today" is. "This morning"/"today" = today, "yesterday" = the day before, etc.
  If no day is mentioned, use today. For documents, use the date in the document when there is one.
- If several days are described (e.g. a sleep export), make one entry per day (at most 60).
- Health documents (blood work etc.): give modest VIT XP for getting checked and for good results; never give
  medical advice, never diagnose. Mention clearly worrying values neutrally in "comment" and suggest asking a doctor.
- If nothing earns XP, return an empty "entries" list and explain briefly in "comment".
- Write summaries, reasons and the comment in the same language the user wrote in (documents: English).`
}

interface RawChange {
  stat?: unknown
  xp?: unknown
  activity?: unknown
  reason?: unknown
}
interface RawEntry {
  day?: unknown
  summary?: unknown
  is_workout?: unknown
  changes?: unknown
}

const isDay = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d))

/**
 * Claude's JSON → Drafts for the confirm dialog. Defensive: anything odd is dropped or fixed,
 * future dates become today, unknown activities become null. XP is clamped later by the rules.
 */
export function toDrafts(
  raw: unknown,
  base: { source: 'prompt' | 'file'; summary?: string; details?: string; externalId?: string | null },
  rules: Rules,
  today: string
): { drafts: Draft[]; facts: string[]; comment: string } {
  const r = (raw ?? {}) as { entries?: unknown; facts?: unknown; comment?: unknown }
  const facts = Array.isArray(r.facts) ? r.facts.filter((f): f is string => typeof f === 'string').slice(0, 100) : []
  const comment = typeof r.comment === 'string' ? r.comment.slice(0, 1000) : ''
  const statIds = new Set(rules.stats.map((s) => s.id))
  const entries = (Array.isArray(r.entries) ? r.entries : []).slice(0, 60) as RawEntry[]

  const details = [base.details, facts.length ? `Facts found:\n- ${facts.join('\n- ')}` : ''].filter(Boolean).join('\n\n') || null

  const drafts: Draft[] = entries.map((e) => {
    const day = isDay(e.day) && e.day <= today ? e.day : today
    const changes = (Array.isArray(e.changes) ? e.changes : []) as RawChange[]
    const summary = typeof e.summary === 'string' && e.summary.trim() ? e.summary.trim().slice(0, 200) : ''
    return {
      source: base.source,
      // A typed message keeps your own words as the entry title; documents use Claude's summary.
      summary: base.summary && entries.length === 1 ? base.summary : summary || base.summary || 'Entry',
      details,
      day,
      isWorkout: e.is_workout === true,
      externalId: entries.length === 1 ? (base.externalId ?? null) : null,
      comment: comment || undefined,
      changes: changes
        .filter((c) => typeof c.stat === 'string' && statIds.has(c.stat.toUpperCase()))
        .map((c) => {
          const xp = typeof c.xp === 'number' && Number.isFinite(c.xp) ? Math.max(0, Math.round(c.xp)) : 0
          const activity = typeof c.activity === 'string' && c.activity in rules.activities ? c.activity : null
          return { stat: String(c.stat).toUpperCase(), xp, suggestedXp: xp, activity, reason: String(c.reason ?? '').slice(0, 300), notes: [] }
        })
        .filter((c) => c.xp > 0)
    }
  })
  return { drafts: drafts.filter((d) => d.changes.length > 0), facts, comment }
}
