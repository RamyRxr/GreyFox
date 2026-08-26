# GreyFox — application architecture

How the app is organised: where state lives, how screens get data, what the routes are, and where files go.

Companion to [`data-model.md`](data-model.md), which covers the database. This document covers everything above it.

---

## The organising principle

The five tabs are not five equal sections. They have three distinct jobs, and almost every structural decision follows from this:

| Tab | Job | Writes? |
|---|---|---|
| **Today** | The write surface. Everything that logs *what happened today* happens here. | Yes — all of it |
| **Gym**, **Cardio** | Reference and history. The exercise library, the activity types, past records. | Configuration only |
| **Home** | Read-only analytics. Rollups and trends. | Never |
| **Settings** | Configuration. | Config only |

This is not an interpretation — it is what the prototype does. Checking which tab is highlighted on each of the 24 screens:

- Logging a gym set (`set-logger`) highlights **Today**, not Gym.
- Starting and running a cardio recording (`record-setup`, `record-live`) highlights **Today**, not Cardio.
- The Gym tab (`muscle-groups` → `exercise-list` → `exercise-detail`, plus `exercise-new`) only ever browses and edits the *library*.
- The Cardio tab (`cardio-types`, `cardio-type-detail`, `cardio-type-new`) only ever browses types and past records.

So the Gym tab is a **catalogue of exercises that exist**, and the Today tab is where you say **what you actually did**. Same for cardio. That separation is worth protecting, because it keeps the write paths in one place.

One consequence to decide later: `cardio-type-detail` has a "Start new record" button in the Cardio tab, which would jump the user into a Today-tab screen and move the tab highlight. That is slightly jarring. The alternative — making the live recording a full-screen modal above the tabs, which is what most run trackers do — contradicts the prototype, which draws the tab bar on `record-live`. Since `record-live` is being redrawn anyway (it needs a map and has a dead BPM tile), settle it then.

---

## State lives in exactly one of three places

The most common way an app like this rots is the same value existing in two places and the two disagreeing. So: every piece of state gets exactly one home, and the homes are chosen by *how the value behaves*, not by which screen needs it.

### 1. Persistent domain data → SQLite, read through `useLiveQuery`

Anything that must survive the app closing. Hours, nutrition, exercises, workouts, sets, cardio sessions, settings.

Drizzle's `useLiveQuery` subscribes a component to a query and re-runs it whenever the underlying tables change. Two screens showing today's hours both update the moment either one writes — with no event bus, no manual refresh, and no invalidation to remember.

This works because there is **no network**. There is no loading state worth modelling, no retry, no offline mode, no stale-while-revalidate. A read is a synchronous-ish local query measured in fractions of a millisecond.

### 2. Ephemeral UI state → Zustand

State with no home in the database, or that changes too fast to round-trip through it:

- The gym **rest timer** — must keep counting while the user navigates to another tab.
- **Edit mode** on the Today screen (`today-edit` is not a route; it is `today` with a flag flipped).
- The **live cardio recording** — elapsed seconds, current position, running distance. See the GPS section below.
- Chart period selection (Week / Month / Year) *while browsing*, distinct from the saved default in settings.

### 3. Route state → Expo Router

Which tab, which screen, which record id. Never copy this into Zustand. The router already owns it, and a second copy will drift.

> **The rule:** before adding state anywhere, ask which of the three it is. If it must survive a restart it is (1). If it dies with the screen or the session it is (2). If it is "where am I" it is (3). Something that seems to be two of them is usually one thing plus a derived value — derive it.

---

## On TanStack Query

`docs/principles.md` records TanStack Query as your call, with the overlap already flagged as a known risk. Having now designed the read path, here is the honest assessment, and then it stays your decision.

**Recommendation: leave it out of v1.**

TanStack Query is excellent, and every one of the problems it solves is a *network* problem — deduplicating in-flight requests, caching across unmounts so you don't refetch, background revalidation, retry with backoff, offline queues. Remove the network and the list is empty.

The concrete risk of keeping both is not theoretical. `useLiveQuery` re-reads from SQLite when a table changes; TanStack holds its own cached snapshot until something invalidates it. Two components showing "hours logged today", one through each, will disagree after a write until the right query key is invalidated by hand — and the failure is silent and intermittent, which is the worst kind. Avoiding that means writing invalidation code whose only purpose is keeping a redundant cache in step with the real one.

The reversal is cheap and stays cheap: if a specific query turns out to be genuinely slow — the Year view aggregating 365 days is the plausible candidate — TanStack can be added *for that query* later, as a contained change. Adding both from day one and then untangling them is not contained.

**If you'd rather keep it**, that's a legitimate call and the way to make it safe is a hard rule: **`useLiveQuery` owns every read; TanStack owns nothing that `useLiveQuery` also reads.** Two systems, one of them authoritative, no overlap. What must not happen is both being a source of truth for the same value.

---

## The repository seam

**This is the piece that makes the UI-first plan safe**, so it matters more than it looks.

The plan is to build ~19 screens against fake data before the database exists. The classic way that fails is screens getting written against invented data shapes, and half of them needing a rewrite when real data arrives. The fix is that screens never learn where their data came from.

