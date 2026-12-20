// Your editable rules: ~/life-stats-data/rules.json. Created from config/default-rules.json on first
// start; re-read every time it's needed, so edits apply without restarting (just reload the window).
import { existsSync, readFileSync } from 'node:fs'
import defaults from '../../config/default-rules.json'
import { mergeRules, type Rules } from '@shared/rules'
import { writeJson } from './jsonFile'

export function ensureRulesFile(path: string): void {
  if (!existsSync(path)) writeJson(path, defaults)
}

export function loadRules(path: string): Rules {
  try {
    return mergeRules(JSON.parse(readFileSync(path, 'utf8')))
  } catch (err) {
    console.warn(`[rules] could not read ${path}, using the defaults:`, (err as Error).message)
    return mergeRules(null)
  }
}
