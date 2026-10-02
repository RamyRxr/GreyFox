# GreyFox — the whole thing explained

What the app is, how it is put together, how a value travels from a keystroke
to a chart, and what every tool in it is actually doing there.

This is the **start-here** document. The others go deeper on one thing each:

| Document | What it covers |
|---|---|
| [`idea.md`](idea.md) | The original product scope. Right about the product, out of date about the stack. |
| [`screens.md`](screens.md) | Every screen by name, with its route. The shared vocabulary. |
| [`architecture.md`](architecture.md) | The layers and the reasoning behind them, in more depth than here. |
| [`data-model.md`](data-model.md) | Every table and every column, and which screen demanded it. |
| [`db-explanation.md`](db-explanation.md) | How SQLite works underneath — the file on disk, the page format, why not JSON. |
| [`roadmap.md`](roadmap.md) | What is done, what is left, and why each step comes when it does. |
| [`design-system.md`](design-system.md) | Tokens, components, and the visual rules. |

Where this document and one of those disagree, the specific one wins — it is
closer to the code.

---

## 1 · What GreyFox is

A single-user tracker for the things worth measuring about a day: **where the
hours went, what was eaten, what was lifted, and how far you moved.** It runs
natively on Android and iOS, it works with no signal, and it has no account
because there is nobody to have an account with.

Everything lives in one SQLite file inside the app's private storage. No
server, no API, no login, no cloud copy. The Obsidian model: the data is a file
on your device and the app is a way of looking at it.

That decision removes roughly half of a normal app — no auth, no hosting, no
network error states, no stale caches, no sync conflicts. It buys three costs
in return, and all three are designed for rather than ignored:

1. **The phone is the only copy.** Answered by export/import — §10.
2. **Migrations are permanent.** There is no dev database to reset when a
   schema is wrong, because the database is on somebody's phone, full of real
   days. Answered by §9.
3. **iOS costs money to distribute.** Answered by shipping Android first — §14.

### The five tabs, and the one rule that shapes everything

| Tab | Its job | Writes? |
|---|---|---|
| **Today** | The write surface. Everything that records *what happened* happens here. | Yes — all of it |
| **Gym** | The exercise library, and workout history. | Configuration only |
| **Home** | Read-only analytics. Rollups, trends, deltas. | Never |
| **Cardio** | Activity types and past records. | Configuration only |
| **Settings** | Configuration for every domain, plus backup. | Config only |

The rule worth protecting is that **logging happens in one place**. Logging a
gym set or starting a run both live under Today, even though the exercise and
the activity type they refer to live in the Gym and Cardio tabs. Gym is a
catalogue of exercises that *exist*; Today is where you say what you actually
*did*. Keeping those apart is what stops write paths appearing in five places.

### The domains

Ten of them persist, grouped into four the user thinks about:

- **Hours** — user-defined categories (Dev, Sleep, Gym…), one value per
  category per day, each with a colour and an optional daily target.
- **Nutrition** — user-defined fields (Kcal, Protein, Carbs, Fat…), logged
  either directly against the day or through **meals** built from **foods**
  whose values are stored per 100 g, with **saved meals** as reusable recipes.
- **Gym** — muscle groups → exercises (with photos, clips, links, equipment and
  a measurement kind) → workout templates → sessions → sets of reps × weight.
- **Cardio** — activity types and sessions with duration, distance and targets.

Plus three smaller ones that earn their own tables: **todos** (per day, with an
optional Eisenhower quadrant), **pins** (things held at the top of their list),
and **settings** (a single row).

---

## 2 · The stack, and why each piece is there

