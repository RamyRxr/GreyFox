# GreyFox — application architecture

How the app is organised: where state lives, how screens get data, what the
routes are, and where files go — and why each of those is the way it is.

Companion to [`data-model.md`](data-model.md), which covers the database, and
[`project-structure.md`](project-structure.md), which describes every file.
This one is the ideas between them. Up to date as of 2026-10-14.

---

## The organising principle

The five tabs are not five equal sections. They have three jobs, and most
structural decisions follow from that:

| Tab | Job | Writes? |
|---|---|---|
| **Today** | The write surface. Everything that records *what happened* happens here. | Yes — all of it |
| **Gym**, **Cardio** | Reference and history: the exercise library, the activities, past sessions. | The library and its configuration |
| **Graphs** | Read-only trends. | Never |
| **Settings** | Configuration. | Configuration only |

Logging a gym set happens under Today (`workout`, `set-logger`), even though
the exercise lives in the Gym tab. Starting a run happens under Today
(`today-cardio`), even though the activity lives in the Cardio tab. The Gym tab
is a **catalogue of what exists**; Today is where you say **what you did**.
Keeping that apart keeps every write path in one place.

The live run is the one thing that floats above the tabs: it is a **window**
(`LiveWindow`), not a route, so it can be closed and reopened from anywhere
while the session keeps recording. Its × closes the window, never the run.
That settled a question this document used to leave open — a full-screen
recording page inside the Today stack would have moved the tab highlight every
time a run was opened from the Cardio tab.

---

## State lives in exactly one of three places

The commonest way an app like this rots is one value living in two places and
the two disagreeing. So every piece of state has one home, chosen by how the
value *behaves*:

### 1. Persistent domain data → SQLite, read through `useRows`

Anything that must survive the app closing: hours, nutrition, foods, meals,
exercises, workouts, sets, cardio sessions and their routes, body weights,
to-dos, pins, settings.

`useRows` (`src/db/live.ts`) is Drizzle's `useLiveQuery` with its two silent
failures closed: it rethrows a failed query instead of showing an empty list,
and it makes the caller pass the query's dependencies. A component that reads
through it re-runs whenever its table changes — two screens showing today's
hours both update the moment either writes, with no event bus, no refresh and
no invalidation.

That works because there is **no network**: no loading state worth modelling,
no retry, no stale-while-revalidate. A read is a local query measured in
fractions of a millisecond.

### 2. State with no home in the database → Zustand

Four stores, each with a reason it is not rows:

| Store | Holds | Why not the database |
|---|---|---|
| `stores/rest-timer.ts` | The gym rest timer | It must keep counting while you change tabs; the root layout owns its interval. |
| `stores/workout.ts` | The workout in progress | Half-typed numbers (`'77.'`) are not data. Parked whole in `workout_draft` so a killed app keeps it, and written as rows only at Finish. |
| `stores/exercise-draft.ts` | An exercise begun and not finished | Same reason — a form half filled in. |
| `stores/cardio-recording.ts` | The run being recorded: clock, distance, the live route | It changes every second; the database is its durability log, not its read path (see below). |

### 3. Route state → Expo Router

Which tab, which screen, which id. Never copied into a store; the router owns
it and a second copy drifts.

> **The rule:** if it must survive a restart it is (1). If it dies with the
> screen or the session it is (2). If it is "where am I" it is (3). Something
> that seems to be two of them is usually one thing plus a derived value —
> derive it.

---

## No TanStack Query

Settled 2026-09-16. Every problem TanStack Query solves is a *network* problem —
deduplicating requests, background revalidation, retry, offline queues. Remove
the network and the list is empty. Worse, it would hold a second cache beside
the database, and two components showing "hours logged today" through
different caches would disagree after a write, silently. If one query ever
turns out to be genuinely slow, a cache can be added for that query alone.

---

## The seam: screens talk to hooks

Every screen gets its data from a **hook** in `src/features/<domain>/`, and
those hooks are the only things that reach the repositories in
`src/db/repositories/` — the only files that touch Drizzle.

```ts
// a screen
const categories = useHourCategories();
const setHours = useSetHourEntry();
```

That seam is what made the build order safe: the whole interface was first
built against an in-memory store standing in for a database, and when SQLite
arrived only the *bodies* of the hooks changed. Not one screen moved; the mock
store was then deleted.

