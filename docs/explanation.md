# GreyFox — the whole thing explained

What the app is, how it is put together, how a value travels from a keystroke
to a chart, and what every tool in it is doing there. Up to date as of
2026-10-14.

This is the **start-here** document. The others go deeper on one thing each:

| Document | What it covers |
|---|---|
| [`idea.md`](idea.md) | What the app does: the tabs, the features, how the pieces relate. |
| [`screens.md`](screens.md) | Every screen and window by name, with its route. The shared vocabulary. |
| [`architecture.md`](architecture.md) | The layers and the reasoning behind them, in more depth than here. |
| [`project-structure.md`](project-structure.md) | Every file: what it does, and whether it can be deleted. |
| [`data-model.md`](data-model.md) | Every table and every column, and why each exists. |
| [`db-explanation.md`](db-explanation.md) | How SQLite works underneath — the file on disk, the page format, why not JSON. |
| [`principles.md`](principles.md) | The rules the code follows: the five traps, what the tests must cover. |
| [`design-system.md`](design-system.md) | What the tokens mean, the shared components, the visual rules. |
| [`theming.md`](theming.md) | The colour values for both themes, measured. |
| [`privacy-policy.md`](privacy-policy.md) | The privacy policy, which the app itself shows; `privacy-policy.fr.md` is the French translation, shown in French. |

Where this document and one of those disagree, the specific one wins — it is
closer to the code.

---

## 1 · What GreyFox is

A single-user tracker for the things worth measuring about a day: **where the
hours went, what was eaten, what was lifted, and how far you moved.** It runs
natively on Android and iOS, works with no signal, and has no account because
there is nobody to have an account with.

Everything lives in one SQLite file inside the app's private storage. No
server, no API, no login, no cloud copy — Android's automatic backup is
switched off too. The Obsidian model: the data is a file on your device and the
app is a way of looking at it.

That decision removes roughly half of a normal app — no auth, no hosting, no
network error states, no stale caches, no sync conflicts. It buys three costs
in return, and all three are designed for:

1. **The phone is the only copy.** Answered by export and import — §10.
2. **Migrations are permanent.** There is no development database to reset;
   the database is on somebody's phone, full of real days. §9.
3. **iOS costs money to distribute.** Answered by shipping Android first — §14.

### The five tabs, and the one rule that shapes everything

| Tab | Its job | Writes? |
|---|---|---|
| **Today** | The write surface. Everything that records *what happened* happens here. | Yes — all of it |
| **Gym** | The exercise library, and workout history. | The library |
| **Graphs** | Read-only trends. (Called Home until 2026-09-21; the route is still `/home`.) | Never |
| **Cardio** | The week, the activities, past sessions. | The activities |
| **Settings** | Configuration for every domain, backup, about and privacy. | Configuration |

The rule worth protecting is that **logging happens in one place**. Logging a
gym set and starting a run both live under Today, even though the exercise and
the activity they refer to live in the Gym and Cardio tabs. Gym is a catalogue
of exercises that *exist*; Today is where you say what you actually *did*.

### The domains

- **Hours** — your categories (Dev, Sleep, Gym…), one value per category per
  day, each with a colour and a goal that keeps its history.
- **Nutrition** — your values (Kcal, Protein, Carbs, Fat…), logged directly or
  through **meals** built from **foods** stored per 100 g, with **saved
  meals** as recipes.
- **Gym** — muscle groups → exercises (pictures, clips, links, the muscles
  they work, how to do them, a measurement kind) → templates → sessions → sets
  of reps × weight, which can hold drop parts.
- **Cardio** — activities, and sessions recorded by GPS with their routes,
  targets and calories.

Plus four smaller ones with tables of their own: **body weights** (one per
day, used by gym volume and cardio calories), **to-dos** (per day, optionally
in a focus matrix), **pins** (things held at the top of their list), and
**settings** (one row).

---

## 2 · The stack, and why each piece is there

