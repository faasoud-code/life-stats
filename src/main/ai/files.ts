// Document uploads: blood work (PDF), a sleep export (CSV), a certificate (image), a reading list (text)...
// The file is copied into ~/life-stats-data/uploads, sent to Claude (plan or API), and turned into proposed changes.
// Its fingerprint (SHA-256) is saved with the entries, so the same file can't be counted twice.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import type { Analysis } from '@shared/api'
import type { LifeService } from '../service'
import { toDrafts } from './analysis'
import { ClaudeError, type Analyzer, type FileKind, type UploadedFile } from './analyzer'

const TYPES: Record<string, { kind: FileKind; media: string }> = {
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

export function fileKind(path: string): { kind: FileKind; media: string } | null {
  return TYPES[extname(path).toLowerCase()] ?? null
}

const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`

/** Checks one file's type and size. Throws a friendly error for unsupported, empty or too-large files. */
export function checkFile(path: string, data: Buffer): UploadedFile {
  const name = basename(path)
  const type = fileKind(path)
  if (!type) throw new ClaudeError(`${name}: this file type isn't supported. Use PDF, an image (PNG/JPG/WebP/GIF), CSV or a text file.`)
  if (type.kind === 'pdf' && data.length > LIMITS.pdf) throw new ClaudeError(`${name} is too large (${mb(data.length)}; max ${mb(LIMITS.pdf)}).`)
  if (type.kind === 'image' && data.length > LIMITS.image) {
    throw new ClaudeError(`${name} is too large (${mb(data.length)}; max ${mb(LIMITS.image)}). Try a smaller screenshot.`)
  }
  if (type.kind === 'text') {
    const text = data.toString('utf8')
    if (text.length > LIMITS.textChars) {
      throw new ClaudeError(`${name} is too long (${text.length.toLocaleString('en-US')} characters; max ${LIMITS.textChars.toLocaleString('en-US')}). Export a shorter period and try again.`)
    }
    if (!text.trim()) throw new ClaudeError(`${name} is empty.`)
  }
  return { name, kind: type.kind, media: type.media, data }
}

/** What Claude is asked to do with an uploaded file. */
export function fileInstruction(name: string): string {
  return `The user uploaded the file "${name}". Find the facts relevant to their stats (put them in "facts") and propose XP for what they did or achieved.`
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
  const file = checkFile(path, data) // checks type and size before anything is copied or sent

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
  const raw = await analyzer({ text: fileInstruction(name), file }, rules, today)
  const result = toDrafts(raw, { source: 'file', details: `File: ${name}\nSaved as: uploads/${stored}` }, rules, today)
  // Fingerprint every entry (one per day for exports), so the same file never counts twice.
  const drafts = result.drafts.map((d, i) => ({
    ...d,
    summary: d.summary === 'Entry' ? name : d.summary,
    externalId: result.drafts.length === 1 ? fingerprint : `${fingerprint}#${i + 1}`
  }))
  return { ...result, drafts: drafts.map((d) => service.preview(d)) }
}
