# Roadmap — what is left, and why each piece comes when it does

The original build order said what to build. This says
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
| 4 | Backup export / import | **done** — a full restore, food photos included, run on the emulator 2026-10-02 |
| 5 | Nutrition | **done** — SQLite, confirmed on device 2026-09-17 |
| 6 | Cardio | **built** — recorder, GPS, screens, calories, run alerts (2026-09-25) · **awaiting the walk on the phone** |
| 7 | Gym | **done** — SQLite · media stored permanently |
| 8 | Settings | **done** — SQLite · daily log reminder (2026-10-02) |
| 9 | First preview APK | **next** — the config is ready; see [Ship](#6--ship) |
| 10 | iOS pass, store submission | **open** |

**24 screens · 31 tables · 14 migrations · 0 lines of mock store · 680 tests in 36 suites · 10 of 10 domains persisted · lint 0.** (Counted 2026-10-02.)

---

## 1 · Persistence — **done**

**What.** Install `expo-sqlite`, `drizzle-orm`, `drizzle-kit` and `expo-crypto`.
Build the schema from [`data-model.md`](data-model.md). Wire `useMigrations` on
launch. Write the first-run seed. Rewrite the bodies of the `features/*` hooks.
Delete `src/stores/app-data.ts`.

**Done, 2026-09-17.** All ten domains read and write SQLite through seven
repositories. `src/stores/app-data.ts` is **deleted**, not merely unused, and
`src/mocks/` is gone with it — which is exactly how this step defined "done".

What is left in `src/stores/` is two files that genuinely are client state: the
rest timer, and the workout in progress. The second is a deliberate line rather
than an omission — a draft set is `{ reps: '8', weightKg: '77.' }`, half-typed
text, and a half-typed number is not data. It becomes rows the moment the
session is finished.

That line used to cost something: kill the app mid-session and the sets logged
so far were gone. **Closed in `0003`** — the session is parked in
`workout_draft` on every change and restored at launch, keeping the half-typed
text as typed, which persisting only completed sets would not.

Four migrations shipped: `0000` the schema, `0001` `meal_values`, `0002` `pins`
and `cardio_sessions.title`, `0003` `workout_draft`. The middle two existed
because the UI had grown past the document — both found by reading what the
screens actually do.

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

## 2 · Backup export / import — **done**

**Done, 2026-09-17.** Export writes a consistent copy with `VACUUM INTO` — not
a file copy, which can miss the last write or catch a torn page while the
database is open — and hands it to the share sheet. Import picks a file, opens
it read-only to prove it really is a GreyFox database, reports what is in it,
and only then replaces the live one.

**No zip, and no `zod`.** Both were planned and both were wrong once the work
was in front of it. There was nothing to zip at first: media files were not on
disk until the gym-media step landed, so a backup was the database alone.
**Media ride along since 2026-09-26** — not in a zip but inside the exported
copy itself, in a `backup_media` table written a megabyte at a time and
unpacked on restore (`db/backup-media.ts`), so the share sheet still carries
one file. The export also records its date, which Settings shows. And a
backup is a *binary SQLite file*, which a JSON schema validator cannot read —
what actually establishes a file is a GreyFox backup is opening it as a
database and asking, which also catches the case `zod` never could: a file that
is valid SQLite but belongs to somebody else's app.

**Restoring requires a full restart, and that is not a rough edge to polish
away.** Every screen holds queries against a connection that is being closed,
and `useLiveQuery` subscribes to a file being replaced underneath it. Reopening
in place would leave half the app on the old database and half on the new one.
The app says so rather than pretending otherwise.

**Why immediately after persistence, not "later".** The moment step 1 works you
start logging for real, and at that instant your phone becomes the only copy in
existence. This is also the only way data ever reaches a new phone, and the
only way it ever reaches a second device.

**Why `zod` specifically.** An imported backup file is the one genuinely
untrusted input this app has. Everything else originates inside it. A malformed
or hand-edited file must be refused, not half-applied.

**Done when** a backup taken on one install restores onto a fresh one with
every day, meal and workout intact. **Run on the emulator, 2026-10-02:** a
backup made before the reminder columns existed restored over a live database,
its food photos were written back out, and the next launch migrated it.

---

## 3 · Gym media — **done**

**Done, 2026-09-17.** A picked file is copied into `exercise-media/` inside the
app's document directory and **only its name** is written to the row; the full
path is rebuilt at render time. Removing an attachment deletes the file with
it, since there is no undo on media and nothing would ever point at it again.

That closes trap 5. What the picker returns is a temporary URI the OS may purge
as soon as it closes — and on Android often a `content://` URI that means
nothing to a later launch — so storing it would have looked fine until the day
it did not. Storing an absolute path would have broken every image the first
time iOS moved the app's container, months later, with no error.

**Why it is not simply "add a picker".** The picker is already wired; the part
that is missing is the part that matters. It returns a **temporary** URI the OS
is free to purge, and the file must be copied into the app's document directory
before it can be relied on.

Then: store **only the filename**, never the absolute path. iOS changes the
app's container path between updates, so an absolute path silently breaks every
image the first time the app updates — months later, with no error. This is
trap 5 in [`principles.md`](principles.md).

**Done when** a photo attached to an exercise survives an app update.

**Food photos joined it on 2026-10-02.** They had been storing the picker's
temporary path itself — exactly the trap this section describes — so a food's
photo could vanish and no backup carried it. They now copy into
`food-images/` the same way, through the same helpers (`db/media-files.ts`),
and the launch copies in any old path whose file is still there.

---

## 4 · GPS cardio — **built, awaiting the device check** (2026-09-25)

The deferral of 2026-09-17 ended on 2026-09-23 ("i need the cardio to be fully
done before release version 1"). Recording landed then; on 2026-09-25 cardio
was rebuilt around it.

**What exists.**
- A recorder that outlives its window. The session is in a store, and moving
  time is read from timestamps.
- Location as a foreground service through a TaskManager task, so fixes keep
  arriving with the screen off. It needs only the "while using the app"
  permission.
- The session row is written at Start and the route is appended as it comes
  in, so a killed app loses seconds, not the run.
- A MET calorie model per kind of activity, and the week strip.
- The Today and Cardio screens, the live, summary, details, activity and
  All Sessions windows, and the route carousel.

MapLibre on OpenFreeMap tiles, so still **no key and no secret**. The route
question is settled: rows (`cardio_track_points`), with `moving_seconds` and
`segment` added in `0010`.

**The development build of 2026-09-26 carries all of it.** The first
recording crashed an older build: `expo-task-manager` schedules a persisted
JobScheduler job for each batch of fixes, and Android refuses one from an app
without `RECEIVE_BOOT_COMPLETED`. That permission, `expo-notifications` with
`POST_NOTIFICATIONS` and `expo-speech` (the run alerts) are all native, which
is why they needed that build.

**No background-location permission** (removed 2026-10-02). Recording runs as
a location foreground service, which `expo-location` starts without it, so
declaring it only made the phone offer "Allow all the time".

**Why it still needs the phone.** Three things cannot be proven in Node:
- whether Samsung keeps the foreground service alive through ten locked
  minutes;
- how the accuracy filter behaves on real drift;
- whether a MapLibre view inside a native Modal, and inside the pager, draws
  and clips correctly.

**Run alerts** landed with it: each kilometre and "Target reached", heard
with the screen off, and a duration target scheduled for its moment rather
than waiting on a fix.

**Done when** a real walk records a route with the screen locked part-way,
survives the window being closed and reopened, pauses and resumes without a
line across the pause, and its summary, charts and carousel read right in
light and dark mode.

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

**What.** `npx eas-cli build -p android --profile preview`, which produces a
URL to send people. `eas.json` carries that profile, ready:

- each preview build numbers itself one higher (`autoIncrement`), so a new
  APK always installs over the last one and keeps its data;
- the build listens on the `preview` **update channel** — a JavaScript-only
  fix published with `eas update --channel preview` reaches every installed
  copy at its next launch, with no new APK (README → "Shipping a fix");
- check the APK's signing certificate before sharing it: every EAS build is
  signed with the same key, and that is what lets one install over another.

The app icon and splash screen — assets a web app never forces — are **done**
(2026-09-26): drawn from the header's fox by `scripts/make-icons.mjs`, so the
mark has one source. They are native assets, so they appear with the next
build.

**Why Android first, and why it is sequencing rather than a fork.** Installing
your own Android build is free. iOS requires an Apple Developer account at
**$99/year** for the App Store *and* for TestFlight; without one a sideloaded
build expires after seven days. Expo builds both from the same source, so
nothing is lost by waiting until there is something worth the fee.

**Done when** it is installed on the Galaxy S25 and in daily use. That is the
bar [`principles.md`](principles.md#done-means) sets, and it is the right one.

---

## Decisions still open

| Question | Where it stands |
|---|---|
| **TanStack Query** | **Settled 2026-09-16 — not used.** The hooks are written on `useLiveQuery` alone. The reasoning is in [`architecture.md`](architecture.md). Never installed, so there is nothing to remove. |
| **`date-fns`** | Not installed. `lib/dates.ts` and `lib/periods.ts` are hand-rolled, which the stack plan explicitly warned against for exactly the silent-failure reason above. Verified against 24 assertions by hand. Ratify or reverse. |
| **Route storage shape** | **Settled — rows**, one per accepted fix (`cardio_track_points`), appendable while a run goes. See [GPS cardio](#4--gps-cardio--built-awaiting-the-device-check-2026-09-25). |
| **Video capture scope** | Record in-app, or pick from library only. Library-only is what exists, and is the recommendation. |
| **Forms** | `react-hook-form` was planned for ~10 forms; they are hand-rolled with `useState` and working. Recommendation: leave them. `zod` turned out not to be needed for the backup either — opening the file as a database is the stronger check (see step 2). |

---

## Deliberately not in v1

Heart rate (needs a watch), AI recommendations, cloud sync, accounts, push
notifications. **Local reminders are in** (2026-10-02): one daily "log today"
notification, scheduled by the phone at a time set in Settings → General, with
permission asked only when it is switched on.

The schema is nonetheless **sync-ready** — UUID primary keys, `updated_at` and
soft deletes on every table — because retrofitting those onto a database full
of real rows is the expensive version of the same decision.
