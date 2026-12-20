// "What did you do?" - type a message, Claude proposes stat changes, you confirm them.
import { useState } from 'react'
import type { Analysis } from '@shared/api'
import { errorText } from '../lib/errors'

interface Props {
  onProposal: (a: Analysis) => void
  onUpload: () => void
  onHevy: () => void
}

export function QuestInput({ onProposal, onUpload, onHevy }: Props) {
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
        setNote({ kind: 'info', text: a.comment || 'Nothing in that message earns XP.' })
      }
    } catch (e) {
      setNote({ kind: 'error', text: errorText(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="quest-input">
      <div className="quest-row">
        <textarea
          className="text-input"
          rows={3}
          placeholder={'What did you do? e.g. "ran 5k this morning and read 40 pages"'}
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
        <div className="quest-buttons">
          <button className="btn primary" onClick={send} disabled={busy || !text.trim()}>
            {busy ? 'Thinking…' : 'Log it'}
          </button>
          <button className="btn" onClick={onUpload} disabled={busy} title="PDF, image, CSV or text file. You can also drop files anywhere on the window.">
            Upload file
          </button>
          <button className="btn" onClick={onHevy} disabled={busy} title="Import new workouts from Hevy (needs a Hevy API key in Settings)">
            Sync Hevy
          </button>
        </div>
      </div>
      {busy && <div className="quest-busy">Claude is reading your message…</div>}
      {note && <div className={`quest-note ${note.kind}`}>{note.text}</div>}
    </div>
  )
}