Every screen gets its data from a **hook**, and only from a hook:

```ts
// src/features/hours/useHourCategories.ts
export function useHourCategories(): HourCategory[]

// src/features/hours/useUpsertHourEntry.ts
export function useUpsertHourEntry(): (categoryId: string, date: string, hours: number) => Promise<void>
```

During the UI pass those hooks read `src/stores/app-data.ts`, an in-memory
Zustand store seeded from `src/mocks/`. Later they wrap `useLiveQuery` and
Drizzle. **The screen does not change.**

The store is the stand-in for the database, and it is what makes the UI pass
genuinely interactive rather than a set of pictures: typing into a cell, adding
a category, archiving a field and reordering muscle groups all work today. The
one behaviour that changes when SQLite lands is that the data survives a
restart.

The rule is enforced, not aspirational: no file under `src/app/` imports
`@/mocks` or `@/stores` — every screen goes through `src/features/*`. The type `HourCategory` is written now, from `data-model.md`, and is still true afterwards — which is exactly why the schema had to come first.

The rule that keeps the seam intact, and it is worth enforcing with a lint rule:

> A file under `src/app/` or `src/components/` may **never** import `drizzle-orm`, `expo-sqlite`, or anything under `src/db/`. It talks to `src/features/*` hooks and nothing else.

Hooks are the seam rather than query builders, deliberately — returning a Drizzle query object from a repository would leak the ORM into the component and defeat the whole thing.

---

## Pure functions get their own layer

Everything in `src/lib/` is a pure function: inputs in, value out, no database, no React, no imports from anywhere else in the app.

```
src/lib/
  dates.ts        week/month/year bucketing, start-of-week, formatting
  volume.ts       Σ reps × weight, with measurement_kind rules
  pace.ts         duration ÷ distance, formatting as min/km
  streak.ts       consecutive-day run
  geo.ts          haversine distance, accuracy filtering, speed smoothing
```

These exist as a layer because they are **where being wrong is silent**. An off-by-one week boundary makes every rollup wrong with no error. A GPS filter that is 8% generous makes every run 8% long, and 5.4 km looks perfectly plausible. Nothing throws.

So this is also where the tests are, and effectively the only place they need to be. Don't chase coverage on form components; do cover every function in this folder.

---

## The GPS recording, specifically

The one part of the app that does not fit the normal read/write pattern, and the one worth designing rather than discovering.

A position fix arrives roughly once a second. Three things must be true at once: the UI updates smoothly, a crash loses almost nothing, and nothing thrashes.

```
   expo-location background task
              │  one fix ≈ every second
              ▼
   ┌──────────────────────┐
   │  filter (lib/geo.ts) │   reject accuracy > ~25 m
   │                      │   reject implausible speed jumps
   └──────────┬───────────┘
              │  accepted fix
       ┌──────┴───────┐
       ▼              ▼
  Zustand store   SQLite append
  (drives UI)     (durability only)
       │              │
       ▼              ▼
  map polyline,   cardio_track_points
  distance,       + cardio_sessions totals
  pace, clock       flushed every ~10 s
```

Three deliberate choices in that picture:

**Zustand drives the screen, not the database.** If the map polyline and the distance readout came from a `useLiveQuery` on `cardio_track_points`, every component touching that table would re-run once per second for the length of the run. The table is a write-only durability log while recording; it becomes a normal read path only after the session is finished.

**SQLite is the crash insurance.** Session totals flush every ~10 seconds, so an OS kill costs at most ten seconds — not the whole run. This is why `cardio_sessions` carries `status` and `started_at`: on launch the app looks for a session still marked `recording` and offers to resume it. Samsung is aggressive about killing background processes, so this is a real scenario, not a defensive fantasy.

**Filtering happens before anything is stored.** Raw GPS wanders several metres while standing still, and naively summing every fix inflates distance. The filter belongs in `lib/geo.ts` where it can be tested against a recorded track — and it is the one thing the emulator cannot validate, because replayed coordinates have no jitter. That calibration is a phone task.

---

## Routes

Every screen in the prototype shows the tab bar, including the deep ones — so nothing lives outside the tabs. Each tab is its own stack, and sub-screens nest inside the tab they belong to.

