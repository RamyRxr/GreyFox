# GreyFox — engineering principles

The rules the code follows, and why each one exists. Comments across the code
point here by number — "trap 2", "trap 5" — so this is where to look when a
line seems to do more work than it needs to.

Most of these are cheap to follow from the start and painful to retrofit,
which is the whole reason they are written down.

---

## Local-first: what it buys and what it costs

**It buys** no server to write, no hosting bill, no accounts and no login; it
works in a gym basement with no signal; and the data is genuinely yours.

**It costs three things**, and each has to be designed in, not bolted on.

### 1. The phone is the only copy

No server means no backup. Lose the phone and months of logging are gone. An
export is also the only way to move to a new phone.

So **Settings → Backup & restore → Export** writes one file — a consistent copy
of the database with every photo and clip packed inside it — and hands it to
the share sheet; **Import** restores one. It was built straight after the first
domain worked, because from that moment real data existed and had no other
copy.

That stays true on purpose. **Android's automatic backup is off**
(`allowBackup: false`): it was Expo's default, and had been copying the live
database to the user's Google account and restoring it on reinstall — a copy
the user never chose and the app never mentioned. The export is the only copy,
and **Delete all data** (same screen) is final: database, media, caches and old
exports, finished at the next launch if the phone dies halfway.

### 2. Migrations are permanent

With a server, a bad schema means resetting the development database. Here,
version 1.2 must open a database that version 1.0 created **on a real phone,
full of real data**. There is no reset.

Drizzle writes a versioned migration for every schema change, and the app
applies the pending ones at launch. **A migration that has shipped is never
edited** — a fix is always a new migration — and every migration that changes
existing data gets a test in `src/db/__tests__/` that replays it against data
shaped like a phone that has not upgraded yet (every one since `0007`, so far).

### 3. Distribution costs money on one platform

Installing your own Android build is free, and the Play Store is a one-time
$25. iOS needs an Apple Developer account at $99 a year for the App Store *and*
for TestFlight; without one a sideloaded build expires after seven days. So the
app is built and tested Android-first, and iOS comes once there is something
worth the fee. Expo builds both from the same code, so this is sequencing, not
a fork.

---

## The five traps

### Trap 1 · A day is a local calendar date, not a timestamp

A day is stored as `TEXT 'YYYY-MM-DD'`. Store a timestamp instead and an entry
logged at 23:30 or 00:30 lands on the wrong day depending on the timezone, and
every weekly rollup drifts. Dates in, dates out — no timezone arithmetic.

### Trap 2 · One canonical unit, converted only for display

Weight is always **kilograms**, distance always **metres**, durations always
**seconds**. The app is metric-only, and it is precisely because storage is
canonical that going metric-only cost nothing — and that a display toggle
could be added later as a formatting change rather than a data migration.
Storing whatever unit was active at logging time is what would make either
change expensive.

### Trap 3 · Never store a derived value

Pace is `duration ÷ distance`: compute it on read. A stored `pace` column goes
stale the first time a session's distance is corrected, and nothing says so.
The same holds for volume, totals, streaks and every other figure that can be
worked out from what is already stored — see
[`data-model.md` → "Nothing derived is ever stored"](data-model.md#nothing-derived-is-ever-stored).

**One deliberate exception** (2026-09-26): the `…_name` copies beside ids, so
an exported backup reads on its own. They are safe only because the
**database** keeps them — the triggers added in `0012` fill a copy when a row
is written and rewrite every copy on a rename — and the app never writes or
reads those columns. A migration that rebuilds one of those tables must
recreate its triggers; `readable-names-migration.test.ts` fails if it does
not. See [`data-model.md` → "Names copied for reading"](data-model.md#names-copied-for-reading--added-in-0012).

### Trap 4 · Archive, don't delete

Deleting an hours category that holds two hundred logged days destroys two
hundred days of history. `archived_at` hides a thing from Today and from the
pickers while every historical chart keeps it. Real deletion is offered only
when nothing has been logged against it. The same goes for nutrition fields,
exercises and cardio activities.

### Trap 5 · Media paths are relative

The image picker returns a *temporary* file the operating system may delete at
any time. The file is copied into the app's own document folder, and only its
**file name** is stored. iOS moves the app's folder between updates, so an
absolute path would silently break every image after an update. The full path
is rebuilt at render time from the document folder plus the stored name —
`exercise-media/` for an exercise's photos and clips, `food-images/` for a
food's.

**The one other kind of name:** a starting-library picture is built into the
app, so its row stores `library:<key>` and there is no file at all.
`lib/library-media.ts` is the one place that tells the two apart.

---

## Every word through `src/i18n`

The app speaks English and French. A screen never writes its words into its
JSX: it reads them with `useStrings()`, inside the component, so changing the
language repaints it the way changing the theme does. A word read once at
file level would keep the language the app opened in.

English (`src/i18n/en`) is the source and its shape is a type; French must
have the same shape or the app does not compile. A sentence that depends on a
number or a name is a function, so each language builds it in its own order,
with its own plurals (French: 0 and 1 are singular) — see `pluralCategory`.
Numbers and dates follow the language too: `7,5` and `mer. 28 oct.` in
French. `npm run check:i18n` fails on English left in a translated screen.

The names the app seeds — Dev, Sleep, Protein, Chest, Running — are rows like
any other, stored once, in English. They are translated where they are read,
and only while they are still exactly the built-in name: what the user typed
is theirs and is never translated. Saving a form that shows the translation
unchanged keeps the English name, so the row does not quietly become French
for good. Both halves are in `src/i18n/built-in.ts`.

## What the tests must cover

The places where being wrong is **silent** — where nothing crashes and every
number is quietly wrong, forever:

- date bucketing — week, month and year rollups, and where a week starts
- unit conversion and pace
- GPS distance: the accuracy filter, jitter rejection, and no distance across
  a pause
- the calorie model, and the curve that must end on the stored total
- the recording clock
- one value per day — the upsert on `(category_id, entry_date)`
- goals as a history — the goal for a day is the latest change on or before it
- what the starting library adds to a phone, and what it may take back
- what Delete all data deletes
- every migration, replayed against data that existed before it
- every text colour against every surface, in both themes — 4.5:1 or the test
  fails
- the privacy policy against `app.json`, so a permission cannot be added
  without the policy saying why, and the licences list against `package.json`

These are pure functions, plain SQL or plain files, so they are cheap to test.
Form components are not chased for coverage.

---

## Done means

**Installed and in daily use on a real phone.** Not "it compiles", not "it runs
in the emulator". A typecheck and a clean bundle prove the code parses; only
the phone proves a screen works.
