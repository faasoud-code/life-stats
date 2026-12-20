# CLAUDE.md - Life Stats (app code)

Electron + TypeScript + React + Vite (electron-vite) desktop app: an RPG "character sheet" whose stats
(STR END VIT INT WIS CHA DIS by default) level up from real life. Same structure, tests and release setup
as ~/projects/milky-vault. The owner is a student who knows only a little Python: explain changes simply,
keep files small and well named, comment the "why".

## Layout
- `config/default-rules.json` - default stat list + every XP rule. Copied to `~/life-stats-data/rules.json`
  on first start; the user edits that copy. `src/shared/rules.ts` `mergeRules()` merges it over the defaults
  and sanitizes everything (bad values fall back, never crash, never unlimited XP).
- `src/shared/` - types, the IPC contract (`api.ts`, add fields here first), pure logic:
  `leveling.ts` (XP curve: baseXp × L^exponent; character level = level of the average stat),
  `character.ts` (`buildCharacter()`: levels, streaks, achievements, level-ups, decay - all DERIVED from
  entries + XP events every time, nothing cached; level-ups carry the causing entry's summary), `history.ts`
  (`buildHistory()`: per-stat + character level over time, a point only on changed days), `look.ts`.
- `src/shared/clamp.ts` - `clampChanges()`: THE XP referee (diminishing returns per activity per day, caps per
  stat/entry, per entry, per stat/day). Used for the preview AND again in `Store.save()` - always starting from
  `suggestedXp` (never re-clamp a clamped number). `Store.clampDrafts()` = batch preview (same-day drafts count
  against each other).
- `src/main/` - Node side. `db.ts` (node:sqlite `stats.db`, append-only migrations, never drop), `store.ts`
  (entries + events; undo = `undone` flag; unique (source, external_id) so Hevy workouts import once, even after
  undo), `service.ts` (LifeService: character, preview, commit → ChangeReport). Demo mode (`LIFE_DEMO=1` /
  `--demo`) = seeded in-memory db. `config.ts` (DATA_DIR = `~/life-stats-data`, override with `LIFE_STATS_DATA_DIR`),
  `ipc.ts` (handlers), `rulesFile.ts`, `jsonFile.ts` (atomic writes, mode 600), `demo.ts` (seeded fake history),
  `devScreenshot.ts`.
- `src/preload/index.ts` - exposes `window.life` (exactly `LifeApi`). Renderer is sandboxed, no Node.
- `src/main/ai/`: every request goes through an `Analyzer` (`analyzer.ts`: input = text + optional checked
  `UploadedFile`; `ClaudeError`). Two backends, chosen per request by settings.json `aiBackend` (index.ts; never
  switches by itself): `planAnalyzer.ts` (DEFAULT 'plan': your Claude Pro/Max plan via Claude Code `claude -p`,
  model sonnet + effort low, runs in an empty temp folder; PDFs/images are copied there and read with the Read tool,
  text files go inline) using `claudeCli.ts` (copied from milky-vault: --tools/--restricted/--strict-mcp-config/
  dontAsk, API keys stripped, init event verified) + `claudeStream.ts` + `limits.ts`; and `apiAnalyzer.ts` ('api':
  the ONLY place that calls the API (@anthropic-ai/sdk, model `claude-opus-5-5`, beta stream,
  `output_config.format` json_schema + effort low, server-side fallbacks, cached system prompt; friendly errors).
  `analysis.ts` = system prompt + schema (stat enum from rules) + `toDrafts()` (defensive parsing).
  `inputs.ts` = text → drafts (clamped preview). `files.ts` = uploads: `checkFile()` (PDF, images, CSV/TXT/MD/JSON; size limits
  throw, never truncate); copy to `uploads/<day>-<hash8>-<name>`;
  externalId `sha256:<hash>` (`#n` per daily entry) so the same file can't count twice. `fakeAnalyzer.ts` = keyword fake for `LIFE_FAKE_AI=1` (screenshots,
  no cost). Tests inject an `Analyzer` function; never call the real API or `claude` in tests (Claude Code output is
  tested against recordings in tests/fixtures). Real checks use the user's plan limits: keep them few.
- `src/main/hevy/`: `api.ts` (HevyClient: base https://api.hevyapp.com, header `api-key`, GET /v1/workouts
  page/pageSize ≤ 10 → {page, page_count, workouts}, /v1/workouts/count, /v1/user/info for key checks; spec at
  developers.hevy.com/openapi.json), `convert.ts` (pure: volume without warm-ups, cardio, minutes, Epley e1RM
  bests, PR = beat an EARLIER workout; formulas from rules.json "hevy"), `sync.ts` (pages newest-first; skips
  imported ids; after the first full sync stops at a page of known ids; kv `hevy.bests` caches per-workout bests
  for PRs; returns drafts oldest-first via `previewMany`), `fake.ts` (fake server for tests + `LIFE_FAKE_HEVY=1`).
  Review = `review/HevyReview.tsx` (one confirm for the whole batch).
- Settings → Claude & keys (`KeysSection.tsx`): plan/API switch with Claude Code status, then the keys.
- Keys: `secrets.ts` (copied from milky-vault: Electron safeStorage, encrypted files in `~/life-stats-data/secrets`,
  refuses to save without a keychain), `keys.ts` (test-then-save; window only sees saved + last 4 chars).
- Every input becomes a `Draft` → `App.startReview()` (previewDraft) → `review/DraftReview.tsx` (edit/confirm)
  → `commitDrafts` → `review/ReportPopup.tsx` ("what changed"). `log/LogScreen.tsx` = history + undo/redo.
- `history/` = HistoryScreen (range filter, character chart, small multiples on one shared scale, synced hover,
  table view, level-up feed) + LevelChart (plain SVG step line, no chart library). Colors go via `style`, not SVG
  attrs. rules.json default stat colors = the dark reference palette; the logbook uses the light one.
- `src/renderer/src/` - `theme/presets.ts` is THE place for colors/fonts: 2 presets built from a real object,
  `logbook` (ruled paper, red margin, pencil hatching, highlighter; Recursive + Atkinson Hyperlegible Next) and
  `scoreboard` (split-flap digits, bulbs, amber; Big Shoulders Display + Sofia Sans). Components use only
  `var(--...)` (variable list at the top of presets.ts). `themeColor(id, color)` swaps default stat colors for the
  preset's validated palette (custom rules.json colors win) - use it wherever a stat color is drawn.
  `look.ts` maps old presets (hud/pixel → scoreboard, fantasy → logbook; `effects` → `motion`).
  Design rules: one `.panel-sheet` (the object) per screen, everything else `Panel variant="quiet"`; headings in
  sentence case (uppercase only for short scoreboard labels); stat colors only on marks (bars, swatches), text
  stays in ink (AA on paper); `components/Digits.tsx` animates only digits that changed; all animations in
  global.css describe only the "from" state so motion off = everything in place (`[data-motion='off']` +
  prefers-reduced-motion). Every screen has written empty / loading / error states.
  Folders: `status/` (Stats Window + QuestInput), `settings/` (Look, KeysSection, RulesSection: decay switch edits ONLY `decay.enabled` in rules.json and refuses to touch
  invalid JSON), `components/`.
- Distribution: `electron-builder.yml` (AppImage + NSIS, like milky-vault). `checks.yml` / `release.yml` copied
  from milky-vault (tag `v*` → both installers → one `gh release create`). `npm run dist` builds the AppImage
  locally; the packaged app honours the same LIFE_* env vars (verified with the screenshot helper).
  Fonts are bundled via @fontsource (no network). Screenshot runs use their own Electron profile
  (`$TMP/life-stats-screenshot-profile`), so they work while the installed app is open.
- `tests/` - vitest unit tests for pure logic.

## Rules
- ALL personal data (db, uploads, settings, look, rules, encrypted keys) lives in `~/life-stats-data`, never in
  the repo. Repo is public: before every commit run `git status` + `git diff --cached --stat` and make sure no
  personal data, .db files or keys are staged.
- Every XP change is an event pointing to the entry (prompt / file / Hevy workout) that caused it. Undo marks
  the entry undone; never delete history.
- Claude only SUGGESTS XP; the final amounts are always clamped by rules.json limits.
- Must work on Windows too: build paths with `join`, never spawn through a shell.
- Node/npm live in `~/.local/bin`. Install packages with `npm install --before=<date two weeks ago>`
  (exact versions pinned via .npmrc).
- Verify UI changes with the screenshot helper (after `npm run build`), always with a scratch data folder:
  `LIFE_STATS_DATA_DIR=/tmp/x LIFE_SCREENSHOT=/path/shot.png [LIFE_SCREENSHOT_EVAL="__tab('log')"] npx electron .`
  (`__review([draft])` opens the confirm dialog, `__tab('settings','keys')`, `__upload(['/path/file.pdf'])`, `__hevy()`). Add `LIFE_FAKE_HEVY=1` for a fake Hevy account and `LIFE_FAKE_AI=1` to try
  `window.life.analyzeText('...')` without an API key.
- Check: `npm test && npm run typecheck && npm run build`.

## Build stages (commit + push + green Checks after each)
1. project, GitHub repo + workflows, Stats Window with fake data, Settings → Look  ← done
2. SQLite database + event log (undo)  ← done
3. free-text updates through Claude (structured output, confirm/edit, clamped)  ← done (not yet tested with a real key)
4. document uploads (PDF, images, CSV, text)  ← done
5. Hevy sync (dedupe by workout id, bulk history import)  ← done (not yet tested with a real key)
6. history: charts per stat + level-up feed  ← done
7. Settings (API keys encrypted via safeStorage in ~/life-stats-data/secrets) + first release  ← done
8. Redesign: two looks built from real objects (logbook, scoreboard), no AI-default fonts/glows/KPI row  ← done