| Layer | Choice | Why this one |
|---|---|---|
| Framework | **Expo** (SDK 58, React Native 0.88, React 19) | The standard way to build React Native. Cloud builds mean no Xcode; first-party modules cover SQLite, files, location, notifications and media. |
| Language | **TypeScript**, `strict` | SQLite hands back untyped rows; TypeScript is what stops that becoming a bug farm. |
| Navigation | **expo-router** | File-based routing over React Navigation — a folder is a tab, a file is a screen. The same idea as the Next.js app router. |
| Database | **expo-sqlite** | The data is genuinely relational — categories→entries, exercises→sets, meals→items. A real SQL database in one file. |
| ORM | **Drizzle** | Typed queries end to end, plus versioned migrations. Prisma's React Native support is early-access. |
| Reactivity | **Drizzle `useLiveQuery`**, behind `useRows` | A component subscribes to a query and re-renders when the table changes. No network, so no loading/refetch layer. |
| Client state | **Zustand** | Four stores: the rest timer, the workout in progress, an exercise being created, the run being recorded. |
| Charts | **react-native-gifted-charts** | Built on `react-native-svg`. Used on Graphs and in cardio's windows. |
| Body map | **react-native-body-highlighter** | The "Muscles worked" figures, drawn in SVG and coloured from the theme. |
| Maps | **MapLibre** + OpenFreeMap tiles | The run's route. No API key, no account, no request limit. |
| Location | **expo-location** + **expo-task-manager** | GPS through a foreground service, so a run records with the screen off. |
| Alerts | **expo-notifications** + **expo-speech** | Run alerts, posted and read aloud, and the daily log reminder. Local only. |
| Icons | **phosphor-react-native** | What the design uses. |
| Styling | **StyleSheet + `src/theme`** | The design is tokens, not utility classes; React Native has no cascade, so tokens live in TypeScript and `makeStyles` follows the theme. |
| Animation | **react-native-reanimated** (v4) | Runs on the UI thread, so it does not stutter when JavaScript is busy. |
| Media | **expo-image-picker** → **expo-file-system** → **expo-image** / **expo-video** | Pick, copy into permanent storage, render — `expo-image` decodes each picture at the size it is shown. |
| IDs | **expo-crypto** `randomUUID()` | The UUID primary keys. |
| Sharing | **expo-sharing** | Hands a backup file to the share sheet. |
| Updates | **expo-updates** (EAS Update) | JavaScript fixes reach an installed APK at its next launch, only if its native side matches. |
| Languages | **`src/i18n`** + **expo-localization** | English and French. Typed dictionaries — French must have every key English has, or the app does not compile — read through `useStrings()`; `expo-localization` tells the app the phone's language when the setting is "System". |
| Testing | **Jest**, `jest-expo` preset | 67 suites over the pure logic, the migrations, the languages and the config. |
| Builds | **EAS Build** | The APK (and later the IPA) in the cloud — no Mac. |

### What is not used, and deliberately so

- **No TanStack Query.** Every problem it solves is a *network* problem. It
  would also hold a second cache beside the database, and two components
  showing "hours logged today" through different caches would disagree after a
  write, silently. Settled 2026-09-16.
- **No `date-fns`.** `lib/dates.ts` and `lib/periods.ts` are hand-rolled and
  tested — the one place the project knowingly went against its own advice;
  the tests are what make that defensible.
- **No React Hook Form or Zod.** The forms are hand-rolled `useState`. Zod was
  planned for validating an imported backup, which turned out to be a *binary
  SQLite file* a JSON validator cannot read — §10.
- **No `@testing-library/react-native`.** Nothing here tests a component on
  purpose — §13.
- **No React Compiler.** It cached colours read straight off the theme, so
  switching to light mode left icons in the dark colours. Off since 2026-10-03,
  and `check:theme` fails if it comes back.

### Installed but not imported

