// "What did you do today?" - type a message, Claude proposes stat changes, you confirm them.
import { useState } from 'react'
import type { Analysis } from '@shared/api'
import { errorText } from '../lib/errors'

interface Props {
  onProposal: (a: Analysis) => void
  onUpload: () => void
  onHevy: () => void
  onOpenKeys: () => void
}

export function QuestInput({ onProposal, onUpload, onHevy, onOpenKeys }: Props) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ kind: 'info' | 'error'; text: string } | null>(null)

  const send = async () => {
    if (!text.trim() || busy) return
    setBusy(true)
    setNote(null)
    try {
      const a = await window.life.analyzeText(text)
      if (a.drafts.length) {
        onProposal(a)
        setText('')
      } else {
        setNote({ kind: 'info', text: a.comment || "Claude didn't find anything in that which earns XP. Try saying what you did and for how long." })
      }
    } catch (e) {
      setNote({ kind: 'error', text: errorText(e) })
    } finally {
      setBusy(false)
    }
  }

  // Errors that are fixed in Settings → Claude & keys (missing key, Claude Code not installed or logged in).
  const needsSettings = note?.kind === 'error' && /Claude & keys|Claude Code/.test(note.text)

  return (
    <div className={`entry ${busy ? 'busy' : ''}`}>
      <label className="entry-label" htmlFor="entry-text">
        What did you do today?
      </label>
      <div className="entry-row">
        <textarea
          id="entry-text"
          className="text-input entry-text"
          rows={2}
          placeholder="Ran 5k before work, read 40 pages, called Mum"
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
        />
        <button className="btn primary" onClick={send} disabled={busy || !text.trim()}>
          {busy ? 'Reading…' : 'Log it'}
        </button>
      </div>
      <div className="entry-more">
        <span className="entry-hint">{busy ? 'Claude is reading what you wrote…' : 'Enter to log · Shift+Enter for a new line'}</span>
        <div className="spacer" />
        <button className="text-btn" onClick={onUpload} disabled={busy} title="PDF, photo, CSV or text file. You can also drop files anywhere on the window.">
          Add a file
        </button>
        <button className="text-btn" onClick={onHevy} disabled={busy} title="Pull new workouts from Hevy (needs a Hevy API key in Settings)">
          Pull from Hevy
        </button>
      </div>
      {note && (
        <div className={`note ${note.kind}`} role={note.kind === 'error' ? 'alert' : 'status'}>
          <span className="pre-line">{note.text}</span>
          {needsSettings && (
            <button className="text-btn" onClick={onOpenKeys}>
              Open settings
            </button>
          )}
          <button className="text-btn dismiss" onClick={() => setNote(null)} aria-label="Dismiss">
            Dismiss
          </button>
        </div>
      )}
    </div>
  )
}
