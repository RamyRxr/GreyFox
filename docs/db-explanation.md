# How the database actually works

What the file is, where it lives on the phone, how it stores a number without
JSON anywhere in sight, and what happens between typing `7.5` and the bytes
changing on disk.

Every number in this document was measured against a real database built by
replaying all sixteen migrations in [`drizzle/`](../drizzle/) — the ones that
ship in the app — not quoted from documentation. Re-measured 2026-10-14.

Companion to [`data-model.md`](data-model.md), which says *what* the tables
are. This one says *how a table is a thing that exists on a disk*.

---

## The short answer

| Question | Answer |
|---|---|
| What file type? | A **SQLite database file**. Extension `.db`, format "SQLite format 3". |
| What is it called? | `greyfox.db` |
| Where on Android? | `/data/data/com.ramyrxr.greyfox/files/SQLite/greyfox.db` |
| Where on iOS? | `<app container>/Documents/SQLite/greyfox.db` |
| How big? | 368 KB with no rows. About 2 MB on a fresh install, starting library included. A year of hours adds about 0.5 MB. |
| Is it JSON? | No. It is a binary format built from fixed-size 4 KB pages. |
| Is it encrypted? | **No.** Anyone holding the file can read it. |
| Can I open it on my laptop? | Yes — §12. |

---

## 1 · What SQLite actually is

The thing that trips most people up coming from web tutorials: **SQLite is not
a server.**

Postgres and MySQL are programs. They run continuously, listen on a port, own
their data files, and your app talks to them over a network connection with a
username and a password. That is why a web app needs a `DATABASE_URL`, why it
needs the database to be *running*, and why "the database is down" is a thing
that happens.

SQLite is none of that. It is a **library** — a few hundred kilobytes of C code
— that gets compiled *into* your app. There is no process, no port, no
connection string, no credentials. When GreyFox "opens the database" it opens a
file, the same way a text editor opens a text file:

```ts
// src/db/client.ts
export const sqlite = openDatabaseSync('greyfox.db', { enableChangeListener: true });
```

That call ends up in C code that calls `open()` on a path. Everything after it
— `SELECT`, `INSERT`, transactions, indexes, `GROUP BY` — is that library
reading and writing bytes in that one file, inside your app's own process.

So "the database" in GreyFox is a **file**, and that is the whole mental model:

```
   Postgres                          SQLite
   ────────                          ──────
   your app                          your app
      │  network                        │  function call
      ▼                                 ▼
   a running server              a library inside your app
      │                                 │
      ▼                                 ▼
   its data files                  greyfox.db
```

This is why the app has no backend, no login and no offline mode. There is
nothing to be offline *from*.

---

## 2 · The file, and exactly where it is

`expo-sqlite` decides the directory. From its own native source:

```kotlin
// Android — expo-sqlite/android/.../SQLiteModule.kt
Constant("defaultDatabaseDirectory") {
  context.filesDir.canonicalPath + File.separator + "SQLite"
}
```

```swift
// iOS — expo-sqlite/ios/SQLiteModule.swift
Constant("defaultDatabaseDirectory") {
  appContext?.config.documentDirectory?.appendingPathComponent("SQLite")...
}
```

So the full paths are:

```
Android   /data/data/com.ramyrxr.greyfox/files/SQLite/greyfox.db
iOS       <app sandbox>/Documents/SQLite/greyfox.db
```

Both are **app-private storage**. On Android, `/data/data/<package>/` is
readable only by the app itself — other apps cannot see it, and neither can
you without root or `adb`. This is also why uninstalling deletes everything:
the OS removes that directory with the app.

Photos and videos do *not* go in the database. They are real files in sibling
directories, and only their filenames are stored in rows:

```
<document dir>/exercise-media/0199a1f2-....jpg     your exercise photos and clips
<document dir>/food-images/0199b3c4-....jpg        your food photos
```

The starting library's exercise pictures are neither: they are built into the
app itself, and their rows hold `library:<key>` instead of a filename.

### The first sixteen bytes

Every SQLite file begins with the same magic string. Read straight off a real
`greyfox.db`:

```
53 51 4c 69 74 65 20 66 6f 72 6d 61 74 20 33 00
 S  Q  L  i  t  e     f  o  r  m  a  t     3 \0
```

That is how any tool identifies the format, and it is what `inspectBackup()`
is indirectly checking when it opens a candidate file and asks it questions.

### The companion files

While a write is in progress you may see a second file appear and vanish:

```
greyfox.db            the database
greyfox.db-journal    the rollback journal — exists only during a write
```

GreyFox runs in SQLite's default journal mode. Measured on the real schema:

```
journal_mode : delete
page_size    : 4096
encoding     : UTF-8
```

`delete` means: before changing a page, SQLite copies the *original* page into
`greyfox.db-journal`. If the app is killed halfway through, the next launch
sees a leftover journal, copies those original pages back, and the database is
exactly as it was before the write started. On success the journal file is
deleted — which is what the mode is named after.

> **Worth knowing:** SQLite's other mode, the *write-ahead log* (`-wal` and
> `-shm` files), is **not** on — nothing in the app or in `expo-sqlite` sets
> `PRAGMA journal_mode = WAL`, and the emulator's database folder has no
> `-wal` file. WAL is generally a good idea on mobile — better concurrency,
> fewer disk syncs — and switching to it is one PRAGMA. **Delete all data**
> already removes the `-wal` and `-shm` names along with the journal, so that
> switch could never leave one behind.

---

## 3 · Inside the file: pages

A SQLite file is not a stream of records. It is an **array of fixed-size
pages**, all 4096 bytes here, numbered from 1. Every read and every write
operates on whole pages.

```
  greyfox.db
  ┌──────────┬──────────┬──────────┬──────────┬─────
  │  page 1  │  page 2  │  page 3  │  page 4  │ ...
  │ 4096 B   │ 4096 B   │ 4096 B   │ 4096 B   │
  └──────────┴──────────┴──────────┴──────────┴─────
   ▲          ▲
   │          └─ root page of a table or an index
   └─ file header + the sqlite_master table
```

Each page has a job: hold rows for one table, hold entries for one index, hold
overflow from a value too big to fit, or sit on the free list waiting to be
reused.

This explains two measurements that otherwise look strange.

**A GreyFox database with no rows in it is already 368 KB:**

```
empty size   : 376832 bytes     (= 92 pages of 4096)
tables       : 31
indexes      : 50               (31 for the primary keys, 19 named)
triggers     : 44
```

31 tables and 50 indexes, and **every one of them needs its own root page**
before it holds a single row. 81 root pages, plus the header and the schema's
own text — 44 triggers written out in full take room — is 92 pages. The schema
itself has a size. (When `0000` was the only migration it was 25 tables, 37
indexes and 67 pages: 268 KB.)

**Adding five categories and two entries changed nothing:**

```
empty size           : 376832 bytes
with 7 rows          : 376832 bytes
```

The rows went into pages that were already allocated and mostly empty. The
file only grows when a page genuinely fills up and a new one is needed. This is
also why the file never shrinks on its own when you delete things — the pages
are freed for reuse, not handed back to the filesystem. (`VACUUM` is what
rebuilds the file compactly, and the backup export gets that for free because
`VACUUM INTO` writes a fresh, tightly-packed copy.)

### B-trees

Within a table's pages, rows are organised as a **B-tree** keyed on an internal
64-bit integer called the `rowid`. A B-tree is a shallow, wide tree: interior
pages hold "keys less than X are over there", leaf pages hold the actual rows.

The practical consequence is the one that matters: finding a row by key takes a
handful of page reads no matter how big the table is — three or four levels of
tree covers millions of rows. It never scans from the beginning.

### The schema is stored in the file too

SQLite keeps its own schema in an ordinary table called `sqlite_master`, which
holds the literal `CREATE` statement of everything:

```sql
SELECT sql FROM sqlite_master WHERE name = 'ux_hour_entries_category_date';
```
```
CREATE UNIQUE INDEX `ux_hour_entries_category_date`
  ON `hour_entries` (`category_id`,`entry_date`) WHERE deleted_at IS NULL
```