- **Template leftovers, worth pruning:** `@expo/ui`, `expo-linear-gradient`.
- **Load-bearing without an import of ours:** `expo-glass-effect`,
  `expo-linking`, `expo-symbols`, `react-native-screens`,
  `react-native-tab-view` and `react-native-web` (`expo-router` requires
  them); `react-native-worklets` (Reanimated 4); `expo-splash-screen` and
  `expo-web-browser` (config plugins in `app.json`); `expo-system-ui` (applies
  `userInterfaceStyle`); `expo-font` and `react-dom` (Expo's own setup);
  `expo-dev-client` (development builds). Check `node_modules/expo-router`
  before calling any of these unused.

---

## 3 · The shape of the app

Layers, and the rule about who may talk to whom:

```
  src/app/            routes — thin. Compose components, call hooks.
        │
        ▼
  src/features/       one module per domain — the hooks screens actually call
        │
        ▼
  src/db/repositories/   the only files that touch Drizzle
        │
        ▼
  src/db/schema.ts → SQLite file on the device

  src/lib/            pure functions. No React, no database, no imports from the app.
  src/stores/         Zustand — state with no home in the database.
  src/theme/          design tokens, both palettes, the theme provider.
  src/types/          domain types, shared by every layer.
  src/components/     presentational components (~135 files), one barrel export.
```

**The seam is `src/features/`.** A screen gets its data from a hook in a
feature module and from nowhere else; it does not know SQLite exists. That is
what already saved the project once: the whole interface was built against an
in-memory store, and when persistence landed only the *bodies* of the hooks
changed. Not one screen moved. Two route files reach into `src/db/` on
purpose — the root layout, which runs migrations, and the Backup screen, which
exports, restores and erases the database file itself.

The thirteen feature modules: `hours`, `nutrition`, `gym`, `cardio`, `body`,
`todos`, `pins`, `days`, `home`, `settings`, `editing`, `media`, `native`.

The repositories: `hours`, `nutrition`, `food-images`, `gym/` (library, media,
sessions, templates), `cardio`, `body`, `todos`, `pins`, `settings`,
`workout-draft`.

### Reads are builders, writes are functions

```ts
// read — returns the unexecuted query, so useRows can re-run it
export function liveCategoriesQuery() {
  return db.select().from(hourCategories).where(...).orderBy(...);
}

// write — an ordinary synchronous call
export function setHourEntry(categoryId, date, hours) { ... }
```

`useLiveQuery` needs the query *itself* so it can run it again whenever the
table changes. Writes have no such constraint — the `expo-sqlite` driver is
synchronous and the file is local, so there is nothing to await.

---

## 4 · Starting up: the gate

```
  import of src/db/client.ts
    ├─ finish a "Delete all data" left unfinished    (finishPendingErase)
    ├─ finish or undo an interrupted restore         (recoverInterruptedRestore)
    └─ open greyfox.db
  src/app/_layout.tsx
    ├─ 1. apply pending migrations    useMigrations — Drizzle keeps its own record
    ├─ 2. first-run seed              guarded on settings.seeded_at
    │       └─ the starting library   once per settings.library_version
    ├─ 3. a parked workout            put back from the workout_draft row
    ├─ then: recover a recording, adopt old food photos, re-sync the reminder
    └─ 4. render the app
```

**Nothing renders until the gate is through.** A screen mounted in between
would query a table that does not exist yet, or read empty tables as "nothing
logged", which looks exactly like a working app and reports nothing wrong.
**Failures are shown, never swallowed**: the gate screen is built from bare
React Native primitives, because every richer component reads a database this
branch has just established is unusable.

### What a fresh install starts with

The **seed** writes, in one transaction: three hour categories (Dev, Gym,
Sleep), four nutrition values (Kcal, Protein, Carbs, Fat), seven muscle groups,
three measurement kinds, four activities (Walking, Running, Trail running,
Cycling), and the settings row.

Then the **starting library** (`db/library.ts`): **200 foods** eaten most in
Algeria, values per 100 g (with Fiber and Sugar added, hidden from Today), and
**643 exercises** in eleven groups — the seven plus Core, Full body, Stretching
and Cardio — each with how to do it, the muscles it works and its pictures.
The library is versioned, so a phone that had an older one is given the new
one at its next launch, taking back only the old rows nobody used.

It used to seed no exercises and no foods, on the grounds that a library is
personal. A starter library with pictures and steps turned out to be a running
start rather than someone else's plan, and everything in it is yours to edit
or archive. What is still deliberately **not** seeded is **targets**: a goal is
yours, and the app cannot know it.

Seeding is *not* a migration: a migration describes the database's shape and
must apply identically to every install forever, while seed content may change
between releases.

---

## 5 · How data flows — the read path

Opening Today and seeing 7.5 h of sleep:

```
  today/index.tsx → HoursPanel → useHoursPanel(date)
     │ calls useHourCategories(), useHourEntries(date)
     ▼
  features/hours/index.ts
     │ calls useRows( hours.entriesForDateQuery(date), [date] )
     ▼
  db/live.ts → useLiveQuery
     │ runs the query, subscribes to the hour_entries table
     ▼
  db/repositories/hours.ts → Drizzle → SQLite
```

Three things about `useLiveQuery` that are silent when you get them wrong, all
handled once in `useRows`:

1. **The first render always returns `[]`.** The query runs in an effect.
2. **It reports failure in `error` and stops updating `data`**, leaving the
   `[]` it started with — a broken query reads as an empty day. `useRows`
   rethrows instead, and the error boundary says so.
3. **Its `deps` default to `[]`.** A query built from a date would answer for
   that first date forever. Anything a query closes over is passed as a dep.

It also listens to exactly **one** table: the one the query selects from.

## 6 · How data flows — the write path

Typing 7.5 into the Sleep cell:

```
  the cell calls useSetHourEntry()'s function
     │
     ▼  guard() wraps it — a failed write alerts instead of crashing the screen
  repositories/hours.setHourEntry(sleepId, '2026-10-14', 7.5)
     │  revives a cleared row, updates a live one, or inserts one
     ▼
  SQLite writes, and expo-sqlite fires a change notification
     │
     ▼
  EVERY live query touching hour_entries re-runs
     │
     ▼
  Today shows 7.5 · Graphs already has the point · the streak recomputes
```

**No invalidation was written anywhere** — the whole argument for the read
model, and the reason a second cache was kept out.

Writes are wrapped in `guard()` (`src/db/write.ts`) because error boundaries do
not catch errors thrown from event handlers: a `throw` inside `onChangeText`
escapes React and becomes a crash with the typed value gone. On an app where
the phone holds the only copy, a write that fails invisibly is the worst
outcome available. Creates are left unguarded on purpose, because they hand
back something the caller needs at once — a new row's id.

---

## 7 · Where state lives — exactly three places

**1 · Persistent domain data → SQLite**, read through `useRows`.

**2 · State with no home in the database → Zustand.** Four stores:

- `stores/rest-timer.ts` — the gym rest timer, which must keep counting while
  you change tabs. The root layout owns its interval.
- `stores/workout.ts` — the workout in progress. A draft set is
  `{ reps: '8', weightKg: '77.' }`, half-typed text; storing it as rows would
  mean putting `'77.'` in a `REAL` column or discarding it, and discarding it
  is what makes a decimal impossible to type.
- `stores/exercise-draft.ts` — an exercise begun and not finished.
- `stores/cardio-recording.ts` — the run being recorded, which changes every
  second and outlives the window it is shown in (§11).

**3 · Route state → Expo Router.** Which tab, which screen, which id.

> The rule: if it must survive a restart it is (1). If it dies with the screen
> or the session it is (2). If it is "where am I" it is (3).

### The exception that proves it

The workout store *is* persisted: put the phone down between sets, Android
reclaims the app, and an hour of logging would be gone. So every change is
serialised into the `workout_draft` table — **one row, one JSON blob, written
and read whole** — and put back at launch. It is the only JSON column in the
database, right here for exactly the reasons it is wrong elsewhere: never
queried, never filtered, never joined, and holding half-typed text with no
honest column type.

The parked session also carries the day it started, so a new day begins with
an empty workout: the old one is saved on its own day if sets were logged, or
cleared if not (`lib/workout-day.ts`).

The run being recorded is the opposite case: its *store* is memory-only, and
its durability comes from writing the session row at Start and appending the
route as it arrives — a killed app comes back with the session paused.

---

## 8 · The database

31 tables. [`data-model.md`](data-model.md) has every column; this is the shape
and the rules.

| Group | Tables |
|---|---|
| Config | `settings` |
| Hours | `hour_categories`, `hour_category_targets`, `hour_entries` |
| Nutrition | `nutrition_fields`, `nutrition_field_targets`, `nutrition_entries` |
| Food | `foods`, `food_nutrition`, `saved_meals`, `saved_meal_items`, `meals`, `meal_items`, `meal_values` (unused since 2026-09-18) |
| Gym | `muscle_groups`, `measurement_options`, `exercises`, `exercise_links`, `exercise_media`, `workout_templates`, `workout_template_exercises`, `workouts`, `workout_exercises`, `workout_sets`, `workout_draft` |
| Cardio | `cardio_types`, `cardio_sessions`, `cardio_track_points` |
| Other | `body_weights`, `todos`, `pins` |

### Conventions SQLite needs

- **Booleans are `INTEGER` 0/1**, with `{ mode: 'boolean' }` giving TypeScript a
  real boolean on either side.
- **A calendar day is `TEXT 'YYYY-MM-DD'`**, never a timestamp.
- **Timestamps are ISO 8601 UTC text**, so they sort as strings.
- **Decimals are `REAL`.**
- **Every table carries four columns**: `id` (a UUID), `created_at`,
  `updated_at`, `deleted_at`.

### The rules that are cheap now and painful later

**1 · A day is a local calendar date, not a timestamp.** Logging at 23:30 must
land on the day it was typed. Every date function in `lib/dates.ts` stays in
`'YYYY-MM-DD'` space.

**2 · One canonical unit, converted only for display.** Kilograms, metres,
seconds. The app is metric-only, and because storage is canonical a display
toggle could still come later without touching a stored row.

**3 · Never store a derived value.** Pace is `duration ÷ distance`, computed
on read; volume is `Σ reps × weight`; a personal best is found by comparing.
The one exception is the `…_name` copies beside ids, kept by database triggers
so an exported backup reads on its own (`0012`).

**4 · Archive, don't delete.** `archived_at` hides a thing from Today and the
pickers while every past chart keeps it.

**5 · Soft-delete with `deleted_at`, separately.** A row that simply vanishes
is indistinguishable from one that never existed — which a future sync would
need to tell apart.

**6 · Unique indexes are partial.**

```sql
CREATE UNIQUE INDEX ux_hour_entries_category_date
  ON hour_entries (category_id, entry_date) WHERE deleted_at IS NULL;
```

A plain unique constraint counts tombstones: clear a value and log it again
the same day, and the insert is refused by the deleted row still holding the
slot. Every unique index here is scoped to live rows.

**7 · Media paths are relative — file name only.** The image picker hands back
a *temporary* file the OS may purge. It is copied into `exercise-media/` or
`food-images/` in the app's document folder and **only its name** goes in the
row; the full path is rebuilt at render time. iOS moves the app's folder
between updates, so an absolute path would silently break every image. The
starting library's pictures are the other kind: built into the app (on Android,
copied into the APK at build time), stored as
`library:<key>`, never a file on the phone.

