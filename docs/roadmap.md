# Roadmap — what is left, and why each piece comes when it does

The build order in [`docs/principles.md`](../docs/principles.md) says what to build. This says
where the work actually stands against it, and what each remaining step is
*for* — because the order is not arbitrary and the reasons are the part that
gets forgotten first.

Status is kept current as items land: **done** · **next** · **open** ·
**deferred** (waiting on something that has not been built yet).

---

## Where the project stands

The build order assumed **vertical slices** — hours' data *and* UI, then
nutrition's data *and* UI, each domain proving the whole pipeline before the
next began.

What actually happened is the opposite: the entire UI was built **horizontally**
across all five tabs first, on top of an in-memory store standing in for the
database. That is why almost every phase below is amber rather than green or
red, and why the numbering no longer describes what is left.

It was not a mistake. Building the UI first is what produced
[`src/features/*`](../src/features) — the seam every screen reads data through,
and the reason persistence can land without a single screen moving. But it does
mean one phase now blocks five.

| # | Phase | Status |
|---|---|---|
| 1 | Toolchain, Expo, expo-router, five tabs | **done** |
| 2 | Drizzle schema, first migration, first-run seed | **done** |
| 3 | Hours slice end to end | **done** — reads and writes SQLite |
| 4 | Backup export / import | screen exists, does nothing |
| 5 | Nutrition | **done** — SQLite, confirmed on device 2026-09-17 |
| 6 | Cardio | UI done · **GPS not started** |
| 7 | Gym | UI done · **media not started** |
| 8 | Settings | UI done throughout |
| 9 | iOS pass, store submission | **open** |

**34 screens · 78 components · 709 lines of mock store · 84 tests · 2 of 10 domains persisted.**

---

## 1 · Persistence — **in progress**, and the only true blocker

**What.** Install `expo-sqlite`, `drizzle-orm`, `drizzle-kit` and `expo-crypto`.
Build the schema from [`data-model.md`](data-model.md). Wire `useMigrations` on
launch. Write the first-run seed. Rewrite the bodies of the `features/*` hooks.
Delete `src/stores/app-data.ts`.

**Where it stands.** The packages are installed, the schema is 25 tables in
[`src/db/schema.ts`](../src/db/schema.ts), migration `0000` applies behind the
gate in `app/_layout.tsx`, the first-run seed runs behind the same gate, and
**hours are fully on SQLite** — categories, entries, archive and reorder, read
through `useLiveQuery` and written through
[`db/repositories/hours.ts`](../src/db/repositories/hours.ts). The hours half
of `app-data.ts` is deleted rather than merely unused.

**Nutrition followed on 2026-09-17**, and it needed migration `0001` first —
the schema had nowhere to keep the per-field values the meal entry sheet lets
you type. Fields, foods, recipes and meals are all rows now. **No screen under
`src/app/` imports the store any more**, which is the seam doing exactly what
it was built for.

**What remains** is the same move for todos, gym and cardio. The pattern is
proven twice over: a repository of queries and writes, a `features/*` module
whose signatures do not change, and a screen that does not know anything
happened.

**Confirmed on a device, 2026-09-17.** Values typed into the hours section on
the Android emulator survived a full app close and reopen, intact and correct.
That is the whole pipeline proven end to end — SQLite, Drizzle, `useLiveQuery`,
screen, device — and it is the thing neither the typechecker nor the SQL tests
could establish. Every remaining domain is repetition of a pattern that is now
known to work rather than believed to.

**Why it blocks everything.** The app forgets every keystroke when it closes —
not some data, all of it. Backup has nothing to back up. Tests have nothing
stable to assert against. Anyone who installs it gets a demo rather than a
tracker. Nothing else on this page is worth doing first.

**Why migrations go in before there is any data.** With a server, a bad schema
means dropping the dev database. Here the database is a file inside the app's
private storage on a phone you cannot reach — and there is one per person who
installed it. v1.2 must open a file that v1.0 wrote, on a real phone, full of
real days. There is no reset.

Right now that file does not exist anywhere in the world, so getting migrations
wrong costs a rebuild. The moment step 1 works, the cost is measured in your
own logged days. This is the only moment it is free.

**The rule that never bends:** never edit a migration that has shipped. A phone
that has already run `0001` records that it did; changing the file means that
phone skips the change and every new install runs something different. Always
add `0002`.

**Why no screen changes.** Every screen reads through `features/*`. Only the
hook bodies change — `useAppData(...)` becomes `useLiveQuery(db.select()...)`,
with the same name, the same return type and the same behaviour. That seam is
the whole reason the UI could be built first.

**Order within the step.** Hours first: categories → today's entries → one Home
chart. It is the thinnest complete slice, and once `SQLite → Drizzle → live
query → chart → device` works once, every other domain is repetition of a
pattern that already runs.

**Done when** the app is closed, reopened, and the day you logged is still
there — and `app-data.ts` is deleted rather than merely unused.

---

## 2 · Backup export / import

**What.** Zip the SQLite file and the media directory, hand it to the native
share sheet. Import restores it. Needs `expo-file-system` and **`zod`**.

**Why immediately after persistence, not "later".** The moment step 1 works you
start logging for real, and at that instant your phone becomes the only copy in
existence. This is also the only way data ever reaches a new phone, and the
only way it ever reaches a second device.

**Why `zod` specifically.** An imported backup file is the one genuinely
untrusted input this app has. Everything else originates inside it. A malformed
or hand-edited file must be refused, not half-applied.

