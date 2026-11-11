# GreyFox — the project folder, file by file

Every file in this repository, what it does, why it exists, and whether the app
needs it. Written to be read top to bottom once, then used as a reference.

[`architecture.md`](architecture.md) explains the *ideas* behind the layers and
[`data-model.md`](data-model.md) explains every table. This document is the map:
it answers "what is this file, and can I delete it?"

---

## Contents

1. [How to read this document](#1--how-to-read-this-document)
2. [The big picture — how the app is put together](#2--the-big-picture)
3. [The root folder](#3--the-root-folder)
4. [Generated and hidden folders](#4--generated-and-hidden-folders)
5. [`assets/` — icons and splash](#5--assets)
6. [`drizzle/` — the database migrations](#6--drizzle--the-database-migrations)
7. [`docs/` — reference material](#7--docs)
8. [`scripts/`](#8--scripts)
9. [`src/app/` — the screens (routes)](#9--srcapp--the-screens)
10. [`src/components/` — the building blocks of the UI](#10--srccomponents)
11. [`src/features/` — hooks that connect screens to data](#11--srcfeatures)
12. [`src/db/` — the database layer](#12--srcdb)
13. [`src/lib/` — pure logic](#13--srclib)
14. [`src/stores/`, `src/theme/`, `src/types/`](#14--srcstores-srctheme-srctypes)
15. [The tests](#15--the-tests)
16. [What you can delete when the app is finished](#16--what-you-can-delete)

---

## 1 · How to read this document

Every file gets one of these labels:

| Label | Means | Can I delete it? |
|---|---|---|
| **App** | Built into the app on the phone, or needed to build it. | **No.** The app breaks without it. |
| **Project** | Not inside the app, but needed to develop, test, rebuild or understand it. | Not while you still work on the project. |
| **Generated** | Made by a tool. Never edit it by hand. | Yes, any time — the tool makes it again. |
| **Reference** | Notes, plans and designs written while building. | Yes, once the app is finished — git history keeps a copy. |
| **Delete** | Leftovers that should not be in the project at all. | Yes, now. |
| **Local** | Yours, on this computer only; never committed. | Your call — nothing in the app or the repository depends on it. |

Two words used everywhere below:

- **Route** — a screen you can navigate to. With `expo-router`, a file inside
  `src/app/` *is* a screen: `src/app/(tabs)/gym/index.tsx` is the screen at
  `/gym`. This is the same idea as the Next.js app router.
- **Hook** — a function whose name starts with `use` (`useSettings`,
  `useHourEntries`). React calls it while drawing a component. Most hooks in
  this app read from the database and redraw the screen when the data changes.

---

## 2 · The big picture

### How the app starts

1. **`package.json`** says `"main": "expo-router/entry"`. That is the first
   code that runs. It hands control to `expo-router`.
2. `expo-router` reads **`src/app/`** and builds the navigation from the files
   in it. The outermost file is **`src/app/_layout.tsx`**.
3. `_layout.tsx` does four things **before any screen appears**:
   - runs the database **migrations** (creates or updates the tables);
   - runs the **first-run seed** (default categories, fields, muscle groups…)
     and, once per library version, the **starting library** (200 foods, 643
     exercises);
   - puts back a **workout** or a **cardio session** that was running when the
     app was last closed;
   - wraps everything in the **theme** (dark or light colours).
4. Then **`src/app/index.tsx`** sends you to **`/today`**, and the five tabs
   in **`src/app/(tabs)/_layout.tsx`** appear at the bottom.

Before any of that, when `src/db/client.ts` is first loaded, it finishes a
**Delete all data** the phone died in the middle of, checks whether a backup
restore was interrupted and repairs it, then opens the SQLite file.

### How data travels — the layers

Every feature follows the same path. Using "log 2 hours of Dev" as the example:

```
Screen (src/app/(tabs)/today/index.tsx)            what you see and tap
   │ uses
   ▼
Component (src/components/today/grid-cell.tsx)     a reusable piece of UI
   │ calls a hook from
   ▼
Feature hook (src/features/hours/index.ts)         useSetHourEntry()
   │ calls
   ▼
Repository (src/db/repositories/hours.ts)          setHourEntry() → SQL
   │ writes to
   ▼
SQLite file on the phone (greyfox.db)
   │ SQLite reports "hour_entries changed"
   ▼
Every useLiveQuery reading hour_entries re-runs    Today, Graphs, Day details
                                                   all redraw on their own
```

Beside that main path:

| Folder | Job | Knows about React? | Knows about the database? |
|---|---|---|---|
| `src/app/` | Screens. Put components together. | Yes | No (only through hooks) |
| `src/components/` | Reusable UI pieces. | Yes | Mostly no |
| `src/features/` | Hooks: read and write one domain. | Yes | Yes (through repositories) |
| `src/db/` | Tables, SQL, migrations, backup. | Barely | Yes — it *is* the database layer |
| `src/lib/` | Pure calculations: dates, units, GPS, calories, targets. | **No** | **No** |
| `src/stores/` | Memory-only state that must outlive a screen (rest timer, a run being recorded). | Yes | Partly |
| `src/theme/` | Colours, spacing, fonts, the dark/light switch. | Yes | No |
| `src/i18n/` | Every word the app says, in English and French, and how each language writes numbers and dates. | Yes | No |
| `src/types/` | TypeScript shapes shared by everything. | No | No |

**Why `lib/` knows nothing about React or the database:** it is where the
arithmetic lives — week boundaries, GPS distance, calorie models, goal history.
Being wrong there is *silent* (a number is just slightly off), so that code is
kept pure and every file in it has tests. Pure code can be tested in Node
without a phone.

---

## 3 · The root folder

| File | Label | What it is |
|---|---|---|
| `package.json` | **App** | The project's identity card. Lists every library the app uses (`dependencies`) and the ones only used while developing (`devDependencies`), the shortcut commands (`npm start`, `npm test`, `npm run lint`, `npm run check:theme`, `npm run check:i18n`, `npm run make:library`, `npm run make:licences`), and the Jest test settings. `"main": "expo-router/entry"` is the app's starting point. The `//devDependencies` note explains why two odd packages (`@emnapi/*`) must stay: without them the cloud build fails on install. |
| `package-lock.json` | **App** | The exact version of every library *and every library's library*, so every install — yours and the cloud build's — gets identical code. Written by `npm install`. Never edit by hand, always commit it. |
| `app.json` | **App** | The app's configuration for Expo: name ("GreyFox"), package id (`com.ramyrxr.greyfox`), icons, splash screen, Android **permissions** (location while the app is in use, the location foreground service, notifications, `RECEIVE_BOOT_COMPLETED`; background location is blocked outright, since recording through a foreground service does not need it), `allowBackup: false` (Android must not copy the database to a Google account on its own — the export is the only copy), the **update** settings (Expo's update server, checked when the app opens, and a `fingerprint` runtime version so a JavaScript update only reaches builds with the same native side), and **plugins** — setup steps that native modules (location, notifications, maps, SQLite…) apply when the native project is generated. Change native settings here, never in `android/`. |
| `eas.json` | **App** | Settings for **EAS Build**, Expo's cloud build service. Three profiles: `development` (the dev-client APK you install to work with Metro), `preview` (a normal APK to share, its build number counting up by itself so each one installs over the last) and `production` (the Play Store bundle). Each listens on the update channel of the same name, which is what `eas update --channel preview` publishes to. |
| `tsconfig.json` | **App** | TypeScript settings: `strict` mode, and the **`@/` alias** — `@/lib` means `src/lib`. Metro also reads this alias to find files, so the app does not bundle without it. |
| `babel.config.js` | **App** | Babel turns modern TypeScript/JSX into code the phone runs. This file exists for one reason: the `inline-import` plugin, which turns each migration `.sql` file — and the privacy policy's `.md` — into a text string inside the app. A phone has no project folder to read files from, so without this the migrations would silently never run. |
| `metro.config.js` | **App** | Metro is the bundler (it packs all code into one file for the phone). This file tells it that `.sql` and `.md` files are source code, so the migrations and the privacy policy can be imported at all. |
| `plugins/with-library-images.js` | **App** | A config plugin of our own, listed in `app.json`. At build time it copies the starting library's exercise pictures (exactly those in `src/db/library-image-keys.json`, from `db/exercises-dataset/images/`) into the Android app's `assets/library/` folder, and stops the build if one is missing. Exists because an EAS update may carry at most 1,000 assets and the library is 1,165 pictures: inside the APK, they are not part of any update. |
| `fingerprint.config.js` | **App** | Adds the picture list and the pictures folder to the app's native fingerprint, so changing them needs a new APK — an update can never reach an APK that lacks a picture it shows. |
| `drizzle.config.ts` | **Project** | Settings for `drizzle-kit`, the tool that **writes new migrations**: where the schema is (`src/db/schema.ts`), where migrations go (`drizzle/`), and `driver: 'expo'` so it also writes `migrations.js`. Needed every time you change a table. |
| `eslint.config.js` | **Project** | Settings for ESLint (`npm run lint`), which warns about mistakes such as unused variables or broken hook rules. Uses Expo's standard rules. |
| `README.md` | **Project** | The front page on GitHub: what the app is, how to run it, where the docs are. Part of the HQP standard. |
| `LICENSE` | **Project** | Proprietary license: all rights reserved, the code may be read but not reused. |
| `.gitignore` | **Project** | The list of files git must never save: `node_modules/`, `android/`, build files (`*.apk`), signing keys, `.env` files, local databases (`*.db`), coverage reports, editor settings, your personal working notes (`prompt*.md`, `tools-explanation.md`) and the bundled design pages. Each block has a comment saying why. It only affects files git is not already tracking — a file committed before its rule was added has to be untracked with `git rm --cached` as well. |
| `.gitattributes` | **Project** | Marks `.png`/`.jpg`/`.webp` as binary, so git never tries to merge or diff them as text. |
| `db/` | **Project** | The sources of the starting library, read by `scripts/make-library.mjs`: `200-foods-nutrition.md`, the food table, and `exercises-dataset/` — `exercises.json` (the 643 exercises: names, steps, tips, equipment, muscles), its pictures in `images/flat/` (the start and end of each movement) and `images/muscles/` (one per muscle), and the dataset's licence. Only the pictures the library uses are bundled into the app, about 19 MB of it. |
| `docs/tools-explanation.md` | **Delete** | Personal notes about the development tools installed on this computer. Nothing to do with the app. Gitignored and untracked, so it stays on your disk but is not in the repository; delete it whenever you like. |
| `prompts/` | **Delete** | Task briefs written for earlier work sessions (the cardio rebuild, the run alerts). Gitignored and untracked; the work they describe is done. |

---

## 4 · Generated and hidden folders

These are created by tools. You never edit them, and all are safe to delete —
the tool that made them makes them again.

| Folder | Label | What it is |
|---|---|---|
| `node_modules/` | **Generated** | Every library from `package.json`, downloaded by `npm install`. Hundreds of MB. Delete it and run `npm install` to get it back. Never committed. |
| `android/` | **Generated** | The native Android project (Gradle, Java/Kotlin files), created by `npx expo prebuild` or `npm run android`. Gitignored. The cloud builds (EAS) do not use your copy — they generate their own from `app.json`. That is why native settings are changed in `app.json`, never here. |
| `.expo/` | **Generated** | Expo's local cache: connected devices, generated route types. |
| `coverage/` | **Generated** | A test-coverage report left by `jest --coverage` (which lines the tests ran). Gitignored. |
| `.git/` | **Project** | Git's own database: every commit ever made. Never touch it by hand — deleting it deletes the whole history. |
| `.vscode/` | **Project** | Editor settings. `extensions.json` (committed) recommends the Expo extension to anyone who opens the project; `settings.json` (not committed) is your personal "fix and sort imports on save". |
| Personal working files | **Local** | Session notes and tool settings kept on this computer only. They are listed in `.git/info/exclude` — git's own per-computer ignore list, which is never committed — so they stay out of the repository without any committed file naming them. The app never reads them. |

---

## 5 · `assets/`

Images the **app itself** uses. All **App** — `app.json` points at them, and
the build fails if one is missing.

| File | What it is |
|---|---|
| `images/icon.png` | The app icon (1024×1024): the fox on the app's dark surface, square — iOS and Android round the corners themselves. Also the iOS icon. |
| `images/android-icon-foreground.png` | Android "adaptive icon" front layer — the fox alone on transparency. Android cuts the icon into circles, squircles or squares depending on the phone, so the fox is kept inside the middle circle that survives every cut. |
| `images/android-icon-background.png` | The adaptive icon's back layer: flat, the same colour as `backgroundColor` in `app.json`. |
| `images/android-icon-monochrome.png` | A white version on transparency, used for Android 13+ themed icons **and** as the small icon on run-alert notifications (`app.json` → `expo-notifications`). It has to be one colour: Android tints it itself, and a coloured image shows as a white square. |
| `images/splash-icon.png` | The fox on the splash screen while the app loads, drawn at the `imageWidth` set for `expo-splash-screen` in `app.json`. |
| `images/favicon.png` | The browser-tab icon if the app is ever run on the web. |
| `images/logo.png` | The mark in the header (212×320): the fox alone on transparency, shown by `src/components/layout/logo.tsx`. Not a native asset: it is bundled with the screens like any other picture. |

All seven are **made by `scripts/make-icons.mjs`** from one picture — the logo
cut out of its background, `docs/logo/greyfox-logo.png` — so the icon, the
splash and the mark in the header are one fox. That cut-out is itself made by
`scripts/make-logo-cutout.mjs` from the original artwork, `docs/logo/greyfox
logo.jpg`. Change either, run the scripts, and every file follows. The icons
are native assets: a phone shows a new icon only after a new build, not after a
reload.

---

## 6 · `drizzle/` — the database migrations

**Label: App. Never delete, never edit an old file.**

A **migration** is a small SQL script that changes the database's shape —
"create these tables", "add this column". Your phone keeps a list of the ones
it has already run, and at launch it runs only the new ones. That is how
version 1.2 of the app can open a database that version 1.0 created, **with
your real data in it**, without losing anything.

Because a phone with your data may be on any older version, **a migration that
has shipped must never change** — a fix is always a *new* migration.

| File | What it does |
|---|---|
| `0000_special_ultron.sql` | Creates every table the app started with. (drizzle-kit gives generated files a random second name; the number is what matters.) |
| `0001_cultured_mentallo.sql` | Adds `meal_values` — nutrition totals typed over a logged meal's. Unused since 2026-09-18: a meal's totals are always the sum of its foods. The table stays because a shipped migration is never edited. |
| `0002_conscious_tana_nile.sql` | Adds `pins` (favourite exercises, foods, recipes, templates) and a title on cardio sessions. |
| `0003_uneven_killraven.sql` | Adds `workout_draft` — where a workout in progress is parked, so killing the app does not lose it. |
| `0004_calm_krista_starr.sql` | Adds `show_on_today` to nutrition fields (hide a field from the Today grid without archiving it). |
| `0005_flaky_black_panther.sql` | Adds `body_weights` — one weight per day. |
| `0006_bent_hobgoblin.sql` | Adds your height to `settings`, shown and edited on the body-weight card on Today. |
| `0007_remap_palette_colours.sql` | Moves stored category/field colours onto the new colour palette (2026-09-20). |
| `0008_set_parts.sql` | Lets one gym set hold several parts — drop sets. |
| `0009_goal_history.sql` | Turns each goal from one number into a **history** of changes, so a past day keeps the goal it had. Copies the old goals across before dropping the old columns. |
| `0010_cardio_kinds.sql` | Gives each cardio activity a *kind* (walking, running, trail, cycling) for the calorie model, and gives each GPS point its moving time and segment. |
| `0011_last_backup_at.sql` | Adds `settings.last_backup_at`, the date of the last export. |
| `0012_readable_names.sql` | Adds a copy of the name beside every id that points at a named row (`hour_entries.category_name`, `meal_items.food_name`, …) so an exported backup is readable in any SQLite viewer, plus the 44 **triggers** that keep those copies right: the database fills a copy when a row is written and rewrites every copy on a rename, so the app never has to. See `docs/data-model.md` → "Names copied for reading". |
| `0013_daily_reminder.sql` | Adds `settings.reminder_enabled` (off) and `settings.reminder_minutes` (1200, which is 20:00) for the daily log reminder. Off on every existing phone, so nobody starts getting notifications after an update. |
| `0014_starting_library.sql` | Adds `settings.library_version` (0), which says which starting library a phone has been given. 0 on every existing phone, so each is given the library once on its next launch. |
| `0015_exercise_muscles.sql` | Adds `exercises.primary_muscles` and `exercises.secondary_muscles`, the muscles each exercise works, for the "Muscles worked" map. Empty on every existing exercise until the starting library fills them in. |
| `0016_language_codes.sql` | The language setting stores `en`, `fr` or `system` (follow the phone). The seed's `English` — never a choice, the control did nothing — becomes `system`; `Français` becomes `fr`. |
| `0017_hour_timer.sql` | Adds `hour_categories.timer_started_at`, for an hours stopwatch that was later taken out of the app. The column stays, unused: a migration that has been written is never edited. A plain `ADD COLUMN`: the table is not rebuilt, so the `0012` name triggers stay. |
| `meta/_journal.json` | The ordered list of migrations. Drizzle uses it to know what comes after what. |
| `meta/0000_snapshot.json` … `0017_snapshot.json` | A full picture of the schema after each migration. `drizzle-kit` compares the newest snapshot with `src/db/schema.ts` to work out what the *next* migration must do. |
| `migrations.js` | Imports every `.sql` file and the journal into one object. `src/app/_layout.tsx` hands it to `useMigrations`, which applies them on the phone. Written by `drizzle-kit`, never by hand. |

**How you make a new one:** edit `src/db/schema.ts`, then run
`npx drizzle-kit generate --name what_it_does`. It writes the `.sql`, the
snapshot, the journal line and `migrations.js`. Then add a test in
`src/db/__tests__/` that replays it (see [§15](#15--the-tests)).

---

## 7 · `docs/`

Not in the app. What was written while building it.

| File | Label | What it is |
|---|---|---|
| `project-structure.md` | **Project** | This document. |
| `principles.md` | **Project** | The rules the code follows and why: the costs of being local-first, the **five traps** (local dates, one unit, nothing derived stored, archive not delete, relative media paths), what the tests must cover, and what "done" means. Code comments that say "trap 2" point here. |
| `explanation.md` | **Project** | The start-here explanation: what the app does, how it is built, how a value travels from a keystroke to a chart, and what every tool in it is for. |
| `architecture.md` | **Project** | The layers and the reasoning behind them: where state lives, the start-up order, the GPS recording, the folder tree. |
| `data-model.md` | **Project** | **The** source of truth for the database: every table, every column, and which screen needed it. Update it whenever the schema changes. |
| `db-explanation.md` | **Project** | How SQLite works underneath — the file, the page format, why not JSON. |
| `screens.md` | **Project** | Every screen by name and route, every window by component, and the retired names with where each went — the shared vocabulary. |
| `design-system.md` | **Project** | The visual rules: the three header types, what each colour means, motion, the day circles, the shared components. |
| `privacy-policy.md` | **App** | The privacy policy: the app shows this very file (Settings → Privacy policy), read in at build time, and it is what a store listing will link to. What the app keeps, the two things that go online, each permission, and how to delete everything. A test fails if `app.json` gains a permission the policy does not explain, or turns Android backup back on. |
| `privacy-policy.fr.md` | **App** | The same policy in French, shown when the app is in French. A test checks it keeps the English one's sections in the same order and passes the same permission and backup checks — so a change to one without the other fails. |
| `theming.md` | **Project** | The colour values for dark and light mode, measured, and why there are two colour systems. |
| `idea.md` | **Project** | The product brief: the tabs, the features and how they relate. Began as the brief the app was built from, before any code; brought up to date with what the app became on 2026-10-14. |

---

## 8 · `scripts/`

| File | Label | What it is |
|---|---|---|
| `check-i18n.mjs` | **Project** | Run with `npm run check:i18n`. Parses every screen with the TypeScript compiler and fails on English written straight into it — text between tags, words in `title`/`label`/`hint`/screen-reader props, alert texts, error messages — instead of read from `src/i18n`. The whole app is translated, so there is no list of exceptions: a line that is not for people (an error only a developer sees, a map credit) carries `// i18n-ignore`. |
| `check-theme.mjs` | **Project** | Run with `npm run check:theme`. It reads every source file and fails if it finds a raw colour (like `#161826`) outside `src/theme/`, a colour frozen at module level, or a screen that shows colour without subscribing to the theme. This is what keeps "change the whole palette by editing one file" true, and what makes light mode work everywhere. |
| `make-licences.mjs` | **Project** | Run with `npm run make:licences`. Writes `src/features/settings/licences-data.ts`: every package that ships with the app (`npm ls --omit=dev --all`) and its licence text — its own file, rejoined into paragraphs for a phone screen, or the standard text of the licence it declares when it publishes none. Run it whenever a dependency changes; a test fails if one is missing. |
| `make-library.mjs` | **Project** | Run with `npm run make:library`. Reads the food table `db/200-foods-nutrition.md` and the exercise dataset `db/exercises-dataset/`, and writes `src/db/library-data.ts` — the starting library a fresh install opens with — `src/db/library-images.ts`, one `require` per picture it uses (the iOS bundle's), and `src/db/library-image-keys.json`, the same pictures as a list of keys (what the Android build copies in). Exercises are filed into the app's groups, given a measurement kind, steps written as numbered lines, and their pictures (the movement, then each main muscle). Anything it cannot read stops it and says where. Run it whenever a source changes. |
| `make-test-data.mjs` | **Project** | Writes `greyfox-test-data.db`, a backup holding eight weeks of believable data — hours, foods, meals, workouts, cardio sessions with routes, weights, to-dos — to import on a phone for testing or screenshots (Settings → Backup & restore → Import; the app restarts itself on it). It builds the file by running every migration in `drizzle/`, so it always matches the current schema. `--end`, `--weeks` and `--out` change what it writes. Needs only Node. |
| `make-icons.mjs` | **Project** | Makes every app icon in `assets/images/`, and the header's `logo.png`, from the logo's cut-out `docs/logo/greyfox-logo.png` (see [§5](#5--assets)). Run it only after changing the cut-out or the colour behind the icon: `npm install --no-save sharp`, then `node scripts/make-icons.mjs`. `--no-save` installs the image library for that one run without adding it to `package.json` — the app never needs it, and a native package in the lockfile is the kind of thing that has broken the cloud build before. |
| `make-logo-cutout.mjs` | **Project** | Cuts the fox out of the original artwork, `docs/logo/greyfox logo.jpg`, and writes `docs/logo/greyfox-logo.png`. Run it only if the artwork changes, with the same `--no-save` install of `sharp`. It finds the fox by growing the backdrop in from the picture's border and stopping at hard edges, so the soft drop shadow in the artwork is not mistaken for part of the fox. |

---

## 9 · `src/app/` — the screens

With `expo-router`, **the folder structure is the navigation**:

- `_layout.tsx` wraps every screen in its folder (a stack, the tab bar…).
- `index.tsx` is the folder's own screen (`today/index.tsx` → `/today`).
- `[id].tsx` is a screen with a variable in its address
  (`gym/history/[date].tsx` → `/gym/history/2026-09-25`).
- `(tabs)` in brackets is a **group**: it organises files but does not appear
  in the address (`(tabs)/gym/index.tsx` is `/gym`, not `/tabs/gym`).

Every file here is **App**. Each screen should mostly *arrange* components and
call hooks; the heavy lifting lives in `components/`, `features/` and `lib/`.

### The root

| File | What it does and why |
|---|---|
| `_layout.tsx` | **The gate in front of the database.** Runs the migrations and the first-run seed, puts back a workout or cardio session left running, and shows a plain "Preparing your data…" screen until all of that finishes — a screen that appeared earlier would read empty tables. Shows an error instead of carrying on if a migration fails. Also wraps the app in the theme, keeps the gym rest timer ticking whichever screen is open, and saves the cardio route when the app goes to the background. Each of those launch jobs is a hook that lives with its feature (`useRestTimerTick`, `useCardioRecovery`, `useFoodImageAdoption`, `useReminderSync`), so this file only decides *when* they run. `ErrorBoundary` shows a "try again" screen if any screen crashes while reading data. |
| `index.tsx` | The address `/` has no screen of its own; this redirects to `/today`. |

### `(tabs)/` — the five tabs

| File | What it does and why |
|---|---|
| `(tabs)/_layout.tsx` | Declares the five tabs (Today, Gym, Graphs, Cardio, Settings) and their icons. Uses a *top-tabs* navigator pinned to the bottom — unlike normal bottom tabs, it lays the screens side by side, which is what lets you swipe between tabs and stop halfway. Draws the bar with `LiquidTabBar`. |
| `today/_layout.tsx`, `gym/_layout.tsx`, `home/_layout.tsx`, `cardio/_layout.tsx`, `settings/_layout.tsx` | Each tab is its own **stack**, so opening an exercise inside Gym keeps the tab bar and Back returns within Gym. All five share the same options from `components/layout/stack-options.ts`. |

### Today tab

| File | What it does and why |
|---|---|
| `today/index.tsx` | **The write surface, for any day.** The date stepper and week strip move it to any past or future day. Holds the plan (to-do list), the hours grid, the nutrition grid, meals, body weight, and the two doors into Gym and Cardio. |
| `today/workout/index.tsx` | The live gym session: how many exercises are logged (a count, and a bar with one segment per exercise that fills as each is logged), the exercises added so far, and the session card — a status, the clock, and round Discard, Finish and Pause / Resume buttons. Discard asks before it throws the session away. |
| `today/workout/[exerciseId].tsx` | The **set logger** — the screen you hold between sets. Shows the two records to beat, a card per set (reps × weight, drops), the rest timer, a note, then the exercise's photos and videos, its target muscles (the library's muscle pictures, or the body map) and its links, and a way to the exercise's full page. |
| `today/exercise/[id].tsx` | The full exercise page, opened from the set logger. It shows the same `ExerciseDetailPage` as the Gym tab, but in Today's stack, so Back returns to your sets instead of dropping you on the Gym tab. |
| `today/cardio.tsx` | Today's cardio: sessions done today, a session in progress, the Start button that opens the pick-activity-then-target window, and **Add a session by hand** for what the phone did not record. |

### Gym tab

| File | What it does and why |
|---|---|
| `gym/index.tsx` | The exercise library by **muscle group**: pinned exercises, the group grid, templates and the history link. |
| `gym/group/[groupId].tsx` | Every exercise in one muscle group as library cards, split into Pinned and All exercises, with add, edit, pin and delete-group. |
| `gym/exercise/[id]/index.tsx` | One exercise's full page (`ExerciseDetailPage`): media, description, history, best sets. |
| `gym/history/index.tsx` | Every finished session, newest first, with totals — "what have I actually been training". |
| `gym/history/[date].tsx` | One finished session in detail, with arrows that jump to the previous/next **session** (not the previous calendar day, which is usually a rest day). Each exercise has **Edit** (its sets, in `session-entry-sheet.tsx`), and the session can be deleted, with Undo. |

### Graphs tab (the folder is still called `home`)

| File | What it does and why |
|---|---|
| `home/index.tsx` | Read-only trends: Hours, Nutrition, Gym, Cardio and Body, each with its own Day/Week/Month/Year switch and its own position in history. Only holds the five period cursors; each section is a component in `components/graphs/`. The folder is `home` because the tab was called Home until 2026-09-21 and renaming the route would break links. |
| `home/day/[date].tsx` | **Day details**: everything logged on one day across all four domains, opened by tapping a bar or from "Day details". |

### Cardio tab

| File | What it does and why |
|---|---|
| `cardio/index.tsx` | The week strip, that week's figures (distance, time, calories, speed), one card per activity, and the windows (activity, session details, all sessions). |
| `cardio/type/new.tsx` | Add an activity, from a preset (which fills the name *and* the kind) or from scratch, with optional weekly goals. |
| `cardio/type/[typeId].tsx` | Edit an activity's name, kind and goals — opened from Settings → Cardio. |

### Settings tab

| File | What it does and why |
|---|---|
| `settings/index.tsx` | The hub: version, streak, last backup, and a row into each settings page. |
| `settings/about.tsx` | The version, who made it, the **credits** — the exercise dataset's required credit with its link, the food values' source, the map's attribution — the not-medical-advice line, and links to the privacy policy and the licences. |
| `settings/privacy.tsx` | The privacy policy, drawn from `docs/privacy-policy.md` itself, or `privacy-policy.fr.md` in French, rather than a copy inside the code. |
| `settings/licences.tsx` | Every open-source package GreyFox ships with and its licence, a screen at a time; a package's full text opens under it on a tap. |
| `settings/general.tsx` | Theme (dark/light/system), week start, default graph period, language, and the **daily log reminder**: a switch that asks for notification permission when it is turned on, and a time stepper in quarter hours that appears while it is on. |
| `settings/backup.tsx` | Export and import a backup, when the last one was made, the **Spreadsheet** section (each area as a CSV file), and **Delete all data** — confirmed with what goes and when the last export was, offered an export first, and refused while a cardio session records. |
| `settings/home.tsx` | **Hours categories** (the name is left over from when hours lived on Home): add, rename, recolour, set goals, archive and restore. Goals must fit in 24 hours; archiving keeps every past chart intact. |
| `settings/nutrition.tsx` | Nutrition **fields** (Kcal, Protein…): add, edit, set goals, archive. |
| `settings/foods-meals.tsx` | The food library and saved recipes: add, edit, pin, delete with undo. |
| `settings/graphs.tsx` | Which categories and fields each chart draws, whether their goal lines show, and their names and colours. |
| `settings/gym.tsx` | Templates, the default rest time, and the exercise library by group — everything opens as a window over this page. The page decides which window shows, because only one can be open at a time; the rest row and a group's window are their own components. |
| `settings/cardio.tsx` | The list of activities, and the GPS recording facts (the accuracy filter, route storage). |

---

## 10 · `src/components/`

**Label: App.** Every piece of UI that appears on more than one screen, or that
is big enough to deserve its own file. A component takes **props** (values
and callbacks from the screen) and draws something. Most of them do not touch
the database — the screen, or a hook, hands them the data.

**`index.ts`** — the "barrel". It re-exports the most used components so a
screen can write `import { Card, Row, Screen } from '@/components'` instead of
one import line per file. Some newer components are imported from their own
path instead (`@/components/cardio/activity-card`); both work.

Two words that appear in many names below:

- **Sheet / Window** — something that slides or fades over the current screen
  (a form, a detail view). `WindowFrame` is the standard shell for these.
- **Host** — a component that takes only an id and looks up everything else
  itself (the exercise, its media, its history…), so a screen can open a
  complex window with one line instead of importing six hooks.

### `ui/` — small general-purpose controls

The smallest pieces: buttons, fields, switches, chips. None of them know what
app they are in.

| File | What it is and why it exists |
|---|---|
| `button.tsx` | `Button` (primary, secondary or danger style, can be disabled) and `AddButton`, the dashed "Add …" row at the end of lists. |
| `pressable-scale.tsx` | A pressable area that shrinks slightly under your finger on a spring. Runs on the UI thread (Reanimated), so the tap feels answered even while JavaScript is busy. |
| `text-field.tsx` | The app's base text input. Selects all text on focus so a number can be typed over, and strips minus signs — no amount in this app can be negative. Every number field is built on it. |
| `field.tsx` | A labelled text input whose border and label turn accent-coloured while you type in it. |
| `search-field.tsx` | The search bar: a glowing ring on focus, and a clear button that only appears once there is text. |
| `unit-input.tsx` | A number box with its unit inside (`8 h`, `120 g`), sized to the unit. Used for goals in Settings. |
| `unit-picker.tsx` | A small window that asks "which unit?" (kcal, g, mg, L) — one tap is one decision. Replaced a chip that cycled through units and saved each one on the way. |
| `stepper.tsx` | − value + control for numbers that are nudged rather than typed (rest time, planned duration). Can show a formatted value like `1m30s`. |
| `step-button.tsx` | The round ‹ › that steps back or forward through history — on Graphs, both week strips and gym history. One component, so the four places that use it cannot drift apart in size or in how they show "no further". |
| `toggle.tsx` | An on/off switch. Subscribes to the theme itself, because before it did it kept the old colours after a theme change. |
| `segmented.tsx` | A row of options with a sliding highlight (Week / Month / Year): a solid accent pill with the chosen label in bold. The pill is placed from the measured segment sizes, not arithmetic. |
| `chip.tsx` | `Chip`, a small selectable pill, and `ChipRow`, a wrapping row of them. |
| `filter-select.tsx` | One choice from a short list, as an underlined line of text that opens: tapped, the options slide down under it as chips and fade in; choosing one closes it with the choice as its text. The exercise picker's muscle-group filter. It animates its own height from zero rather than using `AutoHeight`, whose first measurement could be lost inside a window that was still opening and leave the control invisible. |
| `badge.tsx` | The gold "record" badge. Gold always means *achieved*; purple (accent) means *active*. |
| `delta-chip.tsx` | "↑ 2.5 kg" — the one shape used for every comparison with a previous period. The arrow carries the meaning, not only the colour. |
| `progress-bar.tsx` | A single filling bar that eases into place. |
| `animated-digits.tsx` | Numbers whose digits roll when they change (timers). Every digit is fixed-width so the number does not wobble. |
| `matrix-clock.tsx` | A clock drawn as a dot-matrix panel. Each character is memoised so a ticking clock only redraws the digits that changed. |
| `empty-state.tsx` | What a list shows when it has nothing in it — an icon, a title, and one line saying what to do. |
| `undo-bar.tsx` | The "Deleted · Undo" bar that floats above the tab bar for five seconds after a delete. Deleting immediately with an undo replaces "are you sure?" dialogs. `useUndo` holds the one pending undo and hands back the bar, which a screen draws on the page and on each of its windows. |
| `centre-notice.tsx` | A small notice in the middle of the screen, used to say "that already exists" (e.g. a duplicate meal). Gold, because it is not an error. |
| `card-actions.tsx` | Pin, edit and delete icons in one row beside a card's content. |
| `pin-button.tsx` | `PinButton`, a pin icon that tilts when pinned (readable without colour). |
| `control-legend.tsx` | A card explaining what a row of unlabelled icons does (archive vs delete). Used at the bottom of Settings pages. |
| `color-honeycomb.tsx` | The colour picker: a honeycomb of swatches plus a hex field for an exact colour. |
| `name-dialog.tsx` | A small "name this thing" window with one or two text fields, used by several "Add …" buttons. |
| `add-category-dialog.tsx` | The "New hours category" window: name, colour, and an optional daily goal that must fit in the hours still free in the day. |
| `add-field-dialog.tsx` | The "New nutrition field" window: name, unit (from a fixed list — a typo like "gr" would split a chart), colour, optional goal. Also exports `NUTRITION_UNITS`. |
| `edit-series-dialog.tsx` | Rename and recolour a series from Settings → Graphs. Only the two things a chart cares about. |
| `swipe-deck.tsx` | A horizontal swipeable deck of pages that follows your finger and decides on release whether you turned the page. Does not steal vertical scrolling. |

### `layout/` — page structure and shared frames

| File | What it is and why it exists |
|---|---|
| `screen.tsx` | **Every screen's outer shell**: safe-area padding (notch, status bar), background, keyboard handling, scrolling, and space for the floating tab bar. A touch anywhere closes an open chart tooltip. |
| `screen-header.tsx` | The page header, in exactly **three types**, so the top of every screen follows one rule: `root` (a tab's first screen — no back button, the only place the streak flame appears), `page` (a pushed screen — back arrow) and `modal` (a creation flow — close icon). |
| `card.tsx` | `Card`, the rounded surface most content sits on (it can dim while another card is edited), and `CardLabel`, the small heading inside it. |
| `panel-card.tsx` | A `Card` with an edit mode: a pencil to open editing, a tick to finish, and an undo that reverts everything done since editing opened. Used by the Today panels. |
| `row.tsx` | The standard list row inside a card: label, optional sub-line, value, icon, chevron. Draws its own divider line. A row without `onPress` is deliberately not pressable. |
| `section-divider.tsx` | `SectionDivider`, the rule with a label that separates sections ("── HOURS 9.0 h ──"), and `PanelDivider`. |
| `stat-tile.tsx` | `StatTile` (a big figure with a label under it) and `StatRow` (a row of them). |
| `detail-hero.tsx` | The large name-and-details header at the top of a detail page (an exercise, a template). |
| `logo.tsx` | The GreyFox mark — the silver fox from the logo, as a picture (`assets/images/logo.png`) — optionally with the name. It does not recolour with the theme: the artwork carries its own outline and light. |
| `window-frame.tsx` | **The standard window**: title, subtitle, close X, scrolling body, pinned footer for Save/Cancel, and four sizes (`fit`, `tall`, `large`, `full`). Rises above the keyboard. A tap on the backdrop does *not* close it, so a stray tap never throws away typing. |
| `sheet-frame.tsx` | The other shell: a full-screen page with a back caret, for places you *go* rather than things you do. Can also render without its own modal, so one surface can be a window in Settings and a whole page elsewhere, and can hand its scrolling to a list inside it. |
| `browse-sheet.tsx` | "See all": the whole list of something (foods, meals, exercises) with a search bar over it. Search matches words in any order, ignoring case and accents, best matches first. `virtualized` draws only the rows on screen, for the 200 foods and 643 exercises. `filter` puts a control centred under the search row (the caller narrows the items), and `resetKey` scrolls the list back to the top when it changes. |
| `period-nav.tsx` | The Day/Week/Month/Year switch together with ‹ › arrows to step through history and a "back to now" button. |
| `liquid-tab-bar.tsx` | The bottom tab bar: a disc that slides with your swipe and a curved cut in the bar's edge that follows it (the "liquid" effect). |
| `stack-options.ts` | The shared settings for every stack (no built-in header — the app draws its own — a slide-from-right animation, the page background) and the navigation theme. Without the theme, React Navigation painted a white flash between screens. |
| `keyboard-lift.ts` | Helpers that measure the keyboard and work out how far a window must rise to stay clear of it. Needed because Android shrinks a modal when the keyboard opens. |
| `auto-height.tsx` | A box that animates smoothly to the height of whatever is inside it, so content below slides instead of jumping. |
| `card-motion.ts` | Shared animation settings: how a card moves when pinned or deleted, how a window resizes, how a panel fades in. |
| `use-sheet.ts` | The `useSheet` hook: the state behind one window (what it shows, whether it is open, how many times it was opened). Written once instead of thirteen times. |

### `charts/` — drawing numbers

| File | What it is and why it exists |
|---|---|
| `trend-chart.tsx` | **The Graphs line chart**, drawn by hand with SVG: several coloured lines, dashed goal lines, dots, a gutter of numbers, and a reading card when you touch a point. Replaced a chart library that dropped lines and points. |
| `chart-parts.tsx` | The pieces the Graphs chart and the cardio activity chart share: their measurements, the y-axis with its rules and numbers, and the reading card. Shared so the two always look like one family. |
| `chart-focus.ts` | A tiny app-wide store so only **one** chart tooltip is open at a time, and a touch elsewhere closes it. |
| `stacked-bar.tsx` | The **24-hour split bar**: one bar divided into coloured parts, one per category, out of the whole day. |
| `progress-bars.tsx` | The per-goal tick bars on the Today panels ("Dev 2 / 4 h" with a row of ticks). |
| `category-bar.tsx` | One row of the "Totals" card on Graphs: a category's total for the period against its goal. |
| `set-bar-chart.tsx` | On an exercise page: one bar per set, grouped by day, with the reps above each bar. The days and their dates scroll together under a fixed y axis, and the bars and the rules share one scale. Tapping a bar shows `7 × 60 kg` over it without moving its neighbours; tapping a date opens that day. |
| `sparkline.tsx` | A tiny bar chart showing the recent trend of an exercise's top sets, on the Gym tab's pinned exercises. |

### `graphs/` — the Graphs tab's sections

| File | What it is and why it exists |
|---|---|
| `graph-parts.tsx` | What the five sections share: the maximum number of lines per chart (8), axis labels, chart headings, the settings button, legend swatches, and the bar-chart styles. |
| `hours-section.tsx` | Hours per day/week/month/year: the trend chart per category with dashed goals, and the totals card. |
| `nutrition-section.tsx` | Nutrition, one chart **per unit** (kcal and grams on one axis would flatten the grams), plus totals. |
| `gym-section.tsx` | Minutes at the gym and exercises done, as bar charts, plus time, sessions and volume. Tap a bar to open that day. |
| `cardio-section.tsx` | Distance per day or month as a bar chart, plus total km, active days and average pace. |
| `body-section.tsx` | Body weight: a line of the weight in force at each bar's end (days to come draw nothing), on a scale that starts just under the lightest reading so a kilo's change is visible, plus the latest weight, the change over the period and the number of weigh-ins. |

### `today/` — pieces of the Today screen

| File | What it is and why it exists |
|---|---|
| `day-strip.tsx` | The date header with arrows and seven day circles, with a way back to today. Also used on Day details. |
| `week-strip-parts.tsx` | The pieces of a week strip — one day circle (with its three animations: selected, logged, today) and the strip's frame styles. The arrows are `StepButton`. |
| `hero-streak.tsx` | The big streak number at the top of Today, which counts up when the screen opens. |
| `todo-card.tsx` | The plan: a simple to-do list or a four-box urgent/important matrix, with add, tick, reorder (drag) and delete. |
| `task-reader.tsx` | Opens one task at full length — a list row only has room for one line. |
| `grid-cell.tsx` | `Grid`, `GridCell` and `AddCell`: the grid of cells on the Hours and Nutrition panels. Each cell is a real text input you type the day's value into, with its goal beside it — in a strip that clips at the box and scrolls sideways, so a long goal never spills out. A refused value turns the box red until the field lets go of it. |
| `grid-target-editor.tsx` | What a cell becomes in edit mode: the box where you type its goal (and, for nutrition, a unit chip). Greyed and locked on past days, because a past day keeps the goal it had. |
| `grid-styles.ts` | The stylesheet the grid, its cells and the goal editor share, so a cell keeps its exact shape when edit mode opens. |
| `use-hours-panel.ts` | The hook that runs the Hours panel: the day's values, goals, the 24-hour budget check for goals *and* for logged hours (a value that would take the day past 24 is refused and explained under the day bar), edit mode and undo. Lifted out of `today/index.tsx`, which was too large. |
| `use-nutrition-panel.ts` | The same for the Nutrition panel. |
| `body-weight-card.tsx` | Your weight for the day (and height), with the trend since the last weigh-in. Weight is on Today because bodyweight exercises need it to count volume. |
| `category-picker.tsx` | "Which muscle group?" — asked before a new exercise is created, with a way to add a new group. |
| `celebration.tsx` | The personal-record moment: a burst and a gold pulse when you beat your best weight. Closes itself. |
| `pinned-groups.tsx` | A list split into a pinned half and the rest, each under a labelled rule, both always shown (an empty half says how to fill it). One flat keyed list, so a pinned card visibly travels between the halves instead of being remounted. The cards already there when the page opens do not each fade in — 142 fades at once made React Native abort the app (see the comment in the file). |

### `food/` — nutrition windows

| File | What it is and why it exists |
|---|---|
| `meals-sheet.tsx` | **The window where nutrition is logged**: the day's meals and foods, their totals, and the ways to add more. |
| `meal-entry-sheet.tsx` | Log (or correct) one meal: name, totals, start from a saved recipe, pick foods and weights. |
| `food-entry-sheet.tsx` | Log a single food with a weight ("Banana 120 g"), keeping its link to the library. Opens straight into the food picker; the chosen food shows as a card, tapped to change it. |
| `portion-editor.tsx` | The chosen foods of a meal, each with its weight — shared by logging a meal and writing a recipe, which are the same act. A "Choose foods" button opens the picker; choosing again keeps the weights already typed. |
| `food-picker.tsx` | **Choosing a food**: every food in the library in a window, searchable, pinned and recently eaten first, one card each with its first values per 100 g and a pin. Picks one food, or ticks several for a meal. The order is fixed while it is open, so pinning a food changes its pin, not its place. |
| `food-card.tsx` | A food's card: `FoodSummary` (photo, name, values per 100 g), `FoodCard` for the Settings library (with pin, edit and delete) and `FoodPickCard` for the picker. |
| `value-table.tsx` | The grid of values (kcal, protein…) used for a day, a meal and a portion, plus `useVisibleValues`. One component because they are one kind of number. |
| `food-detail-sheet.tsx` | Everything one food contains per 100 g. A value it has no figure for is left out, not shown as zero. |
| `food-form-sheet.tsx` | Add or edit a food: name, photo, values per 100 g, note. A missing nutrition field can be created from inside it. |
| `meal-detail-sheet.tsx` | A saved recipe opened up: its totals (always computed, never stored) and its foods. |
| `meal-form-sheet.tsx` | Add or edit a saved recipe: a name and foods with weights, with live totals. |
| `nutrition-fields-card.tsx` | The list of nutrition fields in Settings, with edit, goal and archive controls. |

### `gym/` — the exercise library and workouts

| File | What it is and why it exists |
|---|---|
| `exercise-card.tsx` | One exercise in a list: photo, name, what you did last time, your best set (only when it beats last time), and pin/edit/delete. Also exports `ExerciseCardHead` — the photo, name and equipment both exercise cards lead with. |
| `library-exercise-card.tsx` | One exercise in a muscle group's library: the same head as `exercise-card.tsx`, then the heaviest load and the best set as pills, and a "Details" link that becomes pin/edit/archive in edit mode. |
| `exercise-detail-page.tsx` | One exercise as a whole page (used by both the Gym tab and Today routes). |
| `exercise-detail-sheet.tsx` | The exercise's content, in this order: records, every set, the "Muscles worked" map, photos and videos, links, the "How to do it" points (a numbered step shows its number instead of a dot), history by day. Records are always calculated from the sets, never stored. |
| `exercise-links.tsx` | An exercise's links, each opening in the browser or the app it belongs to, with an alert when one cannot be opened. Shared by the exercise page and the set logger. |
| `exercise-detail-host.tsx` | Opens the detail window from just an exercise id — it gathers the eleven values the sheet needs — and owns the past-session window its history rows open, so every screen that shows the window gets working history rows. |
| `exercise-form-sheet.tsx` | Add or edit an exercise in a window. |
| `exercise-form-fields.tsx` | The form's fields (name, group, measurement kind, equipment, cues, links, media), separated so both the form window and edit-in-place can use them. |
| `exercise-form-host.tsx` | Opens the form from an id, and waits until the exercise has loaded before mounting it (otherwise Edit opened blank). |
| `use-exercise-form.ts` | The form's state without the form: every field's draft value and whether it can be saved. |
| `exercise-form-values.ts` | The TypeScript shape of what the form produces. |
| `exercise-picker.tsx` | Pick several exercises from the library at once (to add to a template), under a heading per muscle group. A section list, so only what is on screen is drawn. |
| `muscle-map.tsx` | "Muscles worked": a front and a back figure with the main muscles in the accent and the helpers lighter, and their names below. Drawn with `react-native-body-highlighter` (SVG), every part coloured from the theme; `lib/muscles.ts` decides where each muscle goes. |
| `muscle-group-grid.tsx` | Every muscle group, two per row, with up/down buttons to reorder and an "Add group" cell. |
| `group-exercises-window.tsx` | One muscle group's exercises in a searchable window, with "add an exercise" beside the search and a delete button that asks first. Opened from a tile in Gym settings. |
| `rest-timer-setting.tsx` | The default rest between sets, as one row with a stepper (in fives, up to an hour). |
| `delete-group-notice.tsx` | The one question asked before a muscle group is removed. |
| `media-manager.tsx` | An exercise's photos and clips, with empty slots that are themselves the way to add one. Opens the phone's photo library. A starting-library picture shows and can be removed like any other. Without `onAdd` and `onRemove` it only shows them — how the set logger uses it. |
| `media-viewer.tsx` | One photo or clip shown large enough to actually see. |
| `set-card.tsx` | In the set logger: one set as a card — reps and load boxes, drop sets, repeat last numbers, remove. |
| `mark-panel.tsx` | The two record panels at the top of the set logger ("what to beat"). |
| `session-detail-sheet.tsx` | One day of one exercise, set by set, with a bar behind each set showing its size. |
| `session-entry-sheet.tsx` | **Correcting a finished session**: one exercise's sets in the same set cards as the live logger, its note, and "Remove from this session". Saves through `toWorkoutSets`, so a drop set stays a drop set. |
| `finished-session-card.tsx` | A workout that is already done, shown on its day. |
| `rest-timer-ring.tsx` | The rest timer with a ring that drains; start, pause and stop. Starts only when you ask — rest begins when the bar is racked, not when a number is typed. |
| `rest-timer-chip.tsx` | A small floating countdown that follows you across screens while rest runs. |
| `template-card.tsx` | One workout template: its exercises, planned time, rest. |
| `template-detail-sheet.tsx` | Read a template before running it; edit mode adds or removes exercises. |
| `template-form-sheet.tsx` | Add or edit a template: name, exercises, planned duration, rest (which inherits the default unless overridden). |
| `template-browse-host.tsx` | Browse templates from the Gym tab without leaving it. |
| `use-template-deletes.ts` | Deleting a template, or taking an exercise out of one, with five seconds to undo it. Gym settings, the Gym tab's template window and the workout builder all delete through it, so none of them can do it without the Undo. |
| `workout-start-screen.tsx` | Today's workout before any exercise is added: start empty, from a template, or pick exercises. |
| `workout-builder-host.tsx` | Every way of putting exercises into today's workout (picker, templates, new exercise), in one place. |
| `to-points.ts` | Splits an exercise's cue text into the separate points it was written as, keeping a line's own step number (`1. …`) as its marker. |

### `cardio/` — recording and reviewing cardio

| File | What it is and why it exists |
|---|---|
| `start-window.tsx` | Start a session: pick the activity, then optionally a target, then Start. |
| `target-step.tsx` | The target part of that window: none, distance, duration or calories. |
| `kind-picker.tsx` | Choose an activity's kind (walking, running, trail, cycling), which decides its calorie model. |
| `kind-icon.tsx` | The icon for each kind, plus their labels and one-line hints. |
| `live-window.tsx` | **The recording window**: the clock, the live map, distance/speed/calories, pause/resume/finish, and a banner for each run alert. Closing it does not stop the run. |
| `in-progress-card.tsx` | The card on Today's cardio page for a session that is still running. |
| `summary-window.tsx` | What Finish opens: the day, the target against what was done, and the four figures. |
| `details-window.tsx` | One finished session: figures, route map, and three charts — with Edit and Delete in its header. Keyed on the session's `updatedAt` by `cardio-windows.tsx`, so it comes back fresh after a correction. |
| `session-form-window.tsx` | **A session typed in by hand, or a finished one corrected**: activity, day, start time, moving time, distance, and the calories it will store, worked out live. The typing is read by `lib/cardio-manual.ts`. |
| `session-charts.tsx` | Those three charts: speed per minute, calories building up, and km splits. |
| `chart-kit.tsx` | Shared bits for those charts: axis scaling, tooltip, styles. |
| `session-figures.tsx` | The figures for a session (distance, time, speed, calories), with the target if there was one. |
| `target-line.tsx` | Describes a target in words and shows progress toward it. |
| `session-card.tsx` | One session in a list. |
| `figure-card.tsx` | `FigureCard` and `FigureGrid` — the tiles figures sit in. |
| `route-map.tsx` | Draws a route on a map (MapLibre with OpenFreeMap — no API key needed), one line per segment so a pause is never drawn as a straight line. Inside Expo Go, which has no MapLibre, the same space says the map shows in the installed app. |
| `route-carousel.tsx` | Swipe through the routes of an activity's sessions. |
| `cardio-week-strip.tsx` | The Cardio tab's week strip: gold rings on days with a session. |
| `activity-filter.tsx` | The Cardio tab's filter: a row of chips — All, then each activity with its own icon — that scrolls edge to edge, the chosen chip filled in the accent and scrolled into view. |
| `activity-card.tsx` | One card per activity: its icon, session count, average distance. |
| `activity-window.tsx` | One activity in a large window: header figures, distance chart, records, routes, sessions. |
| `activity-chart.tsx` | That window's distance chart (week, month or year), built from the Graphs chart's parts. |
| `record-cards.tsx` | The activity's records in a 2×2 grid — longest distance, longest duration, fastest (by average speed, never a noisy GPS peak) and overall average speed. Tapping one of the first three opens the session that holds it. |
| `sessions-window.tsx` | "All sessions" for an activity or for everything. |
| `cardio-windows.tsx` | Draws whichever cardio windows are open, from the window stack — including the session form and the delete confirmation. |
| `window-stack.ts` | A hook that keeps the stack of open cardio windows (activity → session → …) and closes them when you leave the tab. |
| `cardio-type-form.tsx` | The fields of an activity (name, kind, weekly goals), used by the add and edit routes. |

---

## 11 · `src/features/`

**Label: App.** One folder per data domain. Each file is a set of **hooks** —
the only door a screen uses to reach its data.

The pattern is always the same:

- a **read hook** (`useHourEntries(date)`) subscribes to a database query with
  `useRows` and returns the rows shaped the way screens want them. When the
  table changes, every screen using the hook redraws by itself;
- a **write hook** (`useSetHourEntry()`) returns a repository function wrapped
  in `guard`, so a failed save shows an alert instead of crashing.

**Why a feature layer at all:** the screens never import SQL. If a table
changes, only the repository and its feature hooks change — not the forty
components that show the data.

| File | What it does and why |
|---|---|
| `hours/index.ts` | Hours categories (live, all, archived), the day's entries, every entry ever (for charts), the goal history — and every write: set a day's hours, add/rename/recolour/archive/restore a category, set a goal, chart visibility, and the snapshot pair used by edit-mode undo. |
| `nutrition/index.ts` | The same for nutrition fields, plus the food library, saved recipes and logged meals: `useFoods`, `useSavedMeals`, `useMeals(date)`, `useNutritionTotals(date)` (the day's totals, *computed* from its meals), `useRecentFoodIds` (foods by when they were last eaten), their actions, `useFoodImageAdoption` (run at launch: copies in food photos saved before the app kept its own copy), and `totalsForItems` (what a list of foods adds up to — foods looked up by id, so totalling every meal against a thousand foods stays cheap). |
| `nutrition/foods-provider.tsx` | Reads the food library **once** for the whole app; every `useFoods` reads that one copy. It used to be read separately in about eighteen places at launch, which with a thousand foods held Today's figures up by over a second. Mounted in `app/_layout.tsx`. |
| `settings/licences-data.ts` | The open-source licences, **generated** by `scripts/make-licences.mjs`. Never edited by hand. |
| `settings/erase.ts` | "Delete all data" end to end: clears the image loader's photo cache and the map's tile cache (a rough record of where the runs were), deletes the database and every photo and clip, and restarts the app as a fresh install. |
| `settings/csv-export.ts` | **The spreadsheet export**: builds each area's CSV with `lib/csv.ts` in the app's language (commas in English, semicolons and decimal commas in French), writes it to the cache folder and opens the share sheet; `count` says how many rows each area holds. |
| `settings/reminder.ts` | The daily reminder as the phone schedules it: its own notification channel, the permission request, one repeating notification under one identifier (so a new time replaces the old), and `syncReminder`, run at launch by `useReminderSync` so the phone's schedule always matches the settings row — after a restored backup, say. Inside Expo Go nothing is scheduled and switching it on answers `unavailable`. |
| `settings/index.ts` | `useSettings` (the one settings row — read directly on the first frame so no screen ever sees "no settings"), `useUpdateSettings`, and `useStreak` (consecutive logged days). |
| `days/index.ts` | `useLoggedDates` — the **one** definition of "a day that counts" (any hours, meal or cardio), used by both the streak and every day circle so they can never disagree — `useWeek`, a week's seven days with their state (done, today-empty, missed, future), and `dayState`, the rule behind those states, which the Cardio tab's strip uses too with "has a session" in place of "has anything". |
| `home/index.ts` | `usePeriodData(period, offset)` — reads what the Graphs tab needs from the database and hands it to `buildPeriodData` in `lib/period-data.ts`, which does the arithmetic. The Graphs screen only draws. |
| `body/index.ts` | Body weights: every weigh-in, the weight in force on a date, a resolver used by gym volume maths, the trend since the last weigh-in, and setting a day's weight. |
| `todos/index.ts` | The day's tasks: read, add, tick, remove, move up/down. |
| `pins/index.ts` | Pinned favourites (exercises, foods, recipes, templates): toggle a pin, the pinned ids, and helpers that sort pinned items first. |
| `editing/index.ts` | `useEditSession` — makes an edit mode undoable. The app saves on every keystroke (so nothing is lost to a forgotten Save); this takes a snapshot when editing opens and can put it back. Used by the Today panels' undo. |
| `native/restart.ts` | `restartApp` — starts the app's JavaScript again after a restore or a deletion, through `expo-updates` in an installed app and the developer reload in a development build. `expo-updates` is loaded only at that moment, so a build without it cannot fail to start. |
| `native/haptics.ts` | The two haptic moments: a short tick when a set is logged and a stronger buzz when a rest ends. `expo-haptics` is native, so on an APK built before it each call fails quietly instead of crashing. |
| `native/notification-gate.ts` | **The one notification handler**: shows and sounds whatever arrives while the app is open, unless the feature that scheduled it says it is no longer due. Each kind of alert registers its own check by identifier (the cardio duration target, the rest timer). |
| `native/index.ts` | **The two native modules Expo Go does not have** — MapLibre and `expo-notifications` — loaded with `require` only outside Expo Go, plus `IN_EXPO_GO`. Importing either inside Expo Go throws while the file loads, which stopped the whole app from starting; with this, Expo Go (the only way onto an iPhone without a Mac or a paid Apple account) runs everything except the route map, the notifications and background recording, and those screens say so. |
| `media/index.ts` | `pickFromLibrary` — opens the phone's photo library for a food photo or an exercise's photos and clips. The permission request and the "could not open your library" alert are written once here; the picker hands back a temporary file, which the caller then copies in (`db/media-files.ts`). |

### `gym/`

| File | What it does and why |
|---|---|
| `index.ts` | The barrel: re-exports the hooks below, so screens import from `@/features/gym`. |
| `library.ts` | Muscle groups, exercises (all, live, by group, one), exercise counts, measurement kinds and `measurementBasis` (which of the three arithmetic shapes a kind follows), media and thumbnails, and their writes (add/rename/move/delete a group, add a measurement kind, add/remove media). |
| `library-source.ts`, `library-source.android.ts` | Where a starting-library picture is read from. Metro picks the `.android.ts` file on Android: `file:///android_asset/library/<key>.webp`, inside the APK. Elsewhere the `require`d image. Split so the 1,165 `require`s never reach an Android bundle — every `require`d image is an asset of every EAS update, and an update may carry at most 1,000. |
| `media-source.ts` | What an image shows for one of an exercise's pictures: a file someone added, or a starting-library picture built into the app (`library:<key>`). Passes a library picture as its bare address so `expo-image` decodes it at the size of its box — a 512 px picture in a 40 px thumbnail, not 1 MB of pixels per card. |
| `templates.ts` | Workout templates and their actions: save one from the form, delete/restore, add/remove one exercise. |
| `session-edits.ts` | `useSessionEdits` — correcting a **finished** session: replace one exercise's sets, delete the whole session, and restore it (Undo). |
| `rest-alert.ts` | `useRestAlert`, mounted at the root: schedules a notification for the moment the rest ends, on its own "Rest timer" channel, so the phone rings with the screen locked; pause, stop and restart cancel it, a rest that runs out leaves it to ring. Asks for permission the first time a rest starts. |
| `session.ts` | The workout **in progress**. `settleWorkoutDay` saves or clears a session whose day is over (run at launch, on returning to the app and on opening the workout; see `lib/workout-day.ts`), and Finish records a session on its own day. `useWorkout`, `useWorkoutEntry(exerciseId)` and `useGymActions` — start from a template, add/remove exercises, change sets and notes, mark an exercise done, start/pause/resume the clock, cancel, finish (plus the exercise-library writes). The session lives in memory (`stores/workout.ts`) until Finish writes it to the database. |
| `entry.ts` | Helpers for one exercise in the session: turn typed drafts into real sets (`toWorkoutSets`), empty set/part factories, "is this exercise done", and a one-line summary. |
| `history.ts` | Finished workouts: every session, sessions on a day, one exercise's history, last performed, best sets, heaviest load ever, top-set trend, minutes per day, a template's past sessions, and resolvers that score a set's load (bodyweight counts). |
| `__tests__/entry.test.ts` | Tests for `entry.ts` — see [§15](#15--the-tests). |

### `cardio/`

Cardio is the only domain with a live, background process (GPS recording), so
it has more files.

| File | What it does and why |
|---|---|
| `index.ts` | Activities (live, one, by id), sessions (all, one activity's, a day's), add/update an activity, the presets for a new activity — and re-exports the pieces below. |
| `recorder.ts` | **The recording engine.** Start, pause, resume, finish, discard. Starts the location service, receives every GPS fix, filters it (`lib/gps.ts`), adds the distance, appends the route to the database as it arrives, checkpoints progress, and puts back a session the app was killed in the middle of (`recoverRecording`). Also re-syncs the location service when the app returns to the foreground. Inside Expo Go, which cannot run the service, it records with the foreground watcher and the screen on. |
| `recovery.ts` | `useCardioRecovery`, run once from the root layout: puts back a session the app was killed in the middle of, writes the unsaved route the moment the app goes to the background, and re-syncs the location service when it comes back. A failure is shown but does not keep you out of the app. |
| `location-task.ts` | Defines the **background task** that Android delivers GPS fixes to while the screen is off. It has to exist at load time, before any screen, so the root layout imports it for that side effect alone. |
| `run-alerts.ts` | Decides *when* to alert during a run — each kilometre, and "Target reached" — and schedules the duration target for the exact moment it will be reached (standing still produces no GPS fixes, so no code would run to notice). |
| `announcer.ts` | *Delivers* an alert: a notification on the "Run alerts" channel (sound + short vibration, works with the screen off) and the same words read aloud. What the alert says comes from `lib/cardio-alerts.ts`. Inside Expo Go nothing is posted, so the alerts are spoken and shown in the app only. |
| `live.ts` | Hooks for the live window: the active recording, a clock that ticks each second while running, and the live figures (distance, moving time, speed, calories). |
| `series.ts` | `useSessionSeries` — builds a finished session's charts: speed per minute, the calorie curve, and km splits. |
| `track.ts` | `useSessionTrack` — reads a session's GPS points for the map. In its own file to break an import cycle. |
| `corrections.ts` | `useSessionCorrections` — a session **typed in by hand** (priced with the same calorie model, named the way the recorder names one), a finished session **corrected** (calories recomputed only when activity, time or distance changed), and a finished session **deleted** with its route. |
| `weight.ts` | `sessionWeight` — the weight a session's calories use: the latest weigh-in on or before its day, or 70 kg. Shared by the recorder and the form, so a typed session and a recorded one on the same day are priced alike. |

---

## 12 · `src/db/`

**Label: App** (except the tests). Everything that touches the SQLite file.

### The core files

| File | What it does and why |
|---|---|
| `schema.ts` | **The shape of every table**, written in TypeScript with Drizzle: `settings`, hours, nutrition, foods and meals, gym, body weights, cardio, todos, pins, the workout draft. `drizzle-kit` reads this to generate migrations, and every query is type-checked against it. The long comments explain why each column exists. `docs/data-model.md` is the readable version. |
| `client.ts` | Opens the database file (`greyfox.db`) with the **change listener** turned on — the thing that makes live queries refresh — and creates the typed `db` object every repository uses. Before opening, it runs `finishPendingErase`, then `recoverInterruptedRestore`. |
| `index.ts` | The barrel: `db`, the seed hooks and the schema tables. |
| `entity.ts` | `newEntity()` gives every new row its four standard columns — a UUID `id`, `created_at`, `updated_at`, `deleted_at: null` — and `stamp()` gives the current time in ISO format. Written once because a row missing these can never be synced later. |
| `live.ts` | `useRows` — Drizzle's `useLiveQuery`, but a failed query **throws** instead of silently returning an empty list (which would look exactly like a day with nothing logged). |
| `write.ts` | `guard()` — wraps a write so a failure shows "That did not save" instead of crashing the app and losing the typed value. |
| `dated-write.ts` | The rule behind every "one value per day" write: `datedWrite` decides between *ignore*, *clear*, *revive* and *insert*; `targetWrite` does the same for setting a goal from a day onward (refuses a past day, removes a change that repeats the previous goal). Only the decision is shared; each repository writes its own SQL. |
| `seed.ts` | **The first-run seed**: what a fresh install starts with — hours categories Dev, Gym, Sleep; nutrition fields Kcal, Protein, Carbs, Fat; seven muscle groups; the three measurement kinds (kg, Bodyweight, Bodyweight + kg); four activities (Walking, Running, Trail running, Cycling). Runs once, in one transaction, guarded by `settings.seeded_at`, then hands over to the starting library. No templates and no goals, because those are yours. |
| `library.ts` | **The starting library**: puts the 200 foods and 643 exercises onto a phone once per version — a fresh install straight after the seed, a phone that had the app on its next launch — guarded by `settings.library_version` (now 3). Adds only names the phone does not already have, creates Fiber and Sugar and the new muscle groups, and writes each exercise's steps, muscles and pictures. On a phone with an earlier version it takes back that library's rows nobody used, and fills in the old exercises that stay — muscles always, a description or pictures only where there were none. One transaction. |
| `library-data.ts` | The library itself, **generated** by `scripts/make-library.mjs` from the sources in `db/`. Never edited by hand. |
| `library-images.ts` | Every picture the library uses, as one `require` per file so Metro bundles it — used on iOS only; Android never imports it (see `features/gym/library-source.android.ts`). **Generated** alongside `library-data.ts`. Never edited by hand. |
| `library-image-keys.json` | The same pictures as a plain list of keys — what `plugins/with-library-images.js` copies into the APK and what the Android app looks pictures up in. **Generated**. A test checks it names exactly the pictures the exercises use. |
| `library-types.ts` | The shapes of the library's foods and exercises, and which nutrition field each value column belongs to. |
| `library-v1-names.ts` | The names of the 1,000 foods and 50 exercises version 1 put on phones, **frozen**: later versions need them to recognise what to take back. Each old exercise is paired with the name the library ships it as now (`Deadlift` → `Barbell Deadlift`), so one that stays is not given a twin. Never edited. |
| `migrations.d.ts` | Tells TypeScript what `drizzle/migrations.js` and `.sql` imports look like, so the migration import is type-checked too. |

### Backup and restore

| File | What it does and why |
|---|---|
| `backup.ts` | **Export**: makes a consistent copy of the database (`VACUUM INTO`), packs every photo and clip into it, stamps the backup date, and opens the share sheet. **Import**: picks a file, checks it really is a GreyFox database and counts what is in it, then replaces the live database — media first, nothing live deleted until everything worked — and the app restarts itself on it. **Erase** (`eraseAllData`): marks the deletion, closes the connection, deletes everything. |
| `backup-media.ts` | Carries food photos and exercise photos and clips **inside** the backup file, in a `backup_media` table, a megabyte at a time (a clip can be 100 MB). On restore, writes them back to staging folders and only then swaps them in. File names from a backup are checked before they become paths. |
| `media-files.ts` | The folders the app keeps its own copies of photos in (`exercise-media/`, `food-images/`) and the file work they share: copy a picked file in under a new name and drop the picker's cache copy, rebuild a file's full path from its name, delete a copy. Nothing here touches the gallery — after the copy, deleting a photo in either place leaves the other alone. |
| `database-file.ts` | The database file's name and location, and swapping it safely: the live file is **set aside** rather than deleted, so a failure can put it back. `recoverInterruptedRestore` runs at every launch and finishes or undoes a restore the app was killed in the middle of. `markForErase` / `finishPendingErase` do the same for "Delete all data": the marker is written first and removed last, so a phone that dies halfway finishes the deletion at its next launch instead of waking up half-deleted. |

### `repositories/` — the SQL

A **repository** is the only place a domain's SQL lives: read *queries*
(returned unexecuted, so live queries can re-run them) and *write functions*.
Feature hooks call these; screens never do.

| File | What it holds |
|---|---|
| `hours.ts` | Categories (live/all/archived), entries, goal history; set a day's hours, add/update/archive/restore categories, set goals, chart visibility, edit-mode snapshots. |
| `nutrition.ts` | Fields and their goals, the food library (per-100 g values), saved recipes, logged meals and their items; the "assemble" functions that stitch parents and children back together. |
| `gym/index.ts` | Re-exports the four files below, so `@/db/repositories/gym` stays one import. |
| `gym/library.ts` | Muscle groups (add, rename, reorder, delete — its exercises are archived), measurement kinds, exercises (add, update, archive — also removed from every template — restore). |
| `gym/media.ts` | Exercise photos/clips: copies a picked file into the app's own storage and stores **only its file name** (trap 5 in `docs/principles.md`), removes the file when detached, and rebuilds the full path at render time. |
| `food-images.ts` | A food's photo, the same way: copied into `food-images/` under a new name each time, so a replaced photo never shows the old one from the image cache. Also `adoptLegacyFoodImages`, run at launch, which copies in photos saved before this — when food photos stored the picker's temporary path — and clears the ones whose file is already gone. |
| `gym/templates.ts` | Workout templates and the exercises in them. `saveTemplate` is the only way a template is written — its fields and its exercise list together, in one transaction — used by the Gym tab, the workout builder, Gym settings and "save as template". |
| `gym/sessions.ts` | Finished workouts, their exercises and sets; `finishWorkout` turns the in-memory session into rows; `replaceSessionEntry` corrects one exercise of a finished session, and `deleteSession` / `restoreSession` delete and bring back a whole session under one stamp. |
| `cardio.ts` | Activities, sessions, GPS track points; start a recording (the row is written at Start), append points as they arrive, checkpoint progress, finish, discard, find an unfinished recording. |
| `body.ts` | Body weights: read all, set a day's weight. |
| `todos.ts` | Tasks per day: add, tick, remove, move. |
| `pins.ts` | Pins: read, group by kind, toggle. |
| `settings.ts` | The single settings row: read (typed), update. |
| `workout-draft.ts` | Parks the workout in progress as text in one row, so killing the app mid-workout loses nothing. |

### `__tests__/`

Migration and SQL tests — see [§15](#15--the-tests).

---

## 13 · `src/lib/`

**Label: App.** Pure functions: values in, value out. No React, no database, no
phone. This is where every calculation lives whose mistakes would be
**silent** — a week that starts a day late, a GPS jump counted as distance, a
goal applied to the wrong day. Because it is pure, every file has a test file
in `lib/__tests__/` that runs in Node in seconds.

`index.ts` re-exports all of them, so any file can write
`import { formatKg, addDays } from '@/lib'`.

### Dates and periods

| File | What it does and why |
|---|---|
| `dates.ts` | Calendar-day arithmetic on `'YYYY-MM-DD'` strings, always in UTC so a timezone can never move a day: add days, day of week, start of week (Sunday or Monday), a week's dates, month and weekday names, labels like "Tue, Aug 19" and "Aug 12 – 18", days between two dates, "3 days ago", and `backupAge` for the "Last backup" row. Trap 1 in `docs/principles.md` is why days are never timestamps. |
| `periods.ts` | What a Day / Week / Month / Year view spans: the dates in a period, stepping back through history, days in a month, and the heading ("August 2026"). |
| `period-data.ts` | `buildPeriodData` — everything the Graphs tab draws for one period: the bars, hours and nutrition per bar, goals per bar, the Gym and Cardio totals, and the period before it for the delta chips. Hours' bars in the day view are its categories; every other section gets one bar for the day, and their totals are counted over the period's dates rather than added up from bars. Adding up bars once showed a 45-minute session as 2 h 15 m in the day view, one count per category. |
| `streak.ts` | The streak (consecutive logged days, still alive until the end of today), plus `todayKey()` (today as a local calendar date) and the helpers that turn a `Date` into a day string. |

### Formatting and parsing

| File | What it does and why |
|---|---|
| `format.ts` | How numbers read on screen: chart axis figures (`1.2k`), kg, km, clocks (`1:02:15`), rest (`1m30s`), minutes (`2h 25m`), speed, kcal, pace, durations. And the input rules: `parseNumber` (a trailing `5.` is still being typed, not 5), `parseSubmittedNumber` (on Save, `5.` means 5), `unsignedText` (no minus signs). Storage is always canonical — kilograms, metres, seconds (trap 2) — and this file only decides how a stored value is *shown*. |
| `delta.ts` | The difference between this period and the last — up, down or flat — and whether that direction is good for this measure (more protein is good, more weight may not be). Feeds `DeltaChip`. |

### Goals (targets)

| File | What it does and why |
|---|---|
| `target-history.ts` | Goals as a **history of changes**: the goal in force on any day, the goal before a day, whether a change is redundant, that past days cannot be changed, and a period's goal as the sum of each day's goal (a week with a goal changed on Wednesday counts the old value for Monday and Tuesday). |
| `day-hours.ts` | The 24-hour rule for **logged** hours: the day's total with one value swapped in, and whether that value fits. Clearing or lowering a value always fits, so a day already over 24 can still be corrected. |
| `targets.ts` | The **24-hour rule**: all hours goals together must fit in one day. Totals, free hours, whether a goal fits, and the largest goal allowed for an existing or new category — on every day the new goal would cover. |

### Gym

| File | What it does and why |
|---|---|
| `sets.ts` | Turns database rows back into sets (one set can have several *parts* — drop sets), counts sets, and works out the y-axis numbers for the set chart. |
| `volume.ts` | Training volume: reps × load, where the **load** of a pull-up is your body weight on that day and a weighted dip is your body weight plus the belt (hence the weight log). Also the weight in force on a date, a set's load, and the heaviest set. |
| `search.ts` | Searching a list by name: every word typed must appear, in any order, ignoring case and accents ("cheddar cheese" finds "Cheese, cheddar"), and the best matches come first — names that start with what you typed, then words that do. |
| `food-picking.ts` | The order the food picker opens in: foods by the day they were last eaten (not the day logged), and pinned → recent → the rest. |
| `library-import.ts` | What the starting library adds to a phone, decided by name before anything is written: foods, exercises, fields and groups the phone does not already have, each once. And `planLibraryRetirement`: which foods or exercises an earlier library put there that nobody used, logged, pinned, edited or photographed — the ones a new version takes back. |
| `muscles.ts` | The muscles an exercise can name, each with the word a lifter uses (`pectoralis_major` is "Chest") and the region of the body map it is drawn on, plus how the map colours a region (main beats helper) and how a list of muscles is stored. |
| `workout-day.ts` | What happens to the workout in progress when its day ends: kept (today's, or touched in the last three hours), saved on its own day (sets logged), or cleared (nothing logged); which day an older, undated draft belongs to; and minutes trained up to a given moment. |
| `exercise-filter.ts` | The exercise picker's muscle-group filter: which groups are worth offering (only those with exercises left to pick, in the user's order), what a choice that ran dry falls back to (all), and the narrowing itself. |
| `library-media.ts` | The one place that tells a starting-library picture (`library:<key>`) from a file someone added — so a library picture is never copied, deleted as a file, or packed into a backup. |
| `reminder.ts` | The reminder's time as numbers: the 20:00 default, the quarter-hour step, and minutes after midnight turned into the hour and minute the notification is scheduled at (wrapping round the clock rather than producing an hour of 24). |
| `records.ts` | Which of two sets is the better one, and the best of a list: most reps for a bodyweight exercise, heaviest load (body weight included) for everything else, then reps. Also whether a load beats every earlier set. A personal record is always calculated, never stored, so correcting an old set can never leave a stale "best". |
| `draft-sets.ts` | The rules for editing sets before they are saved: add a set or a drop, remove one, change a value, repeat the last set. Removing a set's only part removes the set. |
| `templates.ts` | Whether a finished session counts as having done its template (at least four fifths of the template's exercises performed) — this is what "times done" counts — `templateExerciseChanges`, what saving the template form adds to and takes out of its exercises, and `templateSearchText`, what a template is found by in a search (its name, description and exercises). |
| `session-edit.ts` | A finished session's sets turned back into the drafts the set editor types into, a drop set kept as one set, decimals in the language's separator. |
| `rest-clock.ts` | The rest timer's arithmetic: a running timer is the moment it ends, and what is left is that moment minus the clock — so a phone locked for a minute comes back with the right time. Pause, resume, and whether it ended "just now" (buzz) or long ago (the notification already rang). |
| `body.ts` | What the body-weight card should say: the weight in force on a day, the reading before it (for the difference), how many days old it is, and whether it is empty, fresh or getting old. A weight carries forward until it is replaced — and a past day never sees a reading taken after it. |

### Nutrition

| File | What it does and why |
|---|---|
| `meals.ts` | Whether two ingredient lists are the same meal (order and duplicates ignored), and which saved recipe stops a new one being saved (same name, or same contents) — the "that already exists" notice. |

### Cardio

| File | What it does and why |
|---|---|
| `gps.ts` | Distance between two GPS fixes (the haversine formula) and the **filters** that keep GPS noise out of your distance: fixes less accurate than 30 m are dropped, steps under 5 m are jitter, steps faster than 12 m/s are impossible. |
| `cardio-series.ts` | Everything built from the route: accepting each fix into the track (no distance across a pause), a timeline of moving time vs distance, speed per minute, live speed (last 30 s), the calorie curve, km splits and the moment each kilometre was reached. |
| `cardio-clock.ts` | The recording clock: moving time that stops while paused, pause/resume, and each fix's moving time. |
| `cardio-energy.ts` | **Calories**, from a MET model per kind of activity (walking, running, trail, cycling — sources cited in the file), scaled by your weight and speed. Replaced a flat "km × 62" rule that treated a bike ride like a run. |
| `cardio-target.ts` | A session target (none, distance, duration or calories): parsing it from input, storing it in columns and reading it back, and progress toward it. |
| `cardio-alerts.ts` | What a run alert says and when one is due: each new kilometre ("2 km · 12:40 · last km 6:15") and "Target reached", tracked in a *ledger* so nothing is announced twice — even after the app is killed and the session put back. |
| `cardio-manual.ts` | A session typed by hand: reads hours, minutes, seconds, a distance with a comma or a point and a start time (`07:30`, `7h30`); refuses no time, no distance and a speed past 80 km/h; and decides when a correction recomputes calories. |
| `cardio-stats.ts` | Summaries: a week's figures, an activity's stats and records, sessions grouped by day, and totals per day or month for the activity chart. |

### Other

| File | What it does and why |
|---|---|
| `csv.ts` | **The spreadsheet export**: the CSV text (byte-order mark, CRLF, quoting, a leading apostrophe on anything that would run as a formula) and each area's rows — hours and nutrition per day, workouts per set part, cardio per session, weigh-ins. |
| `split-bar.ts` | Splits the 24-hour bar into its coloured parts, clamping so the parts never spill past the bar. |
| `media-files.ts` | The pure half of stored media: the extension a copy keeps (strict, so its name always passes the restore's check), telling a stored photo from one just picked, and spotting a value saved as a full path before photos were copied in. |
| `document.ts` | Reads a plain Markdown document — a title, `##` sections, paragraphs and `-` points — into the parts the privacy screen draws. Anything else is kept as text rather than dropped. |
| `erase.ts` | What "Delete all data" has to know: the marker's name, every file name one SQLite database can leave on disk (the `-journal` while a write is in progress, and `-wal` / `-shm` should write-ahead logging ever be turned on), and the export file name, built and recognised in one place. |
| `backup-files.ts` | The backup rules that are pure: how a file is cut into 1 MB chunks, whether a file name from a backup is safe to write, what a launch should do about an interrupted restore, and turning a plain path into a `file://` URI. |

---

## 14 · `src/stores/`, `src/theme/`, `src/types/`

### `stores/` — memory-only state

**Label: App.** A **store** (built with Zustand) holds state in memory that
several screens share and that must survive leaving a screen — but that does
not belong in the database. It is not a second copy of database data: that
would be two sources of truth for one number.

| File | What it holds and why |
|---|---|
| `workout.ts` | The **workout in progress**. It holds half-typed text (`'8'`, `'77.'`), which is not yet data, so it lives here until Finish turns it into rows. After every change it is parked in the `workout_draft` table, and `hydrateWorkoutDraft` puts it back at launch — so killing the app mid-workout loses nothing. Old parked shapes are upgraded, not thrown away. |
| `rest-timer.ts` | The rest countdown. In a store so it keeps running when you leave the set logger. It keeps **the time the rest ends**, not a count — Android pauses the app while the screen is locked, and a count froze — so `useRestTimerTick`, mounted once in the root layout, re-reads the clock four times a second and once more on coming back to the app. A rest that ends with the app open buzzes. |
| `cardio-recording.ts` | The cardio session **being recorded**: its id, clock, distance, GPS state, target, alert ledger, last alert. In a store so closing the live window does not stop the run. |
| `exercise-draft.ts` | A half-written new exercise. Closing the form with the X parks it here and the next "new exercise" picks it up; Cancel or Save clears it. |

### `i18n/` — the app in English and French

**Label: App.** Every word a screen shows comes from here, through `useStrings()`.

| File | What it does and why |
|---|---|
| `en/` | **The source**: every string in English, by area (`common.ts`, `settings.ts`…). Its shape is the type `Strings`, so every other language must have exactly the same keys. A sentence that depends on a number is a function. |
| `fr/` | French, typed as `Strings` — a key missing or left over fails to compile. Written with "vous". |
| `provider.tsx` | `LanguageProvider` (below the database gate, beside the theme) and `useStrings()`. "System" follows the phone through `expo-localization`; outside the provider — the screen before the database opens — `useStrings` speaks the phone's language. |
| `languages.ts` | Which language a setting comes to: `system` takes the first of the phone's languages the app speaks (Arabic then French → French), English otherwise. And `pluralCategory`: English singular is exactly 1, French is anything below 2. |
| `dates.ts` | How each language writes a day — French puts the day first and writes "1er": `mer. 28 oct.`, `mercredi 28 octobre`, `il y a 3 jours`. The English set calls `lib/dates.ts`. |
| `format.ts` | How each language writes a number with its unit, reached as `t.format`: French has a decimal comma, a thin space between thousands and a space before the unit — `82,5 kg`, `2 450 kcal`, `1 min 30 s`, `2 h 05`. The English set calls `lib/format.ts`, so English is exactly what it was. |
| `built-in.ts` | The names the app seeds itself — hour categories (Dev, Sleep), nutrition values (Protein…), muscle groups, measurement kinds, activities and their descriptions — shown in the app's language. A row still named exactly the English built-in reads "Sommeil", "Pectoraux", "Course" in French; anything the user typed or renamed reads as written. The database keeps one English name, so switching language changes nothing stored. `nameToStore` is the other half: the repositories call it so that a form showing "Sommeil", saved to change only the colour, keeps "Sleep" instead of turning it into a name the user wrote. |
| `current.ts` | `currentStrings()` for code that is not a component — notifications, spoken run alerts, the recorder, the database layer's error messages. Reads the setting at the moment it is called, so it is never stale. Kept out of `index.ts` because it imports the database. |
| `__tests__/` | The language rules, plurals, French dates and numbers, and the built-in names — including that every name the seed writes has a French one. |

### `theme/` — colours and sizes

**Label: App.** No file outside this folder may contain a raw colour — that is
what `npm run check:theme` enforces, and it is why the whole palette, and light
mode, can change here without touching anything else.

| File | What it does and why |
|---|---|
| `tokens.ts` | Every design value: the **dark and light colour ramps**, the eight-hue **data palette** (the only colours that mean identity — Dev's colour, Protein's colour), category and to-do quadrant colours, spacing, corner radii, typography, animation timings and springs, layout sizes, chart settings. `applyColorScheme` switches the live colours between dark and light. |
| `provider.tsx` | `ThemeProvider` resolves "system" to dark or light and shares the theme; `useTheme` reads it; `makeStyles` creates a stylesheet that is rebuilt when the theme changes. A plain `StyleSheet.create` runs once at import and would keep the old colours forever — that difference is the whole work light mode needed. |
| `index.ts` | Re-exports both, so everything imports from `@/theme`. |
| `__tests__/scheme.test.ts` | Tests the live palette switch, that both ramps have the same colours, and that every text colour clears 4.5:1 on every surface in both themes. |

### `types/`

| File | What it does and why |
|---|---|
| `index.ts` | **The shared shapes** of the app's data in TypeScript — `HourCategory`, `Meal`, `Exercise`, `WorkoutSet`, `CardioSession`, `Settings`, `TodoItem` and the rest — plus small types like `DateKey` (a `'YYYY-MM-DD'` string) and `GraphView`. The contract between screens and data: a screen knows what an `Exercise` looks like without knowing it came from SQLite. |
| `markdown.d.ts` | Tells TypeScript that importing a `.md` file gives its text, as the build makes it do. |
| `images.d.ts` | Tells TypeScript that importing a `.png` gives its asset id, a number that `expo-image` takes as a `source` — how `logo.tsx` loads the header mark. |

---

## 15 · The tests

**Label: Project.** Tests never ship in the app — the app only contains files
that are *imported* starting from `expo-router/entry`, and no app file imports a
test. They are run on your computer with `npm test` (Jest).

Following `docs/principles.md`, they cover the logic where a mistake would be silent,
not the look of the screens. Today: **66 test files, 975 tests.**

| Folder | What is tested |
|---|---|
| `src/lib/__tests__/` (40 files) | One test file per `lib/` module: dates, the picker's group filter, the workout's day, periods, the Graphs period data, stored media, the reminder time, streak, format, targets, goal history, day hours, sets, set drafts, records, volume, templates, meals, meal portions, food search and picking order, the starting library's import plan, library picture names, what "Delete all data" deletes, reading a Markdown document, the muscle map's placement, body, split bar, backup files, all the cardio maths (GPS filters, series, clock, energy, targets, alerts, stats), the rest clock, a session's sets back into drafts, sessions typed by hand, and the CSV export (quoting, formulas, both languages' styles, totals that match Today). |
| `src/db/__tests__/` (16 files) | **Migrations are replayed against a real SQLite database** (Node's built-in `node:sqlite`) with data shaped like a phone that has not upgraded yet — so a migration that would lose data fails here, not on your phone. `goal-history-migration`, `palette-migration`, `set-parts-migration`, `cardio-kinds-migration`, `last-backup-migration`, `daily-reminder-migration`, `readable-names-migration`, `starting-library-migration`, `exercise-muscles-migration`, `language-codes-migration`, `hour-timer-migration` each test one migration (`readable-names` also checks, after every migration, that the name triggers still exist); `hours-sql` tests the hours writes and indexes; `dated-write` tests the one-value-per-day and goal-change rules; `library-data` checks that the generated starting library holds nothing the app would choke on — including that every exercise has steps and main muscles the map can place, and that every picture it names is a file that ships, and only those are bundled — in the iOS `require` map and in the list the Android build copies in; `library-images-plugin` tests that copy plan, refusing any key shaped like a path; `file-system-sync` fails if file handles are read or written with the asynchronous calls SDK 58 introduced, which the backup code cannot wait for. |
| `src/features/gym/__tests__/` (2 files) | Turning typed set drafts into real sets, and the exercise summary line; and the workout across a change of day, through the store — dated when started, its day restored from a parked draft, yesterday's logged sets saved on yesterday, a plan with nothing logged cleared, today's left alone, and a failed save keeping the session. |
| `src/features/settings/__tests__/` (2 files) | That the privacy policy explains every permission in `app.json` and says backup is off only while it is; and that the licences list every direct dependency, each with its text, and nothing available only under a copyleft licence. |
| `src/components/gym/__tests__/to-points.test.ts` | Splitting cue text into points, and keeping a step's own number as its marker. |
| `src/i18n/__tests__/` (4 files) | Which language a setting comes to and the plural rules of each; French dates and numbers (`mer. 28 oct.`, `82,5 kg`) beside English ones that must not change; and the built-in names — that every name the seed writes has a French one, that a name the user typed is never translated, and that a form saved showing the translation keeps the English name. |
| `src/theme/__tests__/scheme.test.ts` | The palette switch, and every text colour at 4.5:1 or better on every surface, in both themes. |

**How to add one:** put a file ending in `.test.ts` inside a `__tests__`
folder (that is the pattern in `package.json`), import the function, and
describe what it must do. Run `npm test`.

---

## 16 · What you can delete

### First, an important fact

**Deleting a file does not make the app on your phone smaller unless the app
imports it.** Metro only packs code reachable from `expo-router/entry`, plus the
images `app.json` names. `docs/`, the tests and the
config tools are never inside the app. Deleting them only tidies the
repository. And everything that was ever committed stays in **git history**, so
you can always get a deleted file back.

### Delete now

| File | Why |
|---|---|
| `docs/tools-explanation.md` | Notes about the tools on this computer, not about the app. Already out of the repository (gitignored and untracked), so deleting it only tidies your disk. |
| `prompts/` | Old task briefs; the work is done. Gitignored and untracked, so deleting them only tidies your disk. |

### Delete when the app is finished (optional)

Nothing, at the moment. `docs/idea.md` used to be listed here as the original
brief; since 2026-10-14 it is the current description of the product, so it
moved to the list below.

### Delete any time — tools recreate them

| Folder | Recreated by |
|---|---|
| `node_modules/` | `npm install` |
| `android/` | `npx expo prebuild` or `npm run android` (cloud builds do not use it at all) |
| `.expo/` | `npx expo start` |

### Never delete — the app needs these

| File or folder | What breaks without it |
|---|---|
| `src/` | Everything — it is the app. (A single file can go only when nothing imports it; the typecheck tells you.) |
| `drizzle/` — **every file** | A phone that has not run a missing migration can never update its database. Old migrations are needed forever, even after new ones exist. |
| `assets/` | The build fails. To change an icon, change `docs/logo/greyfox-logo.png`, run `scripts/make-icons.mjs`, and keep the file names. |
| `app.json` | No app name, icons, permissions or native plugins — location, notifications and maps stop working. |
| `package.json`, `package-lock.json` | Nothing installs; versions drift between your machine and the cloud build. |
| `babel.config.js` | Migrations silently stop running on the phone (the `.sql` imports become empty), and the privacy policy screen is empty. |
| `metro.config.js` | The bundler cannot import the migrations at all. |
| `docs/privacy-policy.md`, `docs/privacy-policy.fr.md` | The app does not build: the privacy screen imports them. Edit it freely; do not move or delete it. |
| `tsconfig.json` | Every `@/…` import stops resolving. |
| `eas.json` | Cloud builds (the APK you install) have no profiles. |

### Keep while you still work on the project

| File | Why |
|---|---|
| `drizzle.config.ts` | Needed to generate every future migration. |
| `eslint.config.js`, `scripts/check-theme.mjs` | The lint and colour checks. |
| `scripts/make-icons.mjs`, `scripts/make-logo-cutout.mjs`, `docs/logo/` | Remake the icons, and the cut-out they come from, if the logo ever changes; `docs/logo/` holds the original artwork and the cut-out. |
| `scripts/make-library.mjs`, `db/` | Regenerate the starting library; `db/` holds its sources. |
| `scripts/make-licences.mjs` | Regenerates the licences screen when a dependency changes. |
| `scripts/make-test-data.mjs` | Builds a test backup with eight weeks of data. |
| All `__tests__/` folders | The safety net for the silent maths. |
| `README.md`, `LICENSE` | The HQP standard: a README with setup and a license. |
| `docs/principles.md`, `docs/data-model.md`, `docs/architecture.md`, `docs/theming.md`, `docs/explanation.md`, `docs/idea.md`, `docs/screens.md`, `docs/design-system.md`, `docs/db-explanation.md`, this file | How the project works and why — the part that is hardest to rebuild from the code alone. |
| `.gitignore`, `.gitattributes`, `.vscode/extensions.json` | Keep secrets and build files out of git; keep GitHub's language report honest; recommend the Expo extension. |