### UUIDs, and why

Sync is not in v1; this keeps the door open. Two devices both creating "row 7"
cannot be reconciled, and retrofitting UUIDs onto a database full of real rows
rewrites every table. The cost today is one `randomUUID()` call.

---

## 9 · Migrations

Drizzle generates versioned SQL files into `drizzle/`. They are **committed** —
the record of what every shipped version did to the database. Sixteen so far:

| File | What it did |
|---|---|
| `0000` | The original schema — 25 tables. |
| `0001` | `meal_values` (unused since 2026-09-18). |
| `0002` | `pins`, and a title on cardio sessions. |
| `0003` | `workout_draft`. |
| `0004` | `nutrition_fields.show_on_today`. |
| `0005` | `body_weights`. |
| `0006` | Height on `settings`. |
| `0007` | Stored colours moved onto the new palette. |
| `0008` | Set parts — drop sets. |
| `0009` | Goals as a history. |
| `0010` | Cardio kinds; moving time and segment on each GPS point. |
| `0011` | `settings.last_backup_at`. |
| `0012` | Name copies beside ids, and the 44 triggers that keep them. |
| `0013` | The daily reminder's settings. |
| `0014` | `settings.library_version`. |
| `0015` | The muscles each exercise works. |

**The rule that never bends: never edit a migration that has shipped.** A
phone that has run `0001` records that it did; changing the file means that
phone skips the change while new installs run something different, and the two
databases diverge for good. Always add the next number — and add a test in
`src/db/__tests__/` that replays it against data shaped like a phone that has
not upgraded.