Two route files reach into `src/db/` directly, both deliberately: the root
layout, which runs the migrations, and the Backup screen, which exports,
restores and erases the database file itself. Everything else goes through a
feature hook.

**Reads are builders, writes are functions.** A repository's read returns the
*unexecuted* query, so `useRows` can run it again when the table changes; a
write is an ordinary synchronous call, wrapped in `guard()` (`src/db/write.ts`)
so a failed write is said out loud instead of escaping an event handler as a
crash.

---

## Pure functions get their own layer

Everything in `src/lib/` is a pure function — inputs in, value out, no React,
no database, no imports from elsewhere in the app — and every file has tests.

It is a layer because **this is where being wrong is silent.** An off-by-one
week boundary makes every rollup wrong with no error; a GPS filter 8 %
generous makes every run 8 % long, and 5.4 km looks perfectly plausible.

| Area | Files |
|---|---|
| Dates and periods | `dates`, `periods`, `period-data`, `streak` |
| Hours and nutrition | `day-hours`, `targets`, `target-history`, `meals`, `portions`, `food-picking`, `split-bar` |
| Gym | `sets`, `draft-sets`, `records`, `volume`, `templates`, `muscles` |
| Cardio | `gps`, `cardio-series`, `cardio-clock`, `cardio-energy`, `cardio-target`, `cardio-stats`, `cardio-alerts` |
| The starting library | `library-import`, `library-media` |
| Files and backup | `backup-files`, `media-files`, `erase` |
| Everything else | `format`, `delta`, `search`, `body`, `reminder`, `document` |

---

## The GPS recording

The one part of the app that does not fit the normal read/write pattern.

```
   expo-location, through a TaskManager task      (a foreground service, so it
   ── a batch of fixes, roughly every 2 s or 5 m    keeps going with the screen off)
              │
              ▼
   ┌──────────────────────────────────┐
   │ acceptFix  (lib/cardio-series)   │  drops a fix less accurate than 30 m
   │   over the filters in lib/gps    │  or faster than 12 m/s, counts a step
   │                                  │  under 5 m as standing still, and never
   │                                  │  measures across a pause
   └──────────┬───────────────────────┘
              │ accepted fix
       ┌──────┴────────┐
       ▼               ▼
  Zustand store     SQLite append          (features/cardio/recorder.ts)
  (drives the       cardio_track_points:
   live window)     every 10 points or 15 s;
                    the session's totals every 15 s
```

**The store drives the screen, not the database.** If the live map and
distance came from a live query on `cardio_track_points`, every component
touching that table would re-run every second for the length of the run. The
table is a write-only durability log while recording; it becomes a read path
once the session is finished.

**SQLite is the crash insurance.** The session row is written at Start, the
route is appended as it arrives, and the totals are checkpointed. A killed app
loses at most the unflushed tail; the next launch finds the open row and puts
the session back **paused** — whether you kept moving while it was dead is not
something it can know.

**The same rule measures it live and afterwards.** `acceptFix` accumulates the
distance while recording and rebuilds it from the saved points later, so the
two can never disagree. If the location service is refused, a foreground
watcher stands in and the live window says the screen has to stay on.

**Alerts are delivered, not decided, here.** What an alert says is
`lib/cardio-alerts.ts`; `features/cardio/announcer.ts` posts it as a
notification and reads it aloud. A duration target is *scheduled* for the
moment it will be reached, because standing still produces no fixes and so no
code runs to notice.

---

## Starting up

```
  import of src/db/client.ts
    ├─ finishPendingErase()          a "Delete all data" that did not finish
    ├─ recoverInterruptedRestore()   a restore the app was killed in
    └─ open greyfox.db
  src/app/_layout.tsx — nothing renders until these are done
    ├─ migrations                    useMigrations: the ones this phone has not run
    ├─ first-run seed                guarded by settings.seeded_at
    │    └─ the starting library     once per library_version (db/library.ts)
    ├─ a parked workout              put back from workout_draft
    └─ then: a recording to recover, old food photos to adopt, the reminder to re-sync
```

A screen mounted any earlier would query a table that does not exist yet, or
read empty tables as "nothing logged" — which looks exactly like a working app
and reports nothing wrong. A migration that fails is shown, never swallowed.