The file is **self-describing**. Hand `greyfox.db` to any SQLite tool on any
platform with no other information and it can tell you every table, column,
type and index. That is a large part of why a backup is just this one file.

---

## 4 · How a single value is stored

This is the part with no JSON in it.

### The five storage classes

Every value in SQLite is one of exactly five things on disk:

| Class | What it is |
|---|---|
| `NULL` | nothing |
| `INTEGER` | a signed integer, stored in 1, 2, 3, 4, 6 or 8 bytes — whichever fits |
| `REAL` | an 8-byte IEEE-754 float |
| `TEXT` | a string, stored as raw **UTF-8** bytes |
| `BLOB` | bytes, stored exactly as given |

There is no date type, no boolean type, no decimal type, and no JSON type.
Those are conventions built on top of these five — which is exactly why
[`schema.ts`](../src/db/schema.ts) spends so many comments on conventions.

Checking what GreyFox actually wrote, with `typeof()` on real rows:

```
hour_entries   hours: 'real'        entry_date: 'text'     deleted_at: 'null'
hour_categories  show_on_graph: 'integer'  sort_order: 'integer'  target: 'real'
```

Which maps back to the schema exactly as intended:

| GreyFox concept | Declared as | Stored as | Why |
|---|---|---|---|
| `7.5` hours | `real()` | REAL | fractional |
| `'2026-09-19'` | `text()` | TEXT | a calendar date, and `'YYYY-MM-DD'` sorts correctly as a string |
| `true` | `integer({mode:'boolean'})` | INTEGER 1 | there is no boolean; Drizzle converts at the edge |
| `'2026-09-19T08:00:00.000Z'` | `text()` | TEXT | ISO 8601 sorts correctly as a string too |
| a UUID | `text()` | TEXT | 36 characters |
| `null` | any nullable column | NULL | genuinely absent, distinct from 0 or `''` |

### How a row is laid out

A row is written as one **record**: a small header listing the type of each
column, followed by the values back to back with no padding, no field names and
no punctuation.

```
  one hour_entries row
  ┌────────────────────────────┬──────────────────────────────────────────┐
  │ header: a type code per col│ values, concatenated                     │
  └────────────────────────────┴──────────────────────────────────────────┘
     TEXT(36) TEXT(24) TEXT(24) NULL TEXT(36) TEXT(10) REAL TEXT(5)
     │        │        │        │    │        │        │    └ "Sleep" — the name copy (0012)
     │        │        │        │    │        │        └ 8 bytes: 7.5
     │        │        │        │    │        └ "2026-09-19"
     │        │        │        │    └ the category's UUID
     │        │        │        └ deleted_at, 0 bytes — NULL costs nothing
     │        │        └ updated_at
     │        └ created_at
     └ id
```

Two things follow from that picture:

**Column names are not repeated per row.** They live once, in
`sqlite_master`. A JSON file repeats `"entry_date"` on every single record.

**NULL is free.** It is a type code in the header and zero bytes of value. This
is why `deleted_at`, `archived_at` and the various optional targets cost almost
nothing when unset.

### Text is stored in the clear

The file is binary, but TEXT is plain UTF-8 inside it. Searching the raw bytes
of a real database finds the data sitting there readably:

```
offset 84792:  "CREATE TABLE `hour_entries` ("
offset 98206:  "0199a1f2-5c3d-7abc-9def-0123456789ab2026-09-19T08:00:00.000Z"
```

**The database is not encrypted.** App-private storage is what protects it on
the device; an exported backup sitting in Google Drive has no protection at
all beyond the Drive account. Worth remembering before the app ships — §11.

### The one place dynamic typing will bite you

SQLite column types are **advisory**. A column declared `integer` will happily
store the string `'banana'` if you insist — SQLite calls this type *affinity*
rather than type *enforcement*, and it is the biggest single difference from
Postgres.

Nothing in GreyFox does that, and the reason is TypeScript: Drizzle's schema
gives every column a static type, so `hours: number` is checked at compile
time. **The type safety in this app comes from Drizzle, not from SQLite.** That
is worth knowing before writing raw SQL anywhere.

