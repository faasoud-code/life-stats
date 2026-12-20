// Where your data lives. Everything personal goes in ~/life-stats-data (outside the code folder,
// never in Git). Tests and screenshots point LIFE_STATS_DATA_DIR at a scratch folder instead.
import { homedir } from 'node:os'
import { join } from 'node:path'

export const DATA_DIR = process.env.LIFE_STATS_DATA_DIR || join(homedir(), 'life-stats-data')

export const paths = {
  rules: join(DATA_DIR, 'rules.json'),
  settings: join(DATA_DIR, 'settings.json'),
  look: join(DATA_DIR, 'look.json'),
  db: join(DATA_DIR, 'stats.db'),
  uploads: join(DATA_DIR, 'uploads'),
  secrets: join(DATA_DIR, 'secrets')
}
