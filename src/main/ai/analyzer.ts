// What every AI backend gets and gives back. The rest of the app only talks to an Analyzer,
// so it doesn't care whether Claude runs on your Claude plan (Claude Code) or on a paid API key.
import type { Rules } from '@shared/rules'

/** A friendly error message for the window. */
export class ClaudeError extends Error {}

export type FileKind = 'pdf' | 'image' | 'text'

/** An uploaded file, already checked for type and size (see files.ts). */
export interface UploadedFile {
  name: string
  kind: FileKind
  /** e.g. "application/pdf", "image/png", "text/csv". */
  media: string
  /** The file's bytes. Text files are UTF-8. */
  data: Buffer
}

export interface AnalysisInput {
  /** Your message, or the instruction that goes with an uploaded file. */
  text: string
  file?: UploadedFile
}

/** Something that can answer an analysis request: your Claude plan, the API, or a fake in tests. */
export type Analyzer = (input: AnalysisInput, rules: Rules, today: string) => Promise<unknown>

/** Wraps a text file so Claude sees clearly where it starts and ends. */
export function textFileBlock(file: UploadedFile): string {
  return `<file name="${file.name.replace(/"/g, "'")}">\n${file.data.toString('utf8')}\n</file>`
}
