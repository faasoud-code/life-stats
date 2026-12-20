// The window: a tab bar on top and one screen below it. Also owns the two popups every input
// goes through: "confirm changes" (DraftReview) and "what changed" (ReportPopup).
import { useCallback, useEffect, useState } from 'react'
import type { LookSettings } from '@shared/look'
import type { Rules } from '@shared/rules'
import type { HevySyncResult } from '@shared/api'
import type { ChangeReport, Character, Draft } from '@shared/types'
import { HistoryScreen } from './history/HistoryScreen'
import { LogScreen } from './log/LogScreen'
import { DraftReview } from './review/DraftReview'
import { HevyReview } from './review/HevyReview'
import { ReportPopup } from './review/ReportPopup'
import { errorText } from './lib/errors'
import { SettingsScreen, type SettingsSection } from './settings/SettingsScreen'
import { StatsWindow } from './status/StatsWindow'

export type Tab = 'status' | 'history' | 'log' | 'settings'

const TABS: { id: Tab; label: string }[] = [
  { id: 'status', label: 'Status' },
  { id: 'history', label: 'History' },
  { id: 'log', label: 'Log' },
  { id: 'settings', label: 'Settings' }
]

declare global {
  interface Window {
    /** Test helpers for screenshots. */
    __tab?: (tab: Tab, section?: SettingsSection) => void
    __review?: (drafts: Draft[]) => void
    __upload?: (paths: string[]) => void
    __hevy?: () => void
  }
}

export function App({ initialLook }: { initialLook: LookSettings }) {
  const [tab, setTab] = useState<Tab>('status')
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('look')
  const [character, setCharacter] = useState<Character | null>(null)
  const [rules, setRules] = useState<Rules | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [review, setReview] = useState<{ drafts: Draft[]; title?: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [report, setReport] = useState<ChangeReport | null>(null)
  const [reading, setReading] = useState<string[] | null>(null)
  const [dragging, setDragging] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [hevy, setHevy] = useState<HevySyncResult | null>(null)
  const [hevyProgress, setHevyProgress] = useState<{ page: number; pageCount: number } | 'starting' | null>(null)

  const reload = useCallback(() => {
    Promise.all([window.life.getCharacter(), window.life.getRules()])
      .then(([c, r]) => {
        setCharacter(c)
        setRules(r)
        setError(null)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  /** Every input ends here: check the drafts against the rules, then ask you to confirm. */
  const startReview = useCallback(async (drafts: Draft[], title?: string) => {
    const checked = await Promise.all(drafts.map((d) => window.life.previewDraft(d)))
    setReview({ drafts: checked, title })
  }, [])

  const confirm = async (drafts: Draft[]) => {
    setSaving(true)
    try {
      const r = await window.life.commitDrafts(drafts)
      setReview(null)
      setHevy(null)
      setReport(r)
      reload()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  /** Documents: Claude reads them, then you confirm the proposal like any other input. */
  const analyzeFiles = useCallback(
    async (paths: string[]) => {
      if (!paths.length) return
      setReading(paths.map((p) => p.split(/[\\/]/).pop() ?? p))
      setNotice(null)
      try {
        const a = await window.life.analyzeFiles(paths)
        const msgs = [...a.errors, ...(a.drafts.length ? [] : [a.comment || 'Nothing in these files earns XP.'])]
        if (msgs.length) setNotice(msgs.join('\n'))
        if (a.drafts.length) await startReview(a.drafts, a.drafts.length > 1 ? `From your files (${a.drafts.length} entries)` : 'From your file')
      } catch (e) {
        setNotice(errorText(e))
      } finally {
        setReading(null)
      }
    },
    [startReview]
  )

  const syncHevy = useCallback(async () => {
    setHevyProgress('starting')
    setNotice(null)
    const off = window.life.onHevyProgress((p) => setHevyProgress(p))
    try {
      setHevy(await window.life.hevySync())
    } catch (e) {
      setNotice(errorText(e))
    } finally {
      off()
      setHevyProgress(null)
    }
  }, [])

  const pickFiles = async () => analyzeFiles(await window.life.pickFiles())

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const paths = [...e.dataTransfer.files].map((f) => window.life.pathForFile(f)).filter(Boolean)
    analyzeFiles(paths)
  }

  const showReport = useCallback(
    (r: ChangeReport) => {
      setReport(r)
      reload()
    },
    [reload]
  )

  useEffect(() => {
    reload()
    window.__tab = (t, section) => {
      if (section) setSettingsSection(section)
      setTab(t)
    }
    window.__review = (d) => void startReview(d)
    window.__upload = (p) => void analyzeFiles(p)
    window.__hevy = () => void syncHevy()
    return window.life.onChanged(reload)
  }, [reload, startReview, analyzeFiles, syncHevy])

  return (
    <div
      className="app"
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
      onDrop={onDrop}
    >
      <nav className="tabbar">
        <div className="brand">LIFE STATS</div>
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
        <div className="spacer" />
        {character?.demo && <span className="demo-badge" title="Example data in a throw-away database">DEMO DATA</span>}
      </nav>
      <main className="screen">
        {error && (
          <div className="error-box" onClick={() => setError(null)}>
            {error}
          </div>
        )}
        {notice && (
          <div className="notice-box" onClick={() => setNotice(null)} title="Click to close">
            {notice}
          </div>
        )}
        {tab === 'status' && character && (
          <StatsWindow character={character} onProposal={(a) => startReview(a.drafts, "Claude's proposal")} onUpload={pickFiles} onHevy={syncHevy} />
        )}
        {tab === 'history' && character && <HistoryScreen character={character} />}
        {tab === 'log' && rules && <LogScreen rules={rules} onReport={showReport} onReview={(d) => startReview(d, 'Add by hand')} />}
        {tab === 'settings' && <SettingsScreen initialLook={initialLook} onSaved={reload} initialSection={settingsSection} />}
      </main>
      {review && rules && (
        <DraftReview drafts={review.drafts} rules={rules} title={review.title} busy={saving} onConfirm={confirm} onCancel={() => setReview(null)} />
      )}
      {hevy && rules && <HevyReview result={hevy} rules={rules} busy={saving} onConfirm={confirm} onCancel={() => setHevy(null)} />}
      {hevyProgress && (
        <div className="drop-overlay">
          <div className="drop-box">
            <div className="quest-busy">Syncing Hevy…</div>
            <div className="muted">
              {hevyProgress === 'starting' ? 'Connecting' : `Page ${hevyProgress.page} of ${Math.max(hevyProgress.page, hevyProgress.pageCount)} (10 workouts per page)`}
            </div>
          </div>
        </div>
      )}
      {report && <ReportPopup report={report} onClose={() => setReport(null)} />}
      {(dragging || reading) && (
        <div className="drop-overlay">
          <div className="drop-box">
            {reading ? (
              <>
                <div className="quest-busy">Claude is reading…</div>
                <div className="muted">{reading.join(', ')}</div>
              </>
            ) : (
              <>Drop PDFs, images, CSV or text files to log them</>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
