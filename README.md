# Life Stats

An RPG-style **character sheet for your real life**. Your stats (Strength, Endurance, Vitality,
Intelligence, Wisdom, Charisma, Discipline) level up from the things you actually do. Tell it what
you did, upload a document, or sync your Hevy workouts, and the Stats Window shows what changed.

Everything stays on your computer. Your data lives in `~/life-stats-data`, never in this repository.

## Download

Get the latest version from the [Releases page](https://github.com/faasoud-code/life-stats/releases):

- **Windows:** download `Life-Stats-Setup-<version>.exe` and run it. Windows may say *"Windows protected
  your PC"* because the app isn't signed. Click **More info → Run anyway**.
- **Linux:** download `Life-Stats-<version>.AppImage`, make it executable (right-click → Properties →
  allow running as a program, or `chmod +x Life-Stats-*.AppImage`), then double-click it.

## Run it from the code

You need [Node.js](https://nodejs.org) 24.

```bash
git clone https://github.com/faasoud-code/life-stats.git
cd life-stats
npm ci
npm run dev          # start the app with live reload
```

Other commands:

| Command             | What it does                                                   |
| ------------------- | -------------------------------------------------------------- |
| `npm test`          | run the unit tests (Vitest)                                    |
| `npm run typecheck` | check the TypeScript types                                     |
| `npm run build`     | build the app into `out/`                                      |
| `npm start`         | run the built app                                              |
| `npm run dist`      | make an installer in `dist/` (AppImage on Linux, .exe on Windows) |

## Where your data lives

Everything personal is in the **`life-stats-data`** folder in your home folder
(`~/life-stats-data` on Linux, `C:\Users\<you>\life-stats-data` on Windows):

| File / folder | What it is |
| ------------- | ---------- |
| `stats.db`    | the database: every entry and every stat change (SQLite) |
| `rules.json`  | your stat list and XP rules (see below) |
| `look.json`   | your look settings (Settings → Look) |
| `settings.json` | general settings such as your character name |
| `uploads/`    | copies of the documents you uploaded |
| `secrets/`    | your API keys, encrypted with your system keychain |

To try the app with example data without touching your own, run `LIFE_DEMO=1 npm run dev`. The example data lives only in memory.

Settings → General → **Open data folder** opens it. To start over, close the app and delete the folder.
This folder is outside the code folder, so it can never be committed to Git.

## Connecting Claude

Claude reads what you type and the files you add. Choose how it runs in **Settings → Claude & keys**:

- **Your Claude plan (default, no extra cost).** Life Stats uses the [Claude Code](https://claude.com/claude-code)
  program with your Claude Pro or Max account, the same way Milky Vault does. Install it once
  (`curl -fsSL https://claude.ai/install.sh | bash` on Linux, `irm https://claude.ai/install.ps1 | iex` in PowerShell
  on Windows), run `claude` in a terminal and log in. Each message counts toward your plan's normal usage limits.
  Claude Code runs locked down: in an empty temporary folder, with no shell, web or editing tools, and at most
  permission to read the one file you uploaded.
- **API key (optional, pay per use).** Create a key at
  [console.anthropic.com → API Keys](https://console.anthropic.com/settings/keys), add credit under Billing, and
  paste the key in. This is billed separately from any Claude subscription: roughly 1 to 3 cents per message,
  more for long documents. The app never switches to the API by itself.

## Adding your API keys

Go to **Settings → Claude & keys**.

- **Anthropic (Claude)** is only needed if you choose "API key" above. The app checks the key, then saves it
  **encrypted** with your system keychain (GNOME Keyring/KWallet on Linux, the Windows credential protection on
  Windows) in `~/life-stats-data/secrets`.
- **Hevy** is optional, for syncing workouts (see below). API keys come with **Hevy Pro**: log in at
  [developers.hevy.com → API key & webhooks](https://developers.hevy.com/api-key) and copy your key. The app
  checks it with Hevy before saving it, encrypted, just like the Anthropic key.

The app's window never sees your keys again after saving. It only shows "Saved …abcd".

## Telling it what you did

On the **Status** screen, type what you did, for example *"ran 5k this morning and read 40 pages"* or *"hit a
225 bench PR"*, and press Enter. Claude (model `claude-opus-5-5`) answers in a fixed JSON format with which stats
change, a suggested amount of XP and a short reason. You see the proposal first and can change the numbers,
remove a change, add one, or change the day. **Nothing is saved until you press Confirm.** The XP rules
(caps and diminishing returns) always have the final say, so one message can never give you ten levels.

## Uploading documents

Click **Upload file** on the Status screen, or drop files anywhere on the window. Supported: **PDF**, images
(**PNG, JPG, WebP, GIF**), **CSV** and text files (**TXT, MD, JSON, TSV**). Examples: blood work, a sleep export,
a reading list or a certificate. Claude pulls out the relevant facts and proposes stat changes, which you
confirm just like a typed message. An export covering several days becomes one entry per day.

- A copy of each file is kept in `~/life-stats-data/uploads`, so the Log can always point back to it.
- The same file can't be counted twice. The app recognizes it by its fingerprint.
- Limits: PDFs up to 30 MB, images up to 5 MB, text files up to 400,000 characters. Bigger files are refused
  with a message. They are never silently cut short.
- Health documents only get modest Vitality XP. Claude doesn't give medical advice.

## Syncing Hevy workouts

Click **Sync Hevy** on the Status screen. The first time, the app fetches your **whole Hevy history** (Hevy hands
out 10 workouts per request, so you see a progress bar) and shows one summary: how many workouts, the XP total
per stat, and a list of each workout. One click on **Import** adds them all. Every workout becomes its own entry
in the Log, so you can still undo any single one.

After that, Sync only picks up workouts that weren't imported yet. Every workout is remembered by its Hevy
workout ID, also after an undo, so nothing is ever counted twice.

How a workout becomes XP (change the numbers in the `hevy` section of `rules.json`):

| Stat | From | Default |
| ---- | ---- | ------- |
| STR  | lifting: a base amount, plus volume (kg × reps, without warm-up sets), plus a bonus per PR | 20 + 3 per tonne + 15 per PR |
| END  | cardio minutes (sets with time/distance and no weight), plus a little per workout minute | 0.6/cardio min + 0.15/min |
| DIS  | showing up | 8 per workout |

A **PR** means a set whose estimated one-rep max (weight × (1 + reps/30)) beats every **earlier** workout with that
exercise. The first time you do an exercise doesn't count as a PR. Everything is still clamped by the
normal XP rules (daily caps and repeats).

## The Log and undo

Every input you give (a message, a file, a Hevy workout, or an entry added by hand) becomes an **entry**,
and every stat change points back to the entry that caused it. Before anything is saved you see the proposed
changes, and you can edit or remove them. The **Log** tab lists all entries. Click one to see why each stat
went up. **Undo** takes an entry's XP away again and **Redo** brings it back. Nothing is ever deleted.

## History

The **History** tab shows your character level and every stat over time (30 days, 90 days, a year, or
everything). All stat charts share the same scale, so you can compare them, and hovering one chart shows that
day on all of them. **Show as table** lists the same numbers as text. On the right is a feed of every level-up
and the entry that caused it.

## Changing the look

Go to **Settings → Look**. There are two looks, and each one is built from a real object instead of a
"game UI" style:

- **Training logbook** (the default, calm enough for every day): ruled paper with a red margin. Your
  level and the stat letters are written in the margin, each stat sits on its own ruled line, and the
  bars are filled in with pencil hatching. Titles you've earned get a highlighter mark.
- **Stadium scoreboard** (dark and bold): a matte board with split-flap digits and rows of bulbs.
  Records light up in amber, and a new title is stamped on.

When XP goes up, only the digits that changed move: they're re-inked in the logbook and flip over on the
scoreboard. A level-up gets one moment of its own (an ink ring or an amber flash).

The same screen also has:

- **Accent:** the color that marks progress (level-ups, titles, the tab you're on).
- **Size:** makes everything bigger or smaller.
- **Motion:** switches the animations off. They're also always off when your computer is set to reduce motion.
- **Stat colors:** off draws every bar in plain ink.

Changes show up immediately. If you used one of the old looks, it was switched to the closest new one
(System HUD and Retro Pixel → scoreboard, Fantasy RPG → logbook).

For people who want to change the code: every color and font lives in
`src/renderer/src/theme/presets.ts` as CSS variables, and the components only use those variables. Each
look also has its own stat colors, checked so that they can be told apart (including with colorblindness)
on that look's background, and every text color passes WCAG AA contrast. If you set your own stat colors
in `rules.json`, they're always used instead.

## Changing stats and XP rules

All rules are in **`~/life-stats-data/rules.json`**. The app creates this file on first start from
[`config/default-rules.json`](config/default-rules.json). Edit it in any text editor, then press **Ctrl+R**
in the app to reload. Anything you delete or mistype falls back to the default, so you can't break the app.

- **`stats`**: the list of stats. Each one has an `id` (up to 6 letters, e.g. `"LUK"`), a `name`, a
  `color` (`"#rrggbb"`) and a `description` (this tells Claude what counts toward the stat). Your list
  replaces the default list, so you can add, remove or rename stats.
- **`leveling`**: the XP curve. Going from level L to L+1 costs `baseXp × L^exponent` XP. The defaults
  (10 and 1.5) are "steady": about level 30 in a stat after a year of consistent effort.
  Your **character level** is the level of your average stat.
- **`limits`**: hard caps on XP per stat per entry, per entry, and per stat per day.
- **`diminishingReturns`**: logging the same activity several times on one day gives less XP each time.
- **`activities`**: reference XP values ("a 5 km run is worth 40 END XP"). Add your own.
- **`decay`**: optional slow XP loss for stats you neglect. Off by default. Set `"enabled": true` to switch it on.
  Decay never makes you lose a level.
- **`achievements`**: titles you can unlock. `type` is one of `entries`, `workouts`, `statXp` (needs `stat`),
  `streak`, `allStatsLevel` or `characterLevel`, and `count` is the number to reach.

## Settings

| Section  | What's there |
| -------- | ------------ |
| Look     | look (Training logbook / Stadium scoreboard), accent color, size, motion, stat colors |
| API Keys | your Anthropic and Hevy keys (checked, then stored encrypted) |
| Rules    | switch stat decay on/off, a summary of your stats and XP rules, open/reload `rules.json` |
| General  | your character name, open the data folder |

## Making a release

Releases are built by GitHub, not on your computer. Push a version tag:

```bash
git tag v1.0.0 && git push origin v1.0.0
```

The **Release** workflow then builds the Linux `.AppImage` and the Windows `Setup .exe`, and publishes both on
the [Releases page](https://github.com/faasoud-code/life-stats/releases) with download instructions. For the next
version, raise `"version"` in `package.json`, commit, and push a new tag (e.g. `v1.1.0`).

## Building blocks

Electron, React and TypeScript (electron-vite), SQLite (`node:sqlite`), Vitest and electron-builder.
GitHub Actions runs the tests on Linux and Windows on every push (`checks.yml`). Pushing a version tag
builds both installers and publishes a release (`release.yml`).
