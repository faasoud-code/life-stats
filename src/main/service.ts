// The app's brain on the Node side: loads rules, builds your character from the log, and saves
// confirmed drafts, reporting what changed (XP gained, level-ups, new titles).
import type { DatabaseSync } from 'node:sqlite'
import { buildCharacter, dayOf } from '@shared/character'
import { buildHistory, type History } from '@shared/history'
import type { Rules } from '@shared/rules'
import type { ChangeReport, Character, Draft, Entry } from '@shared/types'
import { Store } from './store'

export interface ServiceOptions {
  loadRules: () => Rules
  characterName: () => string
  demo?: boolean
  today?: () => string
}

export class LifeService {
  readonly store: Store
  private today: () => string

  constructor(
    db: DatabaseSync,
    private opts: ServiceOptions
  ) {
    this.store = new Store(db)
    this.today = opts.today ?? (() => dayOf(new Date()))
  }

  rules(): Rules {
    return this.opts.loadRules()
  }

  character(rules = this.rules()): Character {
    return buildCharacter(this.store.entries(), this.store.events(), rules, {
      name: this.opts.characterName(),
      today: this.today(),
      demo: this.opts.demo
    })
  }

  history(): History {
    return buildHistory(this.store.entries(), this.store.events(), this.rules(), this.today())
  }

  preview(draft: Draft): Draft {
    return this.store.clampDraft(draft, this.rules())
  }

  previewMany(drafts: Draft[]): Draft[] {
    return this.store.clampDrafts(drafts, this.rules())
  }

  /** Saves one or more confirmed drafts and tells you what changed. Already-imported ones are skipped. */
  commit(drafts: Draft[]): ChangeReport {
    const rules = this.rules()
    const before = this.character(rules)
    const saved: Entry[] = []
    for (const d of drafts) {
      const entry = this.store.save(d, rules)
      if (entry) saved.push(entry)
    }
    return this.report(before, this.character(rules), saved.map((e) => e.id))
  }

  /** Undo (or redo) an entry, with a report of what changed. */
  setUndone(entryId: number, undone: boolean): ChangeReport {
    const rules = this.rules()
    const before = this.character(rules)
    this.store.setUndone(entryId, undone)
    return this.report(before, this.character(rules), [entryId])
  }

  private report(before: Character, after: Character, entryIds: number[]): ChangeReport {
    const stats = after.stats
      .map((s) => {
        const b = before.stats.find((x) => x.id === s.id)
        return { stat: s.id, name: s.name, color: s.color, xp: s.xp - (b?.xp ?? 0), levelBefore: b?.level ?? 1, levelAfter: s.level }
      })
      .filter((s) => s.xp !== 0)
    const had = new Set(before.achievements.filter((a) => a.unlockedAt).map((a) => a.id))
    return {
      entryIds,
      stats,
      levelBefore: before.level,
      levelAfter: after.level,
      newAchievements: after.achievements
        .filter((a) => a.unlockedAt && !had.has(a.id))
        .map((a) => ({ id: a.id, title: a.title, description: a.description }))
    }
  }
}