| Layer | Choice | Why this one |
|---|---|---|
| Framework | **Expo** (SDK 57) | The standard way to build React Native now. Cloud builds mean no Xcode; first-party modules cover SQLite, filesystem, camera and image picking — all of which this app needs. |
| Language | **TypeScript**, `strict` | SQLite hands back untyped rows. TypeScript is what stops that becoming a bug farm. |
| Navigation | **expo-router** | File-based routing over React Navigation. A folder is a tab, a file is a screen. |
| Database | **expo-sqlite** | The data is genuinely relational — categories→entries, exercises→sets, meals→items. A real SQL database in one file. |
| ORM | **Drizzle ORM** | Typed queries end to end, plus a real versioned migration workflow. Prisma's React Native support is early-access and not something to build a permanent database on. |
| Reactivity | **Drizzle `useLiveQuery`** | A component subscribes to a query and re-renders when the table changes. No network means no loading/error/refetch layer to write. |
| Client state | **Zustand** | Two stores only: the rest timer and the workout in progress. |
| Charts | **react-native-gifted-charts** | Built on `react-native-svg`. Recharts is web-only and would not run at all. |
| Icons | **phosphor-react-native** | What the design uses. 69 files import from it. |
| Styling | **StyleSheet + `src/theme`** | The design is tokens, not utility classes. React Native has no cascade, so tokens live in a TypeScript file and are imported. |
| Animation | **react-native-reanimated** (v4) | Runs animations on the UI thread, so they do not stutter when JavaScript is busy. 26 files use it. |
| IDs | **expo-crypto** `randomUUID()` | Generates the UUID primary keys. Already an Expo module. |
| Media | **expo-image-picker** → **expo-file-system** → **expo-image** | Pick, copy into permanent storage, render. |
| Sharing | **expo-sharing** | Hands a backup file to the OS share sheet. |
| Testing | **Jest** with the `jest-expo` preset | Seven suites over the pure functions. |
| Builds | **EAS Build** | Produces the APK and, later, the IPA — in the cloud, no Mac required. |

### What is not used, and deliberately so

- **No TanStack Query.** Every problem it solves is a *network* problem —
  deduplicating requests, background revalidation, retry, offline queues.
  Remove the network and the list is empty. Worse, it would hold a second cache
  beside the database, and two components showing "hours logged today" through
  different caches would disagree after a write, silently. Settled 2026-09-16.
- **No `date-fns`.** `lib/dates.ts` and `lib/periods.ts` are hand-rolled and
  tested. This is the one place the project knowingly went against its own
  advice; the tests are what make that defensible.
- **No React Hook Form or Zod.** The ~10 forms are hand-rolled `useState` and
  work. Zod was planned for validating an imported backup, then turned out to
  be the wrong tool: a backup is a *binary SQLite file*, which a JSON schema
  validator cannot read at all. §10 explains what replaced it.
- **No `@testing-library/react-native`.** Nothing here tests a component on
  purpose — see §13.

### Installed but not currently imported

`@expo/ui`, `expo-constants`, `expo-device`, `expo-document-picker`,
`expo-font`, `expo-glass-effect`, `expo-linear-gradient`, `expo-linking`,
`expo-symbols`, `expo-system-ui`, `expo-web-browser`.

Some are leftovers from the Expo template; `expo-document-picker` was replaced
by `File.pickFileAsync` when backup was built. Worth pruning eventually, listed
here so nobody assumes they are load-bearing.

