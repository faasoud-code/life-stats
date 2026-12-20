// Developer helper (LIFE_FAKE_AI=1): a pretend Claude that recognises a few keywords.
// Lets screenshots and manual tests run without an API key or any cost. Never used otherwise.
import type { Analyzer } from './claude'

const PATTERNS: [RegExp, string, number, string, string][] = [
  [/\b(ran|run|jog)/i, 'END', 40, 'run_5k', 'Run'],
  [/\b(read|pages|book)/i, 'INT', 25, 'read_30_pages', 'Reading'],
  [/\b(bench|squat|deadlift|pr\b|lift)/i, 'STR', 40, 'personal_record', 'Lifting'],
  [/\b(slept|sleep)/i, 'VIT', 15, 'sleep_8h', 'Sleep'],
  [/\b(journal|meditat)/i, 'WIS', 15, 'journal_entry', 'Reflection'],
  [/\b(friends|party|talk|present)/i, 'CHA', 20, 'social_time', 'Social time']
]

export const fakeAnalyzer: Analyzer = async (content, _rules, today) => {
  if (content.some((c) => c.type === 'document' || c.type === 'image')) {
    await new Promise((r) => setTimeout(r, 300))
    return {
      entries: [{ day: today, summary: 'Health checkup results', is_workout: false, changes: [{ stat: 'VIT', xp: 40, activity: 'health_checkup', reason: 'Got a checkup' }] }],
      facts: ['(fake AI) Example fact from the document'],
      comment: '(fake AI) Pretended to read the document.'
    }
  }
  const text = content.map((c) => (c.type === 'text' ? c.text : '')).join(' ')
  await new Promise((r) => setTimeout(r, 300))
  const changes = PATTERNS.filter(([re]) => re.test(text)).map(([, stat, xp, activity, reason]) => ({ stat, xp, activity, reason }))
  return {
    entries: changes.length ? [{ day: today, summary: text.slice(0, 80), is_workout: changes.some((c) => c.stat === 'STR'), changes }] : [],
    facts: [],
    comment: changes.length ? '(fake AI) Matched a few keywords.' : '(fake AI) Nothing recognised.'
  }
}