**Done when** a backup taken on one install restores onto a fresh one with
every day, meal and workout intact.

---

## 3 · Gym media — **deferred** on persistence

**What.** `expo-file-system`, to copy picked files into permanent storage.

**Why it is not simply "add a picker".** The picker is already wired; the part
that is missing is the part that matters. It returns a **temporary** URI the OS
is free to purge, and the file must be copied into the app's document directory
before it can be relied on.

Then: store **only the filename**, never the absolute path. iOS changes the
app's container path between updates, so an absolute path silently breaks every
image the first time the app updates — months later, with no error. This is
trap #5 in `docs/principles.md` and it is unsolved.

**Done when** a photo attached to an exercise survives an app update.

---

## 4 · GPS cardio — the largest remaining feature

**What.** `expo-location`, a maps library, background tracking with an Android
foreground-service notification, and a Google Maps key injected as an EAS
secret — never committed, restricted by package name and SHA-1.

**Why it changes how the app is developed.** It is the only feature needing
background execution and runtime permissions, and those modules are not in Expo
Go. The day this starts is the day `npx expo start --go` stops working and a
**custom development build** becomes the daily loop.

**Why it needs the phone.** Two things cannot be done in an emulator: tuning
the accuracy filter against real coordinate drift, and confirming a recording
survives Samsung's background-process killing. The emulator can replay a GPX
route, which covers everything else.

**Still undecided:** whether a route is `cardio_track_points` rows or an encoded
polyline on the session. Rows are queryable and easy to append live; a polyline
is far smaller and simpler to back up. Settle it while writing the schema in
step 1, not here.

**Done when** a run recorded with the screen off produces a route that is still
there afterwards.

---

## 5 · Tests — **done**

**Done, 2026-09-17 — 83 tests across 7 suites.** `jest-expo` + `jest`, run with
`npm test`. `@testing-library/react-native` is deliberately *not* installed:
nothing here tests a component, and the guidance below is to cover the silent
arithmetic rather than chase coverage on forms.

Covered: date bucketing and week starts, period spans (a year is 365 dates, not
12 buckets — the shape of the bug that shipped), the 24-hour target budget and
its draft substitution, volume by measurement kind, streaks, `parseNumber`, pace
and its divide-by-zero guard, and the hours upsert against real SQLite.

The SQL suite applies the shipped migration with `node:sqlite` and mirrors the
repository's statements, because `expo-sqlite` is a native module that does not
exist in Node. It tests the schema and the algorithm, not that the repository
file still contains that algorithm — a comment carries that link, since the
type system cannot.

**Why here and not earlier.** Tests want something stable to assert against,
and until step 1 the data is regenerated on every launch.

**What to cover, and nothing else.** The places where being wrong is *silent*:
date bucketing, unit conversion, pace, GPS distance accumulation, and
upsert-on-`(category_id, entry_date)`. Nothing crashes when a week boundary is
off by one — every rollup is quietly wrong, forever, with no error.

This is not hypothetical. Exactly that bug shipped: period goals were computed
as `dailyTarget × bucket count`, and a bucket is a *category* in the day view
and a *month* in the year view, so an 8 h goal read as 64 h and as 96 h. It was
found by hand. `lib/periods.ts` takes `today` as a parameter specifically so
the next one can be found by a test.

Do not chase coverage on form components.

**Done when** the five pure-function areas above have tests and CI runs them.

---

## 6 · Ship

**What.** An app icon and splash screen — assets a web app never forces — then
`eas build -p android --profile preview`, which produces a URL to send people.
`eas.json` already carries that profile.

**Why Android first, and why it is sequencing rather than a fork.** Installing
your own Android build is free. iOS requires an Apple Developer account at
**$99/year** for the App Store *and* for TestFlight; without one a sideloaded
build expires after seven days. Expo builds both from the same source, so
nothing is lost by waiting until there is something worth the fee.

**Done when** it is installed on the Galaxy S25 and in daily use. That is the
bar `docs/principles.md` sets, and it is the right one.

---

## Decisions still open

| Question | Where it stands |
|---|---|
| **TanStack Query** | **Settled 2026-09-16 — not used.** The hooks are written on `useLiveQuery` alone. `docs/principles.md` is updated with the reasoning. Never installed, so there is nothing to remove. |
| **`date-fns`** | Not installed. `lib/dates.ts` and `lib/periods.ts` are hand-rolled, which `docs/principles.md` explicitly warns against for exactly the silent-failure reason above. Verified against 24 assertions by hand. Ratify or reverse. |
| **Route storage shape** | Rows vs. encoded polyline. Settle while writing the schema. |
| **Video capture scope** | Record in-app, or pick from library only. Library-only is much less work and probably enough. |
| **Forms** | `react-hook-form` was planned for ~10 forms; they are hand-rolled with `useState` and working. Probably leave them — but `zod` is still needed for step 2 regardless. |

---

## Deliberately not in v1

Heart rate (needs a watch), AI recommendations, cloud sync, accounts, push
notifications. Local reminders via `expo-notifications` are in scope but late —
Expo Go's notification support has shifted across recent SDKs, so this is not a
quick win and should not be scheduled as one.

The schema is nonetheless **sync-ready** — UUID primary keys, `updated_at` and
soft deletes on every table — because retrofitting those onto a database full
of real rows is the expensive version of the same decision.
