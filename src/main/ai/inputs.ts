// Free-text input: your message → Claude → proposed drafts (checked against the XP rules, not saved).
import type { Analysis } from '@shared/api'
import type { LifeService } from '../service'
import { ClaudeError, type Analyzer } from './claude'
import { toDrafts } from './analysis'

export const MAX_TEXT = 4000

export async function analyzeText(analyzer: Analyzer, service: LifeService, text: string, today: string): Promise<Analysis> {
  const clean = text.trim()
  if (!clean) throw new ClaudeError('Type what you did first.')
  if (clean.length > MAX_TEXT) throw new ClaudeError(`That's a long message (max ${MAX_TEXT} characters). Upload it as a text file instead.`)
  const rules = service.rules()
  const raw = await analyzer([{ type: 'text', text: clean }], rules, today)
  const result = toDrafts(raw, { source: 'prompt', summary: clean.slice(0, 200), details: clean.length > 200 ? clean : undefined }, rules, today)
  return { ...result, drafts: result.drafts.map((d) => service.preview(d)) }
}
