// The window: a tab bar on top and one screen below it. Also owns the two popups every input
// goes through: "confirm changes" (DraftReview) and "what changed" (ReportPopup).
import { useCallback, useEffect, useState } from 'react'
import type { LookSettings } from '@shared/look'
import type { Rules } from '@shared/rules'
import type { ChangeReport, Character, Draft } from '@shared/types'
import { LogScreen } from './log/LogScreen'
import { DraftReview } from './review/DraftReview'
import { ReportPopup } from './review/ReportPopup'
import { errorText } from './lib/errors'
import { SettingsScreen, type SettingsSection } from './settings/SettingsScreen'
import { StatsWindow } from './status/StatsWindow'

export type Tab = 'status' | 'log' | 'settings'

const TABS: { id: Tab; label: string }[] = [
  { id: 'status', label: 'Status' },
  { id: 'log', label: 'Log' },
  { id: 'settings', label: 'Settings' }
]

declare global {
  interface Window {
    /** Test helpers for screenshots. */
    __tab?: (tab: Tab, section?: SettingsSection) => void
    __review?: (drafts: Draft[]) => void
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
      setReport(r)
      reload()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSaving(false)
    }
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
    return window.life.onChanged(reload)
  }, [reload, startReview])

  return (
    <div className="app">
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
        {tab === 'status' && character && (
          <StatsWindow character={character} onProposal={(a) => startReview(a.drafts, "Claude's proposal")} />
        )}
        {tab === 'log' && rules && <LogScreen rules={rules} onReport={showReport} onReview={(d) => startReview(d, 'Add by hand')} />}
        {tab === 'settings' && <SettingsScreen initialLook={initialLook} onSaved={reload} initialSection={settingsSection} />}
      </main>
      {review && rules && (
        <DraftReview drafts={review.drafts} rules={rules} title={review.title} busy={saving} onConfirm={confirm} onCancel={() => setReview(null)} />
      )}
      {report && <ReportPopup report={report} onClose={() => setReport(null)} />}
    </div>
  )
}
