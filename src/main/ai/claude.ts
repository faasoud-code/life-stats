// The one place that talks to the Claude API. It sends your message (or document) with the
// instructions from analysis.ts and gets back JSON in exactly the shape of analysisSchema().
import Anthropic from '@anthropic-ai/sdk'
import type { Rules } from '@shared/rules'
import { analysisSchema, systemPrompt } from './analysis'

export const MODEL = 'claude-opus-5-5'

/** A friendly error message for the window. */
export class ClaudeError extends Error {}

export type ContentBlock = Anthropic.Beta.BetaContentBlockParam

/** Something that can answer an analysis request: the real API, or a fake in tests. */
export type Analyzer = (content: ContentBlock[], rules: Rules, today: string) => Promise<unknown>

export function claudeAnalyzer(getKey: () => Promise<string | null>): Analyzer {
  let client: Anthropic | null = null
  let clientKey = ''

  return async (content, rules, today) => {
    const key = await getKey()
    if (!key) throw new ClaudeError('No Anthropic API key saved yet. Add one in Settings → API Keys.')
    if (!client || clientKey !== key) {
      client = new Anthropic({ apiKey: key, maxRetries: 2 })
      clientKey = key
    }
    try {
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        // Same instructions every time (only changes when you edit rules.json), so they are cached.
        system: [{ type: 'text', text: systemPrompt(rules), cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: [...content, { type: 'text', text: `Today is ${today}.` }] }],
        output_config: {
          effort: 'low', // a quick, simple judgement: keeps it fast and cheap
          format: { type: 'json_schema', schema: analysisSchema(rules) }
        },
        // If the safety filter declines, the API lets a fallback model answer instead.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default'
      })
      const message = await stream.finalMessage()
      if (message.stop_reason === 'refusal') throw new ClaudeError('Claude declined this request. Try describing it differently.')
      if (message.stop_reason === 'max_tokens') throw new ClaudeError('The answer was too long. Try a shorter message or a smaller file.')
      const text = message.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('')
      try {
        return JSON.parse(text)
      } catch {
        throw new ClaudeError('Claude sent an answer the app could not read. Please try again.')
      }
    } catch (err) {
      throw friendly(err)
    }
  }
}

/** Checks a key with a tiny free request (lists models). */
export async function testAnthropicKey(key: string): Promise<void> {
  try {
    await new Anthropic({ apiKey: key, maxRetries: 1 }).models.list({ limit: 1 })
  } catch (err) {
    throw friendly(err)
  }
}

function friendly(err: unknown): Error {
  if (err instanceof ClaudeError) return err
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return new ClaudeError('Anthropic refused the API key. Check it in Settings → API Keys.')
  }
  if (err instanceof Anthropic.RateLimitError) return new ClaudeError('The Anthropic API is busy for your account (rate limit). Try again in a minute.')
  if (err instanceof Anthropic.BadRequestError && /credit balance/i.test(err.message)) {
    return new ClaudeError('Your Anthropic API credit is used up. Add credit at console.anthropic.com → Billing.')
  }
  if (err instanceof Anthropic.APIConnectionError) return new ClaudeError('Could not reach the Anthropic API. Check your internet connection.')
  if (err instanceof Anthropic.APIError) return new ClaudeError(`Anthropic API error ${err.status ?? ''}: ${err.message}`.trim())
  return err instanceof Error ? err : new Error(String(err))
}