---

## 5 · Why not a JSON file?

A JSON file is the obvious first idea for a local app, and it works right up
until it doesn't. Concretely, for GreyFox:

```json
{
  "hourEntries": [
    { "id": "0199...", "categoryId": "0199...", "entryDate": "2026-09-19", "hours": 7.5 },
    ...
  ]
}
```

Here is what breaks.

### 5.1 · Every read is the whole file

To answer "how many hours of Dev in March", JSON must read the entire file off
disk, parse all of it into JavaScript objects, then filter. There is no way to
read *part* of a JSON file — it is not valid JSON until the last brace.

SQLite reads only the pages it needs, guided by an index. Measured on a real
year of data — 1,825 entries across five categories:

```sql
SELECT category_id, sum(hours) FROM hour_entries
WHERE deleted_at IS NULL AND entry_date BETWEEN '2026-01-01' AND '2026-12-31'
GROUP BY category_id;
```
```
0.53 ms
```

And SQLite's own explanation of how it did it:

```
SEARCH hour_entries USING INDEX ix_hour_entries_date (entry_date>? AND entry_date<?)
USE TEMP B-TREE FOR GROUP BY
```

It used the date index to jump straight to the range, never touching rows
outside it. The Graphs tab does several of these per screen.

### 5.2 · Every write is the whole file

This is the worse one. Typing a digit into the Sleep cell changes one number.
With JSON you must serialise the **entire object graph** and rewrite the
**entire file** — every category, every meal, every set you have ever logged —
because you cannot patch bytes in the middle of a JSON file without rewriting
everything after them.

After a year that is rewriting megabytes to change four bytes, on every
keystroke, on a phone.

SQLite writes the 4 KB page the row lives on. That is the entire write.

### 5.3 · A crash mid-write destroys a JSON file

Rewriting a file is not atomic. Kill the process halfway and you have a
truncated file, which is not valid JSON, which means **you have lost
everything** — not the last entry, all of it. Guarding against that means
writing to a temp file and renaming, hand-rolling the durability SQLite
already has.

SQLite's rollback journal makes a write all-or-nothing at the page level, and
its transactions make it all-or-nothing at the *logical* level:

```ts
db.transaction((tx) => {
  tx.insert(hourCategories).values(...).run();
  tx.insert(nutritionFields).values(...).run();
  // ... the whole first-run seed
});
```

Killed anywhere inside that, the next launch finds a database with **none** of
it — not half a seed. That is why `seeded_at` is written *inside* the same
transaction: a rolled-back seed is also an unseeded one, so the next launch
retries cleanly rather than resuming into a half-built app.

### 5.4 · No indexes, so everything is a full scan

`ix_hour_entries_date` is a real, separate B-tree on disk mapping dates to
rows. JSON has no equivalent; every lookup is a loop over the array. Fine at
100 entries, quietly terrible at 10,000, and nothing tells you when you crossed
over.

### 5.5 · No constraints, so nothing enforces the rules

The database refuses to store a second Sleep value for the same day:

```
UNIQUE constraint failed: hour_entries.category_id, hour_entries.entry_date
```

With JSON, that rule lives in application code, in every place that writes —
and the day one path forgets it, you have two conflicting values for one day
and no error anywhere.

### 5.6 · Relationships have to be rebuilt by hand

A meal has items, each item points at a food, each food has values per field.
SQLite expresses that with foreign keys and answers it with a `JOIN`. JSON
means either deeply nested objects (so a food's values are duplicated into
every meal containing it — and correcting Oats no longer corrects history) or a
flat structure with ids you resolve with `Array.find()` in nested loops.

### So when *is* JSON right?

GreyFox does use it — exactly once, in the `workout_draft` table, which stores
the whole in-progress workout as one serialised string. That is consistent
rather than contradictory, and the test is the five points above:

| | `nutrition_entries` | `workout_draft` |
|---|---|---|
| Queried? | Yes — summed and grouped by field | Never |
| Filtered? | Yes — by day, by period | Never |
| Joined? | Yes — to its field | Never |
| Read in parts? | Yes | Always read whole |
| Has a sane column type? | Yes, `REAL` | No — it holds `weightKg: '77.'`, half-typed text |

So `nutrition_entries` is a row per value, and `workout_draft` is one blob.
**JSON is right for opaque state that is always read and written whole, and
wrong for anything you want to ask questions about.**

---

## 6 · Indexes, and the partial unique index

An index is a second B-tree stored in the same file, holding the indexed
columns plus a pointer back to the row, kept sorted. That is the whole trick:
sorted data can be binary-searched, unsorted data cannot.

The cost is real and worth knowing: an index makes reads fast and writes
slower, because every insert must also insert into every index on that table.
In this database `hour_entries` carries three index entries per row (the
primary key, the unique pair, and the date index), which is most of why a row
costs ~290 bytes on disk when its own data is closer to 140.

### Proving the partial index

`schema.ts` claims a plain unique index would break soft deletes. That is
testable, and here it is tested — same table, two inserts:

```
-- the partial index refusing a duplicate --
   UNIQUE constraint failed: hour_entries.category_id, hour_entries.entry_date

-- ...but allowing it once the first is tombstoned --
   inserted fine — the tombstone is outside the index
```

The `WHERE deleted_at IS NULL` clause means **deleted rows are not in the index
at all**. So uniqueness applies only to live rows, and clearing a value then
re-entering it works — which with a plain unique index would fail, and would
fail only for users who had cleared something first.

(GreyFox goes further and *revives* the tombstoned row rather than inserting
beside it, so there is at most one row per `(category, date)` ever. The index
is the safety net, not the mechanism.)

---

## 7 · Transactions, and what "durable" means here

A transaction is the unit of "all or nothing":

```
BEGIN
  ... reads and writes, journal filling with original pages ...
COMMIT      →  journal deleted, changes are permanent
ROLLBACK    →  original pages copied back, nothing happened
```

SQLite is fully ACID, and unusually for an embedded database it means it — on
`COMMIT` it forces the data to physical storage before reporting success.

Two places in GreyFox lean on this directly:

- **The first-run seed** — one transaction, as above.
- **`moveMuscleGroup`** — swaps two groups' `sort_order` in one transaction,
  so a kill mid-move cannot leave the list with two groups claiming the same
  place.
- **`restoreHoursSnapshot`** — Today's Discard puts every category, goal and
  entry back at once; it either happens or does not.

The driver is **synchronous** — `drizzle-orm/expo-sqlite` runs statements
inline, so `db.transaction()` takes a synchronous callback. Handing it an
`async` one returns a promise the transaction never waits for, so it commits an
empty transaction and the writes land outside it, with nothing reported. That
is why [`seed.ts`](../src/db/seed.ts) says so in a comment.

---

## 8 · The path from a keystroke to the disk

```
  you type 7.5 in the Sleep cell
        │
        ▼
  HoursPanel (Today)        calls the setter from useSetHourEntry()
        │
        ▼
  features/hours            guard() wraps setHourEntry so a failure alerts, not crashes
        │
        ▼
  repositories/hours.ts     Drizzle builds: UPDATE hour_entries SET hours = ?...
        │
        ▼
  drizzle-orm               produces a SQL string + bound parameters. That is ALL
        │                   Drizzle does at runtime — it is a query builder, not
        │                   a database. No engine, no cache, no magic.
        ▼
  expo-sqlite (JS)          passes the string over to the native module
        │
        ▼
  expo-sqlite (Kotlin/Swift)  calls into the SQLite C library
        │
        ▼
  SQLite C library          parses the SQL, plans it, walks the B-tree,
        │                   journals the original page, writes the new page
        ▼
  greyfox.db on flash storage
```

### And back again: how the screen knows

This is the part that looks like magic and is not. It is one SQLite C API.

When the database is opened with `enableChangeListener: true`, the native
module installs SQLite's **update hook**:

```kotlin
// expo-sqlite/android/.../SQLiteModule.kt
private fun initDb(database: NativeDatabase) {
  if (database.openOptions.enableChangeListener) {
    addUpdateHook(database)        // → sqlite3_update_hook(true)
  }
}
```

`sqlite3_update_hook` is a standard SQLite callback: the library invokes it
**once per row changed**, telling you the table name and the rowid. The module
turns each call into an `onDatabaseChange` event.

Drizzle's `useLiveQuery` subscribes to exactly that:

```js
// drizzle-orm/expo-sqlite/query.js
listener = addDatabaseChangeListener(({ tableName }) => {
  if (config.name === tableName) {
    query.then(handleData).catch(setError);   // re-run and re-render
  }
});
```

Which confirms, in source, all three warnings written in
[`src/db/live.ts`](../src/db/live.ts):

1. **The first render always returns `[]`** — `data` starts as `[]` and the
   query runs in an effect, so there is one render before any row exists.
2. **A failed query sets `error` and leaves `data` alone** — so reading `data`
   without `error` shows an empty day over a broken query. `useRows` rethrows.
3. **It matches exactly one table name** — `config.name === tableName`. A query
   joining two tables only reacts to changes in the one it selects *from*.

One genuine edge, from SQLite itself rather than from Drizzle: the update hook
is **not** invoked when rows are removed by the truncate optimisation — a bare
`DELETE FROM table` with no `WHERE`. `restoreHoursSnapshot` does exactly that
before re-inserting, and gets away with it only because the inserts that follow
fire the hook anyway.

---

## 9 · How migrations are recorded

The app ships seventeen `.sql` files. Which of them a given phone has already run is
recorded **in that phone's own database**, in a table Drizzle creates:

```sql
CREATE TABLE IF NOT EXISTS __drizzle_migrations (
  id SERIAL PRIMARY KEY,
  hash text NOT NULL,
  created_at numeric
);
```

On launch, `useMigrations`:

1. creates that table if it is missing,
2. reads the **most recent** `created_at` in it,
3. runs every bundled migration whose timestamp is **greater** than that one,
   inserting a row for each,
4. all inside one `BEGIN … COMMIT`, with `ROLLBACK` on any error.

That `created_at` is the `when` field from
[`drizzle/meta/_journal.json`](../drizzle/meta/_journal.json) — the millisecond
timestamp recorded when the migration was generated.

**So migrations are selected by timestamp, not by name or by content hash.**
Which gives a second rule alongside "never edit a shipped migration":

> Never hand-edit or reorder the `when` values in `_journal.json`. A migration
> whose timestamp is lower than one already applied will be **silently skipped**
> — no error, just a phone missing a column it will later try to read.

Because the whole thing is one transaction, a migration that fails leaves the
database untouched, and the gate in `app/_layout.tsx` shows the error instead of
rendering an app on top of a schema it does not understand.

---

## 10 · Backup: why `VACUUM INTO` and not a file copy

Copying `greyfox.db` while the app is running can capture it mid-transaction —
a page half written, or written without the journal that explains how to undo
it. The copy would be silently corrupt, and you would find out when you needed
it.