Two build files exist to make this work on a phone:

- **`babel.config.js`** adds `babel-plugin-inline-import`, turning
  `import m from './0000_x.sql'` into the file's text at build time (and the
  privacy policy's `.md` too).
- **`metro.config.js`** adds `sql` and `md` to Metro's source extensions, so the
  bundler can see the files at all.

A migration is a *file on disk* at author time and has to be a *string inside
the bundle* at run time — there is no project folder on a phone. Without both,
migrations silently do not run.

**Generating a new migration**, after editing `src/db/schema.ts`:

```bash
npx drizzle-kit generate --name what_it_does
```

---

## 10 · Backup, restore and deleting everything

The only reason the data survives a broken phone. `src/db/backup.ts`.

**Export** runs `VACUUM INTO`, not a file copy: copying the live file can miss
the last write or catch a page mid-change, silently, while `VACUUM INTO` asks
SQLite for a consistent copy. Every photo and clip is then packed **inside**
that copy (a `backup_media` table that exists only in the export), so one file
holds everything. It goes to the share sheet; where it ends up is yours.

**Import** is three steps on purpose: pick a file, open a staged copy and prove
it really is a GreyFox database, report how many entries, meals, workouts,
sessions and photos it holds — and only then, once you have agreed to facts
rather than a filename, swap it in. Nothing live is deleted until everything
has worked, and a restore the app was killed in the middle of is finished or
undone at the next launch. This is where Zod was planned and turned out to be
the wrong tool: a backup is a binary SQLite file, and opening it as a database
also catches what Zod never could — a valid SQLite file from somebody else's
app. Afterwards the app **restarts itself** on the restored data, because every
screen was holding queries against the file that was just swapped.