A handful of packages *are* load-bearing without appearing in any `import`:
`expo-splash-screen` (a config plugin in `app.json`), `react-native-screens`
and `react-native-safe-area-context` (expo-router's peers),
`react-native-pager-view` and `react-native-tab-view` (what the bottom tab
pager is built on), and `react-native-worklets` (required by Reanimated 4).

---

## 3 · The shape of the app

Five layers, and the whole design is the rule about who may talk to whom.

```
  src/app/            routes — thin. Compose components, call hooks.
        │                     may NOT import drizzle, expo-sqlite, or src/db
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
  src/theme/          design tokens.
  src/types/          domain types, shared by every layer.
  src/components/     presentational components (~85 files), one barrel export.
```

**The seam is `src/features/`, and it is the most important idea in the
codebase.** Every screen gets its data from a hook in a feature module and from
nowhere else. A screen does not know that SQLite exists.

That is not a theoretical nicety — it is what already saved the project once.
The entire UI was built first, across all five tabs, against an in-memory store
standing in for a database. When persistence landed, only the *bodies* of these
hooks changed: `useAppData(...)` became `useLiveQuery(db.select()...)`, same
name, same return type, same behaviour. **Not one screen moved.** The mock
store was deleted rather than left lying around, which is how that step defined
"done".

The ten feature modules: `hours`, `nutrition`, `gym`, `cardio`, `home`,
`settings`, `todos`, `pins`, `days`, `editing`.

The eight repositories: `hours`, `nutrition`, `gym`, `cardio`, `settings`,
`todos`, `pins`, `workout-draft`.

### Reads are builders, writes are functions

A small thing that explains the shape of every repository file:

```ts
// read — returns the unexecuted query, so useLiveQuery can re-run it
export function liveCategoriesQuery() {
  return db.select().from(hourCategories).where(...).orderBy(...);
}

// write — an ordinary synchronous call
export function setHourEntry(categoryId, date, hours) { ... }
```

`useLiveQuery` needs the query *itself* so it can run it again whenever the
table changes. Returning rows instead would run it once, at module scope, and
never again. Writes have no such constraint — the `expo-sqlite` driver is
synchronous and the file is local, so there is nothing to await.

---

## 4 · Starting up: the gate

`src/app/_layout.tsx` is a gate, and the ordering inside it is load-bearing.

```
  launch
    │
    ├─ 1. apply pending migrations        useMigrations(db, migrations)
    │      Drizzle keeps its own table of which ones this phone has run
    │
    ├─ 2. first-run seed                  guarded on settings.seeded_at
    │
    ├─ 3. restore a parked workout        from the workout_draft row
    │
    └─ 4. render the app
```

**Nothing renders until all three finish.** A screen mounted in between would
query a table that does not exist yet — on the very first launch of every
install — or read empty tables as "nothing logged yet", which looks exactly
like a working app you have not used and reports nothing wrong.

Steps 2 and 3 run in `useMemo`, not in an effect, for the same reason: effects
run *after* render, so the app would paint once against a database that had
been created but not filled. The work is synchronous, so it can simply happen
before the render that depends on it.

**Failures are shown, never swallowed.** If a migration cannot apply, the
database is in a state the app does not understand, and carrying on would mean
writing into it anyway. The gate screen is built from nothing but React Native
primitives and colour tokens, because every richer component reads from a
database this branch has just established is unusable.

### What a fresh install starts with

The seed writes: three hour categories (Dev, Gym, Sleep), four nutrition fields
(Kcal, Protein, Carbs, Fat), seven muscle groups, three measurement options,
two cardio types (Walking, Running), and one settings row — all in one
transaction, so a kill mid-write leaves nothing behind.

What it deliberately does **not** seed:

- **No exercises, foods or templates.** Those libraries are personal. Thirty-five
  exercises nobody chose is not a running start, it is someone else's training
  plan to delete before you can find your own.
- **No targets.** A target is a goal and the app cannot know yours. Seeding
  2,400 kcal would present a guess as a decision you had made.

Seeding is *not* a migration, and the distinction matters: a migration
describes the database's shape and must apply identically to every install
forever. Seed content is allowed to change between releases. Putting the
starting categories inside `0000` would freeze them into history.

---

## 5 · How data flows — the read path

Opening Today and seeing 7.5 h of sleep:

```
  today/index.tsx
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
handled at the seam so no screen has to remember them:

1. **It is effect-based, so the first render always returns `[]`.** Callers
   treat that as "not loaded yet, or genuinely empty" — there is no loading
   state worth showing for a local file read, and no way to tell the two apart.
2. **It reports failure in `error` and then stops updating `data`**, leaving
   the `[]` it started with. Reading `data` alone turns a broken query into an
   empty day. `useRows` rethrows instead, and the error boundary says so. A
   tracker that quietly reports "nothing" over data that is actually there is
   worse than one that stops.
3. **Its `deps` default to `[]`.** A query built from a date would subscribe
   once and answer for that first date forever — confidently wrong rows as you
   page through the week. Anything a query closes over is passed as a dep.

It also listens to exactly **one** table: the one the query selects from. A
shape stitched from a parent and its children needs one call per table.

## 6 · How data flows — the write path

Typing 7.5 into the Sleep cell:

```
  the cell calls setHourEntry(sleepId, '2026-09-18', 7.5)
     │
     ▼  guard() wraps it — a failed write alerts instead of crashing the screen
  repositories/hours.setHourEntry
     │  revives a tombstone, updates a live row, or inserts one
     ▼
  SQLite writes, and expo-sqlite fires a change notification
     │
     ▼
  EVERY useLiveQuery touching hour_entries re-runs
     │
     ▼
  Today shows 7.5 · the Home chart already has the point · the streak recomputes
```

**No invalidation was written anywhere.** That last step is the entire argument
for the read model, and the reason a second cache was kept out.

Writes are wrapped in `guard()` (`src/db/write.ts`) because error boundaries do
not catch errors thrown from event handlers — a `throw` inside `onChangeText`
escapes React entirely and becomes a crash with the typed value gone and
nothing said about why. On an app where the phone holds the only copy, a write
that fails invisibly is the worst outcome available: it looks exactly like a
write that worked.

Creates are deliberately left unguarded, because they hand back something the
caller needs immediately — a new row's id to select, the templates an archive
pulled an exercise out of so undo can put it back. Swallowing those would push
`string | undefined` through every form that creates something.

---

## 7 · Where state lives — exactly three places

The common way an app like this rots is one value existing in two places and
the two disagreeing. So every piece of state gets one home, chosen by how the
value *behaves*:

**1 · Persistent domain data → SQLite, read through `useLiveQuery`.** Anything
that must survive the app closing.

**2 · Ephemeral UI state → Zustand.** Only two stores exist:

- `stores/rest-timer.ts` — the gym rest timer. It lives in a store because it
  must keep counting while you navigate to another tab; screen state would be
  destroyed on unmount. The interval is owned by the root layout, so the
  countdown continues with no screen mounted at all. Pause holds the remaining
  seconds; only stop discards them.
- `stores/workout.ts` — the workout in progress. This one is a deliberate line:
  a draft set is `{ reps: '8', weightKg: '77.' }`, half-typed text, and a
  half-typed number is not data. Storing it as real rows would mean either
  putting `'77.'` in a `REAL` column or discarding it — and discarding it is
  what makes a decimal impossible to type.

**3 · Route state → Expo Router.** Which tab, which screen, which record id.
Never copied into Zustand; the router already owns it and a second copy drifts.

> The rule: if it must survive a restart it is (1). If it dies with the screen
> or the session it is (2). If it is "where am I" it is (3). Something that
> seems to be two of them is usually one thing plus a derived value — derive it.

### The exception that proves it

The workout store *is* persisted, and the reasoning is worth following. Being
memory-only cost something real: put the phone down between sets, Android
reclaims the app, an hour of logging is gone. So every change is serialised
into the `workout_draft` table — **one row, one JSON blob, written and read
whole.**

That is the only JSON column in the database, and it is right here for exactly
the reasons it is wrong elsewhere: this state is opaque, never queried, never
filtered, never aggregated, never joined, and it holds half-typed text with no
honest column type. `meal_values`, a few tables away, is a row per value
precisely *because* it is queried — a period rollup sums it grouped by field.

---

## 8 · The database

28 tables. [`data-model.md`](data-model.md) has every column; this is the shape
and the rules.

| Group | Tables |
|---|---|
| Config | `settings` |
| Hours | `hour_categories`, `hour_entries` |
| Nutrition | `nutrition_fields`, `nutrition_entries` |
| Food | `foods`, `food_nutrition`, `saved_meals`, `saved_meal_items`, `meals`, `meal_items`, `meal_values` |
| Gym | `muscle_groups`, `measurement_options`, `exercises`, `exercise_links`, `exercise_media`, `workout_templates`, `workout_template_exercises`, `workouts`, `workout_exercises`, `workout_sets` |
| Cardio | `cardio_types`, `cardio_sessions`, `cardio_track_points` |
| Other | `todos`, `pins`, `workout_draft` |

### Conventions SQLite needs

SQLite has a small type system, so conventions do the work column types would
do elsewhere:

- **Booleans are `INTEGER` 0/1**, with `{ mode: 'boolean' }` giving TypeScript a
  real boolean on either side.
- **A calendar day is `TEXT 'YYYY-MM-DD'`**, never a timestamp.
- **Timestamps are ISO 8601 UTC text**, so they sort as strings.
- **Decimals are `REAL`.**
- **Every table carries four columns**: `id` (a UUID), `created_at`,
  `updated_at`, `deleted_at`.

### The seven rules that are cheap now and painful later

**1 · A day is a local calendar date, not a timestamp.** Logging at 23:30 must
land on the day it was typed, not on whatever UTC thinks. Every date function
in `lib/dates.ts` stays in `'YYYY-MM-DD'` space and does its arithmetic in UTC
so it cannot shift.

**2 · One canonical unit, converted only for display.** Kilograms, metres,
seconds. The app is metric-only, so there are no unit-preference columns at
all — and it is precisely *because* storage is canonical that going metric-only
cost nothing and a display toggle could still be added later without touching
a single stored row.

**3 · Never store a derived value.** Pace is `duration ÷ distance`, computed on
read. Volume is `Σ reps × weight`. A personal best is found by comparing
against everything before it. A stored `pace` column goes stale the first time
a session's distance is corrected, and nothing tells you.

**4 · Archive, don't delete.** `archived_at` is a *user-facing* hide: an
archived category disappears from Today and from pickers while every hour ever
logged against it stays in the history and in past charts. Deleting a category
logged against for 200 days would take those 200 days with it.

**5 · Soft-delete with `deleted_at`, separately.** A row that simply vanishes
is indistinguishable from one that never existed, so a deletion on one device
would be undone by the other the first time they met.

**6 · Unique indexes are partial.** This is the subtle one:

```sql
CREATE UNIQUE INDEX ux_hour_entries_category_date
  ON hour_entries (category_id, entry_date) WHERE deleted_at IS NULL;
```

A plain unique constraint counts tombstones. Clear a category and log it again
on the same day, and the insert is rejected by a soft-deleted row still
occupying the slot — a bug that only appears *after* a value has been cleared,
which is exactly when nobody is looking for it. Scoping to live rows is what
lets soft deletes and uniqueness coexist. Every unique index in the schema is
scoped this way.

**7 · Media paths are relative — filename only.** The image picker returns a
*temporary* URI the OS may purge, often a `content://` URI that means nothing
to a later launch. So the file is copied into `exercise-media/` or
`food-images/` in the app's document directory and **only its name** goes in
the row; the full path is rebuilt at render time. From then on the gallery and
the app share nothing: delete the photo from either and the other keeps its
own. Food photos once stored the picker's path itself; the launch copies those
in while their files are still there. An absolute path would silently break every image the
first time iOS moved the app's container — months later, with no error.

### UUIDs, and why

Sync is not in v1. This is about not closing the door on it. Two devices both
creating "row 7" cannot be reconciled, and retrofitting UUIDs onto a database
full of real rows is a rewrite of every table and every foreign key. The cost
today is one `randomUUID()` call.

---

## 9 · Migrations

Drizzle generates versioned SQL files into `drizzle/`. They are **committed** —
they are not build output, they are the record of what every shipped version
did to the database.

Five so far:

| File | What it did |
|---|---|
| `0000` | The schema — 25 tables. |
| `0001` | `meal_values`. |
| `0002` | `pins`, and `cardio_sessions.title`. |
| `0003` | `workout_draft`. |
| `0004` | `nutrition_fields.show_on_today`. |

`0001` and `0002` exist because the UI had grown past the design document —
both were found by reading what the screens actually do.

**The rule that never bends: never edit a migration that has shipped.** A phone
that has already run `0001` records that it did. Changing the file means that
phone skips the change while every new install runs something different, and
the two databases diverge permanently. Always add the next number.

Two build-tooling files exist *solely* to make this work on a phone:

- **`babel.config.js`** adds `babel-plugin-inline-import` for `.sql`, turning
  `import m from './0000_x.sql'` into the file's text at build time.
- **`metro.config.js`** adds `sql` to Metro's source extensions, so the
  bundler can see the files at all.

A migration is a *file on disk* at author time and has to be a *string inside
the bundle* at run time — there is no filesystem to read it from on a device.
Without both of these, migrations silently do not run, which is the worst
possible failure mode for the one mechanism protecting existing data.

`drizzle.config.ts` sets `driver: 'expo'`, which is what makes `drizzle-kit`
emit the `drizzle/migrations.js` bundle that `useMigrations` reads on device.

**Generating a new migration**, after editing `src/db/schema.ts`:

```bash
npx drizzle-kit generate
```

---

## 10 · Backup and restore

The only reason the data survives a broken phone. `src/db/backup.ts`.

**Export** runs `VACUUM INTO`, not a file copy. The database is open while the
app runs and SQLite keeps recent writes in a write-ahead log beside the main
file, so copying `greyfox.db` alone can miss the last thing you typed or catch
a torn page mid-write — and neither failure announces itself. `VACUUM INTO`
asks SQLite for a consistent, fully checkpointed copy. It goes to the cache
directory, then straight to the share sheet, so the app never holds two full
databases.

**Import** is three steps on purpose: pick a file, copy it to a staging
database and open it **read-only** to prove it really is a GreyFox database
(the tables the app needs are present), report how many entries, meals,
workouts and sessions are in it — and only then, once the user has agreed to
facts rather than a filename, move it into place.

This is where Zod was planned and turned out to be the wrong tool. A backup is
a binary SQLite file; a JSON schema validator cannot read one. Opening it as a
database and asking it questions also catches the case Zod never could: a file
that is perfectly valid SQLite but belongs to somebody else's app.

**Restoring requires a full restart, and that is not a rough edge to polish
away.** Every screen holds queries against a connection being closed, and
`useLiveQuery` subscribes to a file being replaced underneath it. Reopening in
place would leave half the app on the old database and half on the new one. The
app says so rather than pretending otherwise.

---

## 11 · The interface

### Navigation

`src/app/` is the route tree; the folder structure *is* the URL structure.
32 files: 24 screens, 7 layouts, and one redirect at `/` that sends you to
Today.

```
src/app/
├── _layout.tsx                    the gate: migrations → seed → draft → render
├── index.tsx                      redirects to /today
└── (tabs)/
    ├── _layout.tsx                the five tabs
    ├── today/     index · workout/index · workout/[exerciseId] · record/new · record/live
    ├── gym/       index · group/[groupId] · exercise/[id] · history/index · history/[date]
    ├── home/      index · day/[date]
    ├── cardio/    index · type/[typeId] · type/new
    └── settings/  index · general · backup · home · nutrition · foods-meals · graphs · gym · cardio
```

Each tab folder has its own `_layout.tsx` holding a `Stack`, so browsing into
an exercise pushes *within* that tab and the tab bar stays visible — which is
what the design shows on every screen.

Two decisions worth knowing:

**Tab folders are named, not route groups.** An earlier draft used `(today)`,
`(gym)` and so on. That collapses every tab's sub-routes onto the root, so
`(gym)/[groupId]`, `(cardio)/[typeId]` and `(today)/[date]` all resolved to
`/[param]` and collided.

**The tab bar is `TopTabs` pinned to the bottom**, from
`expo-router/js-top-tabs`. Bottom tabs mount one screen at a time and
cross-fade, so there is no such thing as being halfway between two — a swipe
could only fire a navigation once it ended. Top tabs lay the screens out side
by side in a pager, which is what makes a drag show two pages at once. All five
stay mounted (`lazy: false`): there is no network state to keep warm, so five
live screens cost little, and the alternative shows a blank panel for the first
frames of a swipe.

### Theme

`src/theme/index.ts` is the single source of every colour, space, radius, font
size, spring and duration. **Nothing else in the app should contain a raw hex
code or a magic padding number.** The app is dark-only, so there is one palette
rather than a light/dark pair.

Three colours carry three distinct meanings, and the split was deliberate:
purple is *active / in progress*, gold is *achieved*, blue is *today*. Before
the split, purple was doing all three jobs at once.

Springs rather than durations for anything interruptible: a timed animation
re-triggered halfway restarts and takes the full duration again, while a spring
simply retargets, carrying its velocity.

### Components

~85 files under `src/components/`, all exported through one barrel
(`src/components/index.ts`) so a screen imports from `@/components`. They are
grouped by where they belong: `layout/`, `ui/`, `charts/`, `today/`, `gym/`,
`food/`.

They are presentational. A component that needed to query would be a component
in the wrong layer.

### Charts

All on the Home tab, all built on `react-native-gifted-charts` over
`react-native-svg`, with the shared visual constants in `theme.chart`.

Each of the four Home sections keeps its **own** period cursor — hours, gym and
cardio are separate questions, and looking at March's training says nothing
about wanting to see March's sleep. A single shared control made scrolling
between them lose your place.

The charts pass `disableScroll`: gifted-charts renders its own horizontal
ScrollView by default, and several of those inside a vertical one swallow the
scroll gesture entirely.

---

## 12 · The pure layer

Everything in `src/lib/` is a pure function — inputs in, value out, no
database, no React, no imports from elsewhere in the app.

| File | What it owns |
|---|---|
| `dates.ts` | Week starts, weekday labels, date arithmetic, formatting. |
| `periods.ts` | What span of calendar a Day/Week/Month/Year view covers. |
| `period-data.ts` | Everything the Graphs tab draws for one period, and its totals. |
| `streak.ts` | Consecutive logged days, and `todayKey()`. |
| `format.ts` | Hours, kg, km, clocks, durations, pace, `parseNumber`. |
| `volume.ts` | `Σ reps × weight`, by measurement kind. |
| `targets.ts` | The 24-hour daily target budget. |
| `delta.ts` | "Versus last time", with polarity. |
| `records.ts` | Personal bests and milestones, always derived. |

This is a layer rather than a folder of helpers because **it is where being
wrong is silent.** An off-by-one week boundary makes every rollup wrong with no
error. A GPS filter 8% generous makes every run 8% long, and 5.4 km looks
perfectly plausible. Nothing throws.

That is not hypothetical here. A real bug shipped: period goals were computed
as `dailyTarget × bucket count` — but a bucket is a *category* in the day view
and a *month* in the year view, so an 8 h goal read as 64 h in one place and 96
in another. Week and month were right by coincidence. The fix was to make every
period start from the **dates** it covers: a total sums those dates and a goal
sums each date's own goal, so all four views are right by construction.
`periods.ts` now takes `today` as a parameter specifically so the next one can
be caught by a test.

Two more of the same species, both fixed the same way:

- `parseNumber` treats a **trailing dot as incomplete**. `Number('5.')` is `5`,
  so without that rule the field commits `5` the moment you type the dot, the
  dot vanishes under the cursor, and a decimal cannot be typed at all. That
  rule used to live in a private copy inside the Today screen, which meant an
  hours *value* and an hours *target* on the same screen disagreed about what
  `5.` meant.
- Target totals are capped at 24 h/day. A set of targets adding to 30 is not
  ambitious, it is arithmetic that cannot be satisfied, and a progress bar
  built on it can never fill.
- The Gym and Cardio totals on the Graphs tab are counted over the period's
  **dates**, not added up from its bars. In the day view every bar was an hour
  category carrying the same day, so a 45-minute session read as 2 h 15 m with
  three categories, and in the year view "sessions" counted months. The
  arithmetic now lives in `lib/period-data.ts`, where it is tested.

---

## 13 · Tests

```bash
npm test
```

Seven suites, run through Jest with the `jest-expo` preset:
`dates`, `periods`, `streak`, `format`, `targets`, `volume`, and `hours-sql`.

**They cover the silent arithmetic, and nothing else.** Date bucketing, period
spans (a year is 365 dates, not 12 buckets — the shape of the bug that
shipped), the 24-hour target budget, volume by measurement kind, streaks,
`parseNumber`, pace and its divide-by-zero guard, and the hours upsert.

`@testing-library/react-native` is deliberately not installed. Nothing here
tests a component: a form either works when you tap it or it doesn't, and that
is visible immediately. A wrong week boundary is not.

The SQL suite is the interesting one. `expo-sqlite` is a native module that
does not exist in Node, so the suite applies the **shipped migration** with
Node's own `node:sqlite` and mirrors the repository's statements against it. It
tests the schema and the algorithm — not that the repository file still
contains that algorithm. A comment carries that link, because the type system
cannot.

---

## 14 · Running and building

```bash
npm start              # Metro bundler; press a for Android
npm run android        # build and install the native app on the emulator/device
npm run lint           # expo lint
npm test               # jest
npx tsc --noEmit       # typecheck
npx drizzle-kit generate   # after editing src/db/schema.ts
```

The daily target is an **Android emulator** on the laptop. The Galaxy S25 comes
in at milestones, not in the daily loop.

Shipping is EAS, with three profiles already in `eas.json`:

```bash
eas build -p android --profile preview      # an APK to send to a phone
```

`development` builds a dev client, `preview` an internal APK, `production` an
app bundle for the Play Store. Android first, and that is sequencing rather
than a fork: installing your own Android build is free, while iOS needs an
Apple Developer account at $99/year for the App Store *and* for TestFlight —
without one a sideloaded build expires after seven days. Expo builds both from
the same source, so nothing is lost by waiting.

---

## 15 · What is not built

| | Status |
|---|---|
| **GPS route recording** | Deferred to v2. Cardio ships as a data screen — types, sessions, distances and durations all persist and chart. The live recording screen currently advances distance from a simulated steady pace; `cardio_track_points` exists and is empty. Bringing it back needs `expo-location`, a maps library, a background task with an Android foreground-service notification, a Google Maps key as an EAS secret, and a custom development build. |
| **iOS** | Untested. Same code, not yet run. |
| **Local reminders** | In scope, late. `expo-notifications` support has shifted across recent SDKs, so it is not the quick win it looks like. |
| **Heart rate** | Out. A phone cannot read a pulse; that needs a watch. |
| **Cloud sync, accounts, AI recommendations** | Out of v1. The schema is sync-*ready* — UUIDs, `updated_at`, soft deletes everywhere — because retrofitting those onto a database full of real rows is the expensive version of the same decision. |

Current state and what comes next: [`roadmap.md`](roadmap.md).

---

## 16 · Where to look for what

| If you want to… | Open |
|---|---|
| Change what a screen looks like | `src/app/(tabs)/<tab>/…` |
| Change what data a screen gets | `src/features/<domain>/index.ts` |
| Change a query or a write | `src/db/repositories/<domain>.ts` |
| Add or change a column | `src/db/schema.ts`, then `npx drizzle-kit generate` |
| Change a colour, spacing or font | `src/theme/index.ts` |
| Change a calculation | `src/lib/<thing>.ts` — and add a test |
| Change what a fresh install starts with | `src/db/seed.ts` |
| Understand a table | [`data-model.md`](data-model.md) |
| Find a screen by name | [`screens.md`](screens.md) |
