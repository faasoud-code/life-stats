// Backend 1 (default): your Claude plan (Pro or Max), through the Claude Code program.
// Costs nothing extra; it counts toward your plan's normal usage limits.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import type { Rules } from '@shared/rules'
import { analysisSchema, systemPrompt } from './analysis'
import { ClaudeError, textFileBlock, type AnalysisInput, type Analyzer } from './analyzer'
import { runClaude } from './claudeCli'
import { limitFromErrorText, limitFromReport } from './limits'

/** Sonnet with little thinking: this is a quick, simple judgement, so it uses little of your plan's limits. */
export const PLAN_MODEL = 'sonnet'
export const PLAN_EFFORT = 'low'

/** The name the uploaded file gets inside the temporary folder (simple, so nothing in it can confuse Claude). */
export function tempFileName(name: string): string {
  return `upload${extname(name).toLowerCase().replace(/[^.\w]/g, '')}`
}

/**
 * What Claude Code gets as the message. Text files go in directly; a PDF or image is placed in the
 * (otherwise empty) working folder and Claude reads it with its Read tool.
 */
export function planPrompt(input: AnalysisInput, today: string): string {
  const parts: string[] = []
  const file = input.file
  if (file?.kind === 'text') parts.push(textFileBlock(file))
  parts.push(input.text)
  if (file && file.kind !== 'text') {
    parts.push(`The file ("${file.name}") is saved as ./${tempFileName(file.name)} in the current folder. Open it with the Read tool.`)
  }
  parts.push(`Today is ${today}.`)
  return parts.join('\n\n')
}

export const planAnalyzer: Analyzer = async (input: AnalysisInput, rules: Rules, today: string) => {
  // Claude Code always works in a fresh, empty folder, so it can't see anything else on your computer.
  const folder = mkdtempSync(join(tmpdir(), 'life-stats-claude-'))
  try {
    const needsRead = !!input.file && input.file.kind !== 'text'
    if (needsRead) writeFileSync(join(folder, tempFileName(input.file!.name)), input.file!.data, { mode: 0o600 })

    let outcome
    try {
      outcome = await runClaude({
        cwd: folder,
        system: systemPrompt(rules),
        prompt: planPrompt(input, today),
        model: PLAN_MODEL,
        effort: PLAN_EFFORT,
        tools: needsRead ? ['Read'] : [],
        jsonSchema: analysisSchema(rules)
      })
    } catch (err) {
      throw new ClaudeError((err as Error).message)
    }

    // Limit reached? Claude Code says so in its rate-limit report or in the error text.
    const r = outcome.result
    const hit =
      (outcome.rateLimit && limitFromReport(outcome.rateLimit)) ||
      (r?.isError || outcome.exitCode !== 0 ? limitFromErrorText(`${r?.text ?? ''} ${outcome.stderr}`) : null)
    if (hit) throw new ClaudeError(`${hit.message} Until then you can switch to an API key in Settings → Claude & keys.`)

    if (outcome.timedOut) throw new ClaudeError('Claude took too long to answer. Please try again.')
    if (!r || r.isError) {
      const detail = (r?.text || outcome.stderr || `exit code ${outcome.exitCode}`).trim().slice(0, 300)
      if (/not logged in|log ?in|authenticat|oauth/i.test(detail)) {
        throw new ClaudeError('Claude Code is not logged in. Open a terminal, run `claude`, and log in.')
      }
      throw new ClaudeError(`Claude Code could not answer: ${detail}`)
    }
    if (r.structured !== undefined) return r.structured
    try {
      return JSON.parse(r.text)
    } catch {
      throw new ClaudeError('Claude sent an answer the app could not read. Please try again.')
    }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