**Delete all data** (Settings → Backup & restore) erases everything the app
holds on the phone — every database file, every photo and clip, old exports,
the photo and map caches — and the app starts again as a fresh install. A
marker is written first and removed last, so a deletion the phone dies in the
middle of is finished at the next launch.

**Android's automatic backup is off** (`allowBackup: false`). It was Expo's
default and had been copying the live database to the user's Google account
and restoring it on reinstall, against everything the app says. Now the
export is the only copy, and a deletion is final.

---

## 11 · The interface

### Navigation

`src/app/` is the route tree; the folders *are* the URLs.
[`screens.md`](screens.md) names every screen.

```
src/app/
├── _layout.tsx        the gate (§4), then the theme and the tabs
├── index.tsx          redirects to /today
└── (tabs)/
    ├── _layout.tsx    the five tabs
    ├── today/         index · workout/index · workout/[exerciseId] · exercise/[id] · cardio
    ├── gym/           index · group/[groupId] · exercise/[id]/index · history/index · history/[date]
    ├── home/          index (Graphs) · day/[date]
    ├── cardio/        index · type/[typeId] · type/new
    └── settings/      index · general · backup · about · privacy · licences · home ·
                       nutrition · foods-meals · graphs · gym · cardio
```

Each tab folder has its own `Stack`, so browsing pushes *within* the tab and
the tab bar stays visible. **Tab folders are named, not route groups** —
`(gym)/[groupId]` and `(cardio)/[typeId]` would both have resolved to
`/[param]`. **The tab bar is a pager pinned to the bottom**
(`expo-router/js-top-tabs`), which is what makes a swipe show two tabs at once;
all five stay mounted.

**Much is a window, not a route** — a sheet that slides up over the screen you
are on: starting a run and the run itself, a food, a meal, an exercise form,
the exercise picker. The live run is the important one: the session lives in a
store, so closing its window does not stop it, and it can be reopened from
Today or the Cardio tab.

### Theme

`src/theme/tokens.ts` holds every colour, space, radius, font size, spring and
duration, in **two palettes** — dark and light, chosen in Settings → General
(or following the phone). **Nothing outside `src/theme/` may hold a raw hex**,
and `npm run check:theme` fails if one does. Components read colours through
`makeStyles` (or `useTheme`), which is what lets a theme switch repaint every
screen without a reload.

