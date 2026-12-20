// Your editable rules: ~/life-stats-data/rules.json. Created from config/default-rules.json on first
// start; re-read every time it's needed, so edits apply without restarting (just reload the window).
import { existsSync, readFileSync } from 'node:fs'
import defaults from '../../config/default-rules.json'
import { mergeRules, type Rules } from '@shared/rules'
import { writeJson } from './jsonFile'

export function ensureRulesFile(path: string): void {
  if (!existsSync(path)) writeJson(path, defaults)
}

/**
 * Changes only "decay.enabled" in your rules.json and keeps everything else as you wrote it.
 * Refuses (instead of overwriting) if the file can't be read as JSON, so your edits are never lost.
 */
export function setDecayEnabled(path: string, enabled: boolean): void {
  ensureRulesFile(path)
  let raw: Record<string, unknown>
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    throw new Error('rules.json has a typo (it is not valid JSON), so it was not changed. Fix it or delete it to get the defaults back.')
  }
  const decay = typeof raw.decay === 'object' && raw.decay ? (raw.decay as Record<string, unknown>) : {}
  raw.decay = { ...decay, enabled }
  writeJson(path, raw)
}

export function loadRules(path: string): Rules {
  try {
    return mergeRules(JSON.parse(readFileSync(path, 'utf8')))
  } catch (err) {
    console.warn(`[rules] could not read ${path}, using the defaults:`, (err as Error).message)
    return mergeRules(null)
  }
}