```
src/app/
├── _layout.tsx                     migrations gate → seed → theme → stores
├── index.tsx                       redirects to /today
└── (tabs)/
    ├── _layout.tsx                 Today · Gym · Home · Cardio · Settings
    │
    ├── today/                      the write surface
    │   ├── index.tsx               today          (+ today-edit, a flag)
    │   ├── backfill/[date].tsx     log-past-day
    │   ├── workout/
    │   │   ├── index.tsx           workout-empty / workout-active
    │   │   └── [exerciseId].tsx    set-logger
    │   └── record/
    │       ├── new.tsx             record-setup
    │       └── live.tsx            record-live
    │
    ├── gym/                        the exercise library
    │   ├── index.tsx               muscle-groups
    │   ├── group/[groupId].tsx     exercise-list
    │   └── exercise/
    │       ├── new.tsx             exercise-new
    │       └── [id].tsx            exercise-detail
    │
    ├── home/                       read-only analytics
    │   ├── index.tsx               home
    │   ├── hours.tsx               stats-hours
    │   ├── gym.tsx                 stats-gym
    │   ├── cardio.tsx              stats-cardio
    │   └── day/[date].tsx          day-details
    │
    ├── cardio/                     activity types and history
    │   ├── index.tsx               cardio-types
    │   └── type/
    │       ├── new.tsx             cardio-type-new
    │       └── [typeId].tsx        cardio-type-detail
    │
    └── settings/
        ├── index.tsx               settings
        ├── general.tsx             settings-general
        ├── gym.tsx                 settings-gym
        ├── cardio.tsx              settings-cardio
        ├── home.tsx                settings-home
        ├── food.tsx                settings-food        (added)
        ├── meals.tsx               settings-meals       (added)
        └── backup.tsx              settings-backup      (added)
```

Notes:

- **Tab folders are named, not route groups.** An earlier draft used `(today)`, `(gym)` and so on. That collapses every tab's sub-routes onto the root, so `(gym)/[groupId]`, `(cardio)/[typeId]` and `(today)/[date]` all resolved to `/[param]` and collided — as did `/gym` and `/cardio`, which existed in two groups each. Named folders give every screen a unique, readable path.
- **`today-edit` is not a route.** It is `today` with an edit flag. Making it a route would duplicate the screen.
- **The root layout is a gate.** Pending migrations apply before anything renders; the first-run seed follows if `settings.seeded_at` is null. Nothing else may run before both finish, or a screen will query a table that does not exist yet.
- **Cardio logging lives under `(today)`**, matching the prototype's tab highlighting and the principle at the top of this document.

---

## Folder structure

```
GreyFox/
├── src/
│   ├── app/                  routes only — thin files, layout and composition
│   │                         no queries, no business logic
│   ├── components/           shared presentational components
│   │                         ScreenHeader, Card, StatTile, SegmentedControl…
│   ├── features/             one folder per domain, the app's real substance
│   │   ├── hours/            hooks + domain-specific components
│   │   ├── nutrition/
│   │   ├── gym/
│   │   ├── cardio/
│   │   ├── home/
│   │   └── settings/
│   ├── db/
│   │   ├── schema.ts         Drizzle table definitions
│   │   ├── client.ts         database handle + migration runner
│   │   ├── migrations/       generated, versioned, NEVER edited once shipped
│   │   └── repositories/     the only files that touch Drizzle
│   ├── lib/                  pure functions + their tests
│   ├── stores/               Zustand: restTimer, recording, editMode
│   ├── theme/                tokens from the design — colors, spacing, type
│   ├── types/                domain types, written from data-model.md
│   └── mocks/                fake data for the UI pass; deleted afterward
├── assets/                   icon, splash, fonts
├── design/                   the prototype and its exports
└── docs/                     this file, data-model.md
```

Two things worth saying about it:

**`src/app/` stays thin.** A route file composes components and calls a hook. The moment it contains a query or a calculation, that belongs in `features/` or `lib/` instead. This is what keeps route files readable and testable.

**`features/` is organised by domain, not by type.** Not `hooks/`, `components/`, `utils/` at the top level — everything about hours lives together. The reason is concrete: the domains are genuinely independent, and when you are working on cardio you want every cardio file in one place, not scattered across five type-named folders.

`src/mocks/` is temporary by design. It exists for the UI pass and gets deleted when the repositories become real — and if the seam held, deleting it should require no changes to any screen. That is the test of whether this worked.

---

## How data flows — one concrete example

Logging 7.5 hours of sleep, end to end:

1. `src/app/(tabs)/today/index.tsx` renders. It calls `useHourCategories()` and `useTodayHourEntries()` from `src/features/hours/`, and knows nothing else.
2. Those hooks run `useLiveQuery` against Drizzle queries defined in `src/db/repositories/hours.ts`.
3. The user types into the Sleep cell. The screen calls `upsertHourEntry(sleepId, '2026-08-22', 7.5)`.
4. The repository writes one row, upserting on `(category_id, entry_date)` — the partial unique index makes this exact rather than a read-then-write.
5. `expo-sqlite` fires a change notification. **Every** `useLiveQuery` touching `hour_entries` re-runs.
6. The Today screen shows 7.5. The Home hours chart, if mounted, already has the new point. The streak recomputes. No invalidation was written anywhere.

Step 6 is the argument for the whole read model, and it is also what a second cache would put at risk.

---

## Open architectural questions

1. **Charts.** `react-native-gifted-charts` has not been proven against `stats-hours` — four overlaid series plus a goal line plus tap-a-point-to-navigate. That is a spike, and the cheapest moment to switch libraries is before the chart screens are built.
2. **Recording screen placement.** Inside the Today stack as the prototype shows, or a full-screen modal above the tabs. Settle when `record-live` is redrawn.
3. **Design tokens.** `src/theme/` cannot be written until the real values behind `--color-accent`, `--color-bg` and the neutral ramp are available; the `_ds` files never came across with the prototype.
4. **TanStack Query.** Recommended out; your call.