Colour in the interface means one of four things — **purple/azure** active,
**gold** achieved, **warm red** destructive, **blue** today — and colour in a
chart means identity and nothing else; the eight data hues are a separate,
colourblind-safe palette. Every text colour clears 4.5:1 on every background
in both themes, and a test holds it there. See [`theming.md`](theming.md).

Springs rather than durations for anything interruptible: a timed animation
re-triggered halfway restarts and takes the full duration again, while a
spring simply retargets.

### Components

About 135 files under `src/components/`, all exported through one barrel
(`src/components/index.ts`) so a screen imports from `@/components`. Grouped
by where they belong: `layout/`, `ui/`, `charts/`, `graphs/`, `today/`, `gym/`,
`food/`, `cardio/`. They are presentational — a component that needed to query
would be in the wrong layer.

### Charts

Built on `react-native-gifted-charts` over `react-native-svg`, with the shared
visual constants in `theme.chart`. On **Graphs**, each section — hours,
nutrition, gym, cardio — keeps its **own** period cursor: looking at March's
training says nothing about wanting to see March's sleep. In **cardio's
windows**, a session's speed, time per km and calories, and an activity's
history. Graphs' charts pass `disableScroll`: gifted-charts' own horizontal
scroll inside a vertical page swallows the gesture.

### Cardio recording

