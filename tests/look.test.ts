import { describe, expect, it } from 'vitest'
import { DEFAULT_LOOK, sanitizeLook } from '@shared/look'

describe('look settings', () => {
  it('maps looks from before the redesign to the closest new one', () => {
    expect(sanitizeLook({ preset: 'hud', accent: '#38d9ff', effects: false }).preset).toBe('scoreboard')
    expect(sanitizeLook({ preset: 'pixel' }).preset).toBe('scoreboard')
    expect(sanitizeLook({ preset: 'fantasy' }).preset).toBe('logbook')
  })

  it("drops an old preset's accent but keeps the old effects switch as motion", () => {
    expect(sanitizeLook({ preset: 'hud', accent: '#38d9ff', effects: false })).toMatchObject({ accent: null, motion: false })
    expect(sanitizeLook({ preset: 'logbook', accent: '#ff0000' }).accent).toBe('#ff0000')
  })

  it('falls back to the defaults for nonsense', () => {
    expect(sanitizeLook('nope')).toEqual(DEFAULT_LOOK)
    expect(sanitizeLook({ preset: 'neon', scale: 9, motion: 'yes' })).toEqual(DEFAULT_LOOK)
  })
})