```ts
sqlite.execSync(`VACUUM INTO '${path.replace(/'/g, "''")}'`);
```

`VACUUM INTO` asks SQLite to write a **consistent snapshot** of the whole
database to a new path, as a transaction. Three things come free with it:

- consistency — it is a real read transaction, so nothing is half-written,
- compactness — it rebuilds the file page by page, dropping free space,
- correctness — it is SQLite's own supported way to back up a live database.

Then every photo and clip is packed **into that copy** — a `backup_media`
table that exists only in the export, never in the live database
([`backup-media.ts`](../src/db/backup-media.ts)) — so one file carries
everything, and moving to a new phone is one file too.

The result is a single `.db` file that any SQLite tool anywhere can open, which
is why restore can verify it properly: open a staged copy, ask whether the
tables a GreyFox database must have are present, count the entries, meals,
workouts, sessions and photos, and only replace the live file once the user has
agreed to actual numbers. A restore the app is killed in the middle of is
finished or undone at the next launch, before the database is opened.

---

## 11 · Size, growth, and privacy

Measured, not estimated:

| State | Size |
|---|---|
| No rows (31 tables, 50 indexes, 44 triggers) | 376,832 B — 368 KB |
| + 1,825 hour entries (a year × 5 categories) | 909,312 B — 0.87 MB |
| Cost per row, indexes included | ~290 B |
| A fresh install: seed + 200 foods + 643 exercises | about 2.1 MB |

Extrapolating honestly: hours, nutrition and todos together might reach **5–10
MB after five years**. Gym sets are the largest table by row count and still
small; a run's GPS points are the fastest-growing, at one row per accepted fix.
The database is not going to be a problem.

**Media is a different story** and is the reason it is not in the database.
Ten photos and a couple of clips per exercise across a real library is
hundreds of megabytes — fine as files on disk, and miserable as BLOBs inside a
file every write touches. The export does pack them into its copy, but that
happens once, at export time, to a file nothing writes to afterwards.

**On privacy:** the file is not encrypted (§4). On the device, app-private
storage is the protection — and Android's automatic backup is switched off
(`allowBackup: false` in `app.json`), so the live file is never copied to a
Google account behind your back. Once exported, the backup is an ordinary
readable file containing everything the app knows, and who can see it depends
on where you send it — which is what the [privacy policy](privacy-policy.md)
tells you. If GreyFox ever holds anything
genuinely sensitive, the options are SQLCipher (an encrypted SQLite build) or
encrypting the export; neither is needed today.

**Delete all data** (Settings → Backup & restore) removes the database file
and every name SQLite could leave beside it, every photo and clip, and old
exports; the next launch builds a new database from the migrations, exactly as
on a fresh install.

---

## 12 · Looking inside it yourself

The best way to make all of this concrete is to open the file.

**Pull it off the Android emulator:**

```bash
adb exec-out run-as com.ramyrxr.greyfox cat files/SQLite/greyfox.db > greyfox.db
```

`run-as` is what lets you read app-private storage on a debuggable build
without root.

**Open it:**

- **DB Browser for SQLite** — free, graphical, shows tables and lets you run
  queries. Easiest starting point.
- **`sqlite3` on the command line** — `sqlite3 greyfox.db`
- **Node**, with no dependencies at all, which is exactly what the
  [`hours-sql` test suite](../src/db/__tests__/hours-sql.test.ts) does:

```js
import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync('greyfox.db');
console.log(db.prepare('SELECT * FROM hour_categories').all());
```

**Queries worth running first:**

```sql
-- what is in here
SELECT name FROM sqlite_master WHERE type='table';

-- the exact definition of anything
SELECT sql FROM sqlite_master WHERE name='hour_entries';

-- how SQLite is storing your values
SELECT hours, typeof(hours), entry_date, typeof(entry_date) FROM hour_entries LIMIT 5;

-- how big each table really is, in pages
SELECT name, pgsize FROM dbstat WHERE aggregate=1 ORDER BY pgsize DESC;

-- why a query is slow
EXPLAIN QUERY PLAN SELECT ... ;

-- which migrations this phone has run
SELECT * FROM __drizzle_migrations;
```

`EXPLAIN QUERY PLAN` is the one to remember. If it says `SCAN` where you
expected `SEARCH ... USING INDEX`, the query is reading the whole table and an
index is missing.

---

## In one paragraph

The database is a single file, `greyfox.db`, in the app's private storage. It
is not text and not JSON: it is an array of 4 KB pages holding B-trees, one per
table and one per index, with every value stored as one of five primitive
types and no field names repeated. That structure is what makes it possible to
read one day out of a year without touching the rest, to change one number by
rewriting 4 KB instead of the whole file, to enforce "one value per category
per day" in the storage layer rather than in every screen, and to survive being
killed mid-write. Drizzle turns typed TypeScript into SQL strings and nothing
more; `expo-sqlite` hands those to the SQLite C library compiled into the app;
SQLite's own update hook is what tells the screens something changed. There is
no server anywhere in that sentence, which is the entire point.