---

## Routes

Nothing lives outside the tabs: each tab is its own stack, so browsing into
something keeps the tab bar. [`screens.md`](screens.md) names every screen.

```
src/app/
├── _layout.tsx                 the gate above, then the theme and the tabs
├── index.tsx                   redirects to /today
└── (tabs)/
    ├── _layout.tsx             Today · Gym · Graphs · Cardio · Settings
    ├── today/                  index · workout/index · workout/[exerciseId] ·
    │                           exercise/[id] · cardio
    ├── gym/                    index · group/[groupId] · exercise/[id]/index ·
    │                           history/index · history/[date]
    ├── home/                   index (the Graphs tab) · day/[date]
    ├── cardio/                 index · type/[typeId] · type/new
    └── settings/               index · general · backup · about · privacy ·
                                licences · home · nutrition · foods-meals ·
                                graphs · gym · cardio
```

- **Tab folders are named, not route groups.** `(today)`, `(gym)` and so on
  collapsed every tab's sub-routes onto the root, so `(gym)/[groupId]` and
  `(cardio)/[typeId]` both resolved to `/[param]` and collided.
- **The tab bar is a pager pinned to the bottom** (`expo-router/js-top-tabs`),
  which is what lets a swipe show two tabs at once. All five stay mounted.
- **Much is a window, not a route** — starting a run, the live run, editing a
  food, picking exercises. A window slides up over where you are and goes
  back to it.

---

## Folder structure

```
GreyFox/
├── src/
│   ├── app/            routes — thin: compose components, call hooks
│   ├── components/     presentational pieces, one barrel (@/components):
│   │                   layout/ ui/ charts/ today/ gym/ food/ cardio/ graphs/
│   ├── features/       one folder per domain — the hooks screens call:
│   │                   hours nutrition gym cardio body todos pins days home
│   │                   settings editing media native
│   ├── db/             schema, client, repositories/, seed, the starting
│   │                   library, backup and erase
│   ├── lib/            pure functions, each with tests
│   ├── stores/         the four Zustand stores
│   ├── theme/          tokens (both palettes), the provider, makeStyles
│   └── types/          domain types
├── drizzle/            the migrations — committed, never edited once shipped
├── db/                 the starting library's sources
├── scripts/            make-library, make-licences, make-icons, make-logo-cutout,
│                       check-theme, make-test-data
├── assets/             icons and the splash
└── docs/
```

**`src/app/` stays thin.** A route file composes components and calls hooks.
The moment it holds a query or a calculation, that belongs in `features/` or
`lib/`.

**`features/` is by domain, not by type** — no top-level `hooks/` or `utils/`.
When you work on cardio, every cardio file is in one place.

---

## How data flows — one example

Logging 7.5 hours of sleep:

1. `today/index.tsx` renders `HoursPanel`, whose hook (`useHoursPanel`) calls
   `useHourCategories()` and `useHourEntries(date)` from `src/features/hours/`.
2. Those run `useRows` over queries built in `src/db/repositories/hours.ts`.
3. Typing into the Sleep cell calls `useSetHourEntry()`'s function, which runs
   the repository's `setHourEntry(sleepId, '2026-10-14', 7.5)`.
4. The repository revives a cleared row, updates the live one, or inserts —
   the partial unique index on `(category_id, entry_date)` makes "one value
   per day" a fact of the storage, not a promise of the code.
5. `expo-sqlite` reports the change. **Every** live query on `hour_entries`
   re-runs.
6. Today shows 7.5, the Graphs chart already has the point, the streak
   recomputes. No invalidation was written anywhere.

Step 6 is the argument for the whole read model, and what a second cache
would put at risk.

---

## Settled, and still open

**Settled** — each of these was an open question here once:

- **Charts:** `react-native-gifted-charts`, proven on Graphs and in cardio's
  details and activity windows.
- **Where the recording lives:** a window over the tabs.
- **Design tokens:** both palettes, measured, in `src/theme/tokens.ts`; see
  [`theming.md`](theming.md).
- **TanStack Query:** out.
- **Maps:** MapLibre over OpenFreeMap tiles — no API key, no account.

**Open:**

- **iOS.** The same code, never run. It waits for the Apple developer fee.