The one part outside the normal read/write pattern, in more detail in
[`architecture.md`](architecture.md#the-gps-recording). GPS arrives through a
foreground service (so it records with the screen off), every fix passes the
filters in `lib/gps.ts` and `lib/cardio-series.ts`, the live figures come from
a store, the route is appended to the database as it arrives, and run alerts
are posted and spoken. The route is drawn with MapLibre over OpenFreeMap
tiles; calories come from a MET model per kind of activity
(`lib/cardio-energy.ts`, sources cited there).

---

## 12 · The pure layer

Everything in `src/lib/` is a pure function — inputs in, value out, no
database, no React — and every file has tests. Some of the ones that matter
most:

| File | What it owns |
|---|---|
| `dates.ts`, `periods.ts` | Week starts, date arithmetic, what a day/week/month/year view covers. |
| `period-data.ts` | Everything Graphs draws for one period, and its totals. |
| `streak.ts` | Consecutive logged days. |
| `format.ts` | Hours, kg, km, clocks, pace, `parseNumber`. |
| `volume.ts`, `records.ts`, `sets.ts` | Gym load (body weight counted for bodyweight work), bests, drop-set grouping. |
| `targets.ts`, `target-history.ts` | The 24-hour target budget, and goals as a history. |
| `gps.ts`, `cardio-series.ts`, `cardio-clock.ts` | GPS filtering, distance with no jump across a pause, the recording clock. |
| `cardio-energy.ts` | Calories by kind and speed. |
| `library-import.ts` | What the starting library adds, and what it may take back. |
| `muscles.ts` | Where each muscle sits on the body map, and its plain name. |

This is a layer rather than a folder of helpers because **it is where being
wrong is silent.** An off-by-one week boundary makes every rollup wrong with
no error; a GPS filter 8 % generous makes every run 8 % long.

That is not hypothetical here. A real bug shipped: period goals were computed
as `dailyTarget × bucket count` — but a bucket is a *category* in the day view
and a *month* in the year view, so an 8 h goal read as 64 h in one place and
96 in another. The fix made every period start from the **dates** it covers,
so all four views are right by construction, and `periods.ts` takes `today`
as a parameter so the next one is caught by a test. Others of the same kind:

- `parseNumber` treats a **trailing dot as incomplete**: `Number('5.')` is
  `5`, so without that rule a decimal could not be typed at all.
- Target totals are capped at 24 h a day — targets adding to 30 cannot be met.
- Gym and cardio totals on Graphs are counted over the period's **dates**, not
  added up from its bars, which had made a 45-minute session read as 2 h 15 m.

---

## 13 · Tests

```bash
npm test
```

**67 suites, 987 tests**, run by Jest with the `jest-expo` preset:

- **`src/lib/__tests__/`** — every pure module: dates, periods, streaks, units,
  targets and goal history, volume and sets, records, meals, search, the GPS
  filters, the recording clock, calories, alerts, the starting library's
  import plan, muscles, what "Delete all data" deletes, the rest clock, the
  hours stopwatch (split at midnight, capped at 24 hours), sessions typed in
  by hand and corrected, and the CSV export.
- **`src/db/__tests__/`** — the whole migration chain replayed into a real
  SQLite database (Node's `node:sqlite`), and every migration since `0007`
  tested on its own against data shaped like a phone that has not upgraded;
  plus the hours SQL, dated writes and the generated library data.
- **`src/i18n/__tests__/`** — which language a setting comes to, plurals,
  French dates and numbers, and the built-in names (Sleep → Sommeil only
  while it is still the built-in name).
- **`src/theme/__tests__/`** — the palette switch, and every text colour's
  contrast in both themes.
- **`src/features/` and `src/components/` `__tests__`** — the workout entry
  helpers, cue text, the privacy policy against `app.json`, and the licences
  list against `package.json`.

**They cover the silent things, and not the screens.** Nothing tests a
component: a form either works when you tap it or it doesn't, and that is
visible at once. A wrong week boundary is not.

The migration suites are the interesting ones. `expo-sqlite` is a native module
that does not exist in Node, so they apply the **shipped migrations** with
Node's own `node:sqlite`, one statement per breakpoint exactly as the phone
does.

---

## 14 · Running and building

Development happens in an installed **development build**, not Expo Go
(Expo Go lacks MapLibre and the notifications the app uses):

```bash
npx eas-cli build -p android --profile development   # once, or when a native package changes
npx expo start --dev-client                          # then fast refresh as usual
npm test                                             # jest
npm run lint                                         # expo lint
npx tsc --noEmit                                     # typecheck
npm run check:theme                                  # no raw colour outside src/theme
npm run check:i18n                                   # no English written into a translated screen
npx drizzle-kit generate --name what_it_does         # after editing src/db/schema.ts
```

The daily target is the **Android emulator**; the Galaxy S25 comes in at
milestones.

Shipping is EAS, with three profiles in `eas.json` — `development` (the dev
client), `preview` (an APK to install) and `production` (the Play Store
bundle):

```bash
npx eas-cli build -p android --profile preview                        # a new APK
npx eas-cli update --channel preview --environment preview --platform android -m "…"   # a JS fix to installed APKs
```

An update reaches only APKs whose **native side matches** (the runtime version
is a fingerprint of it); changing a native package, `app.json` or `eas.json`
needs a new APK. Android first: installing your own build is free, while iOS
needs a $99-a-year Apple account for any install that lasts beyond seven days.

---

## 15 · What is not built

| | Status |
|---|---|
| **iOS** | Untested. Same code, not yet run. |
| **Heart rate** | Out. A phone cannot read a pulse. |
| **Cloud sync, accounts, AI recommendations** | Out of v1. The schema is sync-*ready* — UUIDs, `updated_at`, soft deletes everywhere. |
| **A public privacy policy address** | Needed before the Play Store; the policy itself is written. |

---

## 16 · Where to look for what

| If you want to… | Open |
|---|---|
| Change what a screen looks like | `src/app/(tabs)/<tab>/…` and `src/components/` |
| Change what data a screen gets | `src/features/<domain>/index.ts` |
| Change a query or a write | `src/db/repositories/<domain>.ts` |
| Add or change a column | `src/db/schema.ts`, then `npx drizzle-kit generate` |
| Change a colour, spacing or font | `src/theme/tokens.ts` |
| Change a calculation | `src/lib/<thing>.ts` — and add a test |
| Change what a fresh install starts with | `src/db/seed.ts`; the library's sources in `db/` |
| Change the privacy policy | `docs/privacy-policy.md` and its French translation `docs/privacy-policy.fr.md` — the app shows them; change both |
| Understand a table | [`data-model.md`](data-model.md) |
| Find a screen by name | [`screens.md`](screens.md) |
