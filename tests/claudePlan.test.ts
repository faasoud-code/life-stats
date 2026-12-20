// The "your Claude plan" backend: reading Claude Code's output (recorded real answers in
// tests/fixtures, copied from milky-vault), spotting usage limits, and what we send it.
// Never runs the real `claude` program.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LineSplitter, parseCliLine, type CliEvent } from '../src/main/ai/claudeStream'
import { limitFromErrorText, limitFromReport } from '../src/main/ai/limits'
import { planPrompt, tempFileName } from '../src/main/ai/planAnalyzer'

const fixture = (name: string) => join(__dirname, 'fixtures', name)
const TODAY = '2026-03-10'

describe('reading Claude Code output', () => {
  const events: CliEvent[] = readFileSync(fixture('claude-stream.jsonl'), 'utf8').split('\n').flatMap(parseCliLine)

  it('sees the start (tools, no API key), the limits report and the result', () => {
    expect(events.find((e) => e.kind === 'init')).toMatchObject({ kind: 'init', apiKeySource: 'none' })
    expect(events.find((e) => e.kind === 'result')).toMatchObject({ kind: 'result', result: { isError: false, text: 'Hello there, friend!' } })
    expect(events.some((e) => e.kind === 'rateLimit')).toBe(true)
  })

  it('reads structured (JSON schema) answers', () => {
    const r = parseCliLine(readFileSync(fixture('claude-structured.json'), 'utf8').replace(/\n/g, ' '))[0]
    expect(r).toMatchObject({ kind: 'result', result: { structured: { subject: 'Geschichte' } } })
  })

  it('splits a stream into whole lines and ignores junk', () => {
    const s = new LineSplitter()
    expect(s.push('{"a":1}\n{"b"')).toEqual(['{"a":1}'])
    expect(s.push(':2}\n')).toEqual(['{"b":2}'])
    expect(parseCliLine('not json')).toEqual([])
  })
})

describe('plan limits', () => {
  const ok = { status: 'allowed', unifiedWindows: { five_hour: { utilization: 0.58, resetsAt: 1796001000, status: 'allowed' } } }

  it('only complains when a limit is actually reached, and says when it resets', () => {
    expect(limitFromReport(ok)).toBeNull()
    const hit = limitFromReport({ ...ok, unifiedWindows: { seven_day: { utilization: 1, resetsAt: 1796001000, status: 'rejected' } } })
    expect(hit).toMatchObject({ resetsAt: 1796001000000 })
    expect(hit?.message).toMatch(/weekly limit is reached/)
    expect(limitFromErrorText('Claude AI usage limit reached|1796001000')?.resetsAt).toBe(1796001000000)
    expect(limitFromErrorText('some other error')).toBeNull()
  })
})

describe('what Claude Code gets', () => {
  it('a typed message, with the date', () => {
    expect(planPrompt({ text: 'ran 5k' }, TODAY)).toBe(`ran 5k\n\nToday is ${TODAY}.`)
  })

  it('text files inline, PDFs and images as a file to Read', () => {
    const csv = { name: 'sleep.csv', kind: 'text' as const, media: 'text/csv', data: Buffer.from('date,hours') }
    expect(planPrompt({ text: 'Look at it.', file: csv }, TODAY)).toBe(`<file name="sleep.csv">\ndate,hours\n</file>\n\nLook at it.\n\nToday is ${TODAY}.`)

    const pdf = { name: 'Blood work (May).PDF', kind: 'pdf' as const, media: 'application/pdf', data: Buffer.from('%PDF') }
    const prompt = planPrompt({ text: 'Look at it.', file: pdf }, TODAY)
    expect(prompt).toContain('./upload.pdf')
    expect(prompt).not.toContain('%PDF')
  })

  it('gives the temporary copy a plain name', () => {
    expect(tempFileName('../../evil name.JPG')).toBe('upload.jpg')
    expect(tempFileName('no-extension')).toBe('upload')
  })
})
