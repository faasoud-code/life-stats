import { describe, expect, it } from 'vitest'
import { DEFAULT_RULES, mergeRules } from '@shared/rules'
import { analysisSchema, systemPrompt, toDrafts } from '../src/main/ai/analysis'
import type { Analyzer } from '../src/main/ai/claude'
import { analyzeText } from '../src/main/ai/inputs'
import { openDb } from '../src/main/db'
import { LifeService } from '../src/main/service'

const TODAY = '2026-03-10'
const base = { source: 'prompt' as const, summary: 'ran 5k and read 40 pages' }

describe('analysis schema and prompt', () => {
  it('limits stats to your stat list', () => {
    const rules = mergeRules({ stats: [{ id: 'LUK', name: 'Luck' }] })
    const schema = JSON.stringify(analysisSchema(rules))
    expect(schema).toContain('"enum":["LUK"]')
    expect(schema).toContain('"additionalProperties":false')
  })

  it('tells Claude the stats, activities and caps', () => {
    const p = systemPrompt(DEFAULT_RULES)
    expect(p).toContain('STR (Strength)')
    expect(p).toContain('run_5k: 40 END XP')
    expect(p).toContain(`max ${DEFAULT_RULES.limits.maxXpPerStatPerEntry} XP per stat per entry`)
  })
})

describe('toDrafts', () => {
  it('turns Claude JSON into a draft with your own words as the title', () => {
    const raw = {
      entries: [
        {
          day: TODAY,
          summary: 'Run and reading',
          is_workout: false,
          changes: [
            { stat: 'END', xp: 40, activity: 'run_5k', reason: '5 km run' },
            { stat: 'INT', xp: 27, activity: 'read_30_pages', reason: '40 pages' }
          ]
        }
      ],
      facts: [],
      comment: 'Nice!'
    }
    const { drafts, comment } = toDrafts(raw, base, DEFAULT_RULES, TODAY)
    expect(comment).toBe('Nice!')
    expect(drafts).toHaveLength(1)
    expect(drafts[0]).toMatchObject({ source: 'prompt', summary: base.summary, day: TODAY, comment: 'Nice!' })
    expect(drafts[0].changes.map((c) => [c.stat, c.xp, c.activity])).toEqual([
      ['END', 40, 'run_5k'],
      ['INT', 27, 'read_30_pages']
    ])
  })

  it('cleans up odd answers', () => {
    const raw = {
      entries: [
        {
          day: '2099-01-01', // future → today
          summary: 'x',
          is_workout: 'yes',
          changes: [
            { stat: 'XYZ', xp: 10, activity: '', reason: 'unknown stat' },
            { stat: 'str', xp: 12.7, activity: 'not_a_key', reason: 'lifting' },
            { stat: 'VIT', xp: -5, activity: '', reason: 'negative' }
          ]
        },
        { day: TODAY, summary: 'empty', is_workout: false, changes: [] }
      ]
    }
    const { drafts } = toDrafts(raw, { source: 'file' }, DEFAULT_RULES, TODAY)
    expect(drafts).toHaveLength(1)
    expect(drafts[0]).toMatchObject({ day: TODAY, isWorkout: false, summary: 'x' })
    expect(drafts[0].changes).toEqual([{ stat: 'STR', xp: 13, suggestedXp: 13, activity: null, reason: 'lifting', notes: [] }])
  })

  it('survives garbage', () => {
    expect(toDrafts(null, base, DEFAULT_RULES, TODAY).drafts).toEqual([])
    expect(toDrafts({ entries: 'no' }, base, DEFAULT_RULES, TODAY).drafts).toEqual([])
  })

  it('keeps facts from documents in the details', () => {
    const raw = {
      entries: [{ day: '2026-03-01', summary: 'Blood work', is_workout: false, changes: [{ stat: 'VIT', xp: 40, activity: 'health_checkup', reason: 'checkup' }] }],
      facts: ['Vitamin D: 45 ng/mL'],
      comment: ''
    }
    const [d] = toDrafts(raw, { source: 'file', details: 'File: labs.pdf' }, DEFAULT_RULES, TODAY).drafts
    expect(d.details).toContain('File: labs.pdf')
    expect(d.details).toContain('Vitamin D: 45 ng/mL')
    expect(d.day).toBe('2026-03-01')
  })
})

describe('analyzeText', () => {
  const service = () => new LifeService(openDb(':memory:'), { loadRules: () => DEFAULT_RULES, characterName: () => 'T', today: () => TODAY })

  it('clamps Claude suggestions before you see them', async () => {
    const greedy: Analyzer = async () => ({
      entries: [{ day: TODAY, summary: 's', is_workout: false, changes: [{ stat: 'INT', xp: 99999, activity: '', reason: 'everything' }] }],
      facts: [],
      comment: ''
    })
    const a = await analyzeText(greedy, service(), 'I read the whole library', TODAY)
    expect(a.drafts[0].changes[0]).toMatchObject({ xp: DEFAULT_RULES.limits.maxXpPerStatPerEntry, suggestedXp: 99999 })
    expect(a.drafts[0].changes[0].notes.length).toBeGreaterThan(0)
  })

  it('sends your text and refuses empty messages', async () => {
    let seen = ''
    const spy: Analyzer = async (content) => {
      seen = content.map((c) => (c.type === 'text' ? c.text : '')).join()
      return { entries: [], facts: [], comment: 'Nothing to count.' }
    }
    const a = await analyzeText(spy, service(), '  hi  ', TODAY)
    expect(seen).toBe('hi')
    expect(a).toMatchObject({ drafts: [], comment: 'Nothing to count.' })
    await expect(analyzeText(spy, service(), '   ', TODAY)).rejects.toThrow(/Type what you did/)
  })
})
