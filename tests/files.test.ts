import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_RULES } from '@shared/rules'
import type { Analyzer } from '../src/main/ai/analyzer'
import { apiContent } from '../src/main/ai/apiAnalyzer'
import { analyzeFile, checkFile, LIMITS, storedName } from '../src/main/ai/files'
import { openDb } from '../src/main/db'
import { LifeService } from '../src/main/service'

const TODAY = '2026-03-10'
let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'life-stats-files-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const service = () => new LifeService(openDb(':memory:'), { loadRules: () => DEFAULT_RULES, characterName: () => 'T', today: () => TODAY })

describe('checkFile', () => {
  it('knows PDFs, images and text files; the API gets them as documents, images and text documents', () => {
    const pdf = checkFile('labs.pdf', Buffer.from('%PDF-1.4'))
    expect(pdf).toMatchObject({ name: 'labs.pdf', kind: 'pdf', media: 'application/pdf' })
    expect(apiContent({ text: 'x', file: pdf }, TODAY)[0]).toMatchObject({ type: 'document', source: { type: 'base64', media_type: 'application/pdf' } })
    const jpg = checkFile('cert.JPG', Buffer.from('jpeg'))
    expect(apiContent({ text: 'x', file: jpg }, TODAY)[0]).toMatchObject({ type: 'image', source: { media_type: 'image/jpeg' } })
    const csv = checkFile('sleep.csv', Buffer.from('date,hours\n2026-03-01,7.5'))
    expect(apiContent({ text: 'x', file: csv }, TODAY)[0]).toMatchObject({ type: 'document', source: { type: 'text', data: 'date,hours\n2026-03-01,7.5' } })
    expect(apiContent({ text: 'hi' }, TODAY)).toEqual([
      { type: 'text', text: 'hi' },
      { type: 'text', text: `Today is ${TODAY}.` }
    ])
  })

  it('refuses unsupported, empty and too-large files instead of cutting them short', () => {
    expect(() => checkFile('virus.exe', Buffer.from('x'))).toThrow(/isn't supported/)
    expect(() => checkFile('empty.txt', Buffer.from('  '))).toThrow(/empty/)
    expect(() => checkFile('huge.csv', Buffer.alloc(LIMITS.textChars + 1, 'a'))).toThrow(/too long/)
    expect(() => checkFile('big.png', Buffer.alloc(LIMITS.image + 1))).toThrow(/too large/)
  })

  it('makes safe stored names', () => {
    expect(storedName('2026-03-10', 'abcdef1234', '../../etc/pass wd?.pdf')).toBe('2026-03-10-abcdef12-pass wd_.pdf')
  })
})

describe('analyzeFile', () => {
  const twoNights: Analyzer = async () => ({
    entries: [
      { day: '2026-03-01', summary: 'Good sleep', is_workout: false, changes: [{ stat: 'VIT', xp: 15, activity: 'sleep_8h', reason: '8h sleep' }] },
      { day: '2026-03-02', summary: 'Good sleep', is_workout: false, changes: [{ stat: 'VIT', xp: 15, activity: 'sleep_8h', reason: '7.5h sleep' }] }
    ],
    facts: ['Mar 1: 8h', 'Mar 2: 7.5h'],
    comment: 'Two good nights.'
  })

  it('keeps a copy, fingerprints entries and refuses the same file twice', async () => {
    const s = service()
    const file = join(dir, 'sleep.csv')
    writeFileSync(file, 'date,hours\n2026-03-01,8\n2026-03-02,7.5\n')
    const uploads = join(dir, 'uploads')

    const a = await analyzeFile(twoNights, s, uploads, file, TODAY)
    expect(a.drafts).toHaveLength(2)
    expect(a.drafts.map((d) => d.day)).toEqual(['2026-03-01', '2026-03-02'])
    expect(new Set(a.drafts.map((d) => d.externalId)).size).toBe(2)
    expect(a.drafts[0].details).toContain('Mar 1: 8h')
    expect(readdirSync(uploads)).toHaveLength(1)

    s.commit(a.drafts)
    expect(s.store.entries()).toHaveLength(2)
    await expect(analyzeFile(twoNights, s, uploads, file, TODAY)).rejects.toThrow(/already uploaded/)
  })

  it('checks the file before copying or sending it', async () => {
    let called = false
    const spy: Analyzer = async () => {
      called = true
      return {}
    }
    const file = join(dir, 'notes.docx')
    writeFileSync(file, 'x')
    await expect(analyzeFile(spy, service(), join(dir, 'uploads'), file, TODAY)).rejects.toThrow(/isn't supported/)
    expect(called).toBe(false)
    expect(existsSync(join(dir, 'uploads'))).toBe(false)
    await expect(analyzeFile(spy, service(), join(dir, 'uploads'), join(dir, 'missing.pdf'), TODAY)).rejects.toThrow(/not found/)
  })
})
