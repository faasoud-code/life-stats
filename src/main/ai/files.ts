// Document uploads: blood work (PDF), a sleep export (CSV), a certificate (image), a reading list (text)...
// The file is copied into ~/life-stats-data/uploads, sent to Claude, and turned into proposed changes.
// Its fingerprint (SHA-256) is saved with the entries, so the same file can't be counted twice.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import type { Analysis } from '@shared/api'
import type { LifeService } from '../service'
import { toDrafts } from './analysis'
import { ClaudeError, type Analyzer, type ContentBlock } from './claude'

type Kind = 'pdf' | 'image' | 'text'

const TYPES: Record<string, { kind: Kind; media: string }> = {
  '.pdf': { kind: 'pdf', media: 'application/pdf' },
  '.png': { kind: 'image', media: 'image/png' },
  '.jpg': { kind: 'image', media: 'image/jpeg' },
  '.jpeg': { kind: 'image', media: 'image/jpeg' },
  '.gif': { kind: 'image', media: 'image/gif' },
  '.webp': { kind: 'image', media: 'image/webp' },
  '.csv': { kind: 'text', media: 'text/csv' },
  '.tsv': { kind: 'text', media: 'text/tab-separated-values' },
  '.txt': { kind: 'text', media: 'text/plain' },
  '.md': { kind: 'text', media: 'text/markdown' },
  '.json': { kind: 'text', media: 'application/json' }
}

export const UPLOAD_EXTENSIONS = Object.keys(TYPES).map((e) => e.slice(1))

/** Size limits (the API's limits are a bit higher; this keeps requests fast and affordable). */
export const LIMITS = { pdf: 30 * 1024 * 1024, image: 5 * 1024 * 1024, textChars: 400_000 }

export function fileKind(path: string): { kind: Kind; media: string } | null {
  return TYPES[extname(path).toLowerCase()] ?? null
}

const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`

/** The content Claude gets for one file. Throws a friendly error for unsupported or too-large files. */
export function fileContent(path: string, data: Buffer): ContentBlock[] {
  const name = basename(path)
  const type = fileKind(path)
  if (!type) throw new ClaudeError(`${name}: this file type isn't supported. Use PDF, an image (PNG/JPG/WebP/GIF), CSV or a text file.`)
  const intro: ContentBlock = {
    type: 'text',
    text: `The user uploaded the file "${name}". Find the facts relevant to their stats (put them in "facts") and propose XP for what they did or achieved.`
  }
  if (type.kind === 'pdf') {
    if (data.length > LIMITS.pdf) throw new ClaudeError(`${name} is too large (${mb(data.length)}; max ${mb(LIMITS.pdf)}).`)
    return [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: data.toString('base64') }, title: name }, intro]
  }
  if (type.kind === 'image') {
    if (data.length > LIMITS.image) throw new ClaudeError(`${name} is too large (${mb(data.length)}; max ${mb(LIMITS.image)}). Try a smaller screenshot.`)
    return [
      {
        type: 'image',
        source: { type: 'base64', media_type: type.media as 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp', data: data.toString('base64') }
      },
      intro
    ]
  }
  const text = data.toString('utf8')
  if (text.length > LIMITS.textChars) {
    throw new ClaudeError(`${name} is too long (${text.length.toLocaleString('en-US')} characters; max ${LIMITS.textChars.toLocaleString('en-US')}). Export a shorter period and try again.`)
  }
  if (!text.trim()) throw new ClaudeError(`${name} is empty.`)
  return [{ type: 'document', source: { type: 'text', media_type: 'text/plain', data: text }, title: name }, intro]
}

/** A safe file name for the uploads folder: day + short fingerprint + original name. */
export function storedName(day: string, hash: string, original: string): string {
  const clean = basename(original).replace(/[^\w.\- ]+/g, '_').slice(-80)
  return `${day}-${hash.slice(0, 8)}-${clean}`
}

export async function analyzeFile(analyzer: Analyzer, service: LifeService, uploadsDir: string, path: string, today: string): Promise<Analysis> {
  const name = basename(path)
  let size: number
  try {
    size = statSync(path).size
  } catch {
    throw new ClaudeError(`${name}: file not found.`)
  }
  if (size > LIMITS.pdf) throw new ClaudeError(`${name} is too large (${mb(size)}).`)
  const data = readFileSync(path)
  const content = fileContent(path, data) // checks type and size before anything is copied or sent

  const hash = createHash('sha256').update(data).digest('hex')
  const fingerprint = `sha256:${hash}`
  if (service.store.externalIdsWithPrefix('file', fingerprint).length) {
    throw new ClaudeError(`${name} was already uploaded before. Find it in the Log (you can Undo/Redo it there).`)
  }

  // Keep a copy, so the Log can always point back to the original document.
  mkdirSync(uploadsDir, { recursive: true, mode: 0o700 })
  const stored = storedName(today, hash, name)
  if (!existsSync(join(uploadsDir, stored))) copyFileSync(path, join(uploadsDir, stored))

  const rules = service.rules()
  const raw = await analyzer(content, rules, today)
  const result = toDrafts(raw, { source: 'file', details: `File: ${name}\nSaved as: uploads/${stored}` }, rules, today)
  // Fingerprint every entry (one per day for exports), so the same file never counts twice.
  const drafts = result.drafts.map((d, i) => ({
    ...d,
    summary: d.summary === 'Entry' ? name : d.summary,
    externalId: result.drafts.length === 1 ? fingerprint : `${fingerprint}#${i + 1}`
  }))
  return { ...result, drafts: drafts.map((d) => service.preview(d)) }
}
