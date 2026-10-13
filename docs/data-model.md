# GreyFox — data model

The database is a single SQLite file on the device. This document is the source of truth for its shape.

It is written before any code, because migrations are permanent: version 1.2 must open a database that version 1.0 created on a real phone, full of real data. There is no reset. Everything here should be settled before the first migration ships.

Derived from the 24-screen prototype the app was designed from (`Final UI.dc.html`, removed from the repository on 2026-10-11 and still in git history). Where the prototype implies something the schema needs, the screen is cited by name (`set-logger`, `stats-gym`, …) so the reasoning can be traced back. [`screens.md`](screens.md) maps every name to its prototype id and route.

---

## Built — and what changed on the way

The schema is live as of migration `0000`. [`src/db/schema.ts`](../src/db/schema.ts)
is the executable form of this document; where the two disagree, this one is
right and the code is a bug.

Nine months of UI work happened between this document and the first migration,
and the app grew past it in places. Those are folded in below rather than left
to be found, because a source of truth that quietly disagrees with the code is
worse than no document:

| Addition | Why |
|---|---|
| `show_target_on_graph` on categories and fields | The dashed target line became a per-series switch. One global "all goals or none" was the wrong control for a chart where one of five is the one worth seeing. |
| `color`, `show_on_graph`, `show_target_on_graph` on `nutrition_fields` | Nutrition reached parity with hours: a value is a colour on Today, a slice of a bar and a line on a chart, not just a number. |
| `note` on `foods` | Brand, shop, how it is cooked. |
| `description`, `rest_seconds`, `planned_minutes` on `workout_templates` | A template says what a session is for, how long it should take, and what rest it wants — overriding the global timer while it runs. |
| `exercise_links` table | Reference URLs on an exercise. A table rather than a delimited string, because the first URL containing the delimiter breaks the parser nobody wanted to write. |
| `measurement_options` table | Measurement kinds became user-extensible (reversed 2026-09-06), so they are rows. The arithmetic still has three shapes, so each row carries a `basis` saying which it follows. |
| `todos` table | The day's task list, with its Eisenhower quadrant. Null quadrant means the simple list; the two lists are separate, so null is a real value rather than "unsorted". |
| `minutes` on `workouts` | Banked when a session finishes, excluding time paused. |
| `todo_mode`, `show_hour_targets` on `settings` | Preferences that reached the UI after this was written. |
| `kind` on `cardio_types`; `moving_seconds`, `segment` on `cardio_track_points` (`0010`) | Each activity names the calorie model it follows, and each fix records the moving time it was taken at and the stretch of the recording it belongs to. See [Cardio](#cardio). |
| A `…_name` copy beside every id that points at a named row (`0012`) | So an exported backup reads as "Dev, 3 h" in a SQLite viewer instead of a column of UUIDs. Kept by triggers, never by the app. See [Names copied for reading](#names-copied-for-reading--added-in-0012). |
| `hour_category_targets`, `nutrition_field_targets` (`0009`) | Goals became a **history**. `target_hours_per_day` and `daily_target` were single columns, so saving a new goal overwrote the old one and every past day was re-judged against it. Each goal change is now a row, and the goal for a day is the latest change on or before it. The two columns were dropped after their values were copied in. See [Goals are a history](#goals-are-a-history). |

**Settled here, not deferred:** the open question about route storage.
`cardio_track_points` is rows, not an encoded polyline — rows can be appended
while a recording runs, which a polyline cannot without rewriting the whole
string on every fix, and they keep `accuracy_m` per point so a bad fix can be
rejected after the fact rather than only as it arrives.

---

## Conventions

SQLite has a small type system, so several conventions do the work that column types would do elsewhere.

| Concept | Stored as | Why |
|---|---|---|
| Primary key | `TEXT` UUID | See below |
| Boolean | `INTEGER` 0/1 | SQLite has no boolean |
| Calendar day | `TEXT` `'YYYY-MM-DD'` | Sorts and compares correctly as a string |
| Timestamp | `TEXT` ISO 8601 UTC | Same reason |
| Decimal | `REAL` | Only arithmetic is summation; error is ~1e-13 over a year |
| Duration | `INTEGER` seconds | No ambiguity, no parsing |
| Distance | `INTEGER` meters | One canonical unit |
| Weight | `REAL` kilograms | One canonical unit |

**Every table carries these four columns**, and they are omitted from the listings below to avoid repeating them fifteen times:

```
id          TEXT     PRIMARY KEY     -- UUID
created_at  TEXT     NOT NULL        -- ISO 8601
updated_at  TEXT     NOT NULL        -- ISO 8601
deleted_at  TEXT                     -- nullable tombstone
```

### Why UUIDs instead of auto-increment integers

Sync is not being built in v1. This is about not closing the door on it.

With auto-increment integers, two devices both create "row 7" and there is no way to reconcile them — adding sync later would be a schema rewrite across every table. UUIDs are generated independently and never collide, `updated_at` answers "which version is newer", and tombstones let a deletion propagate instead of a deleted row reappearing from the other device.

The cost today is roughly zero. The cost of retrofitting it is the whole schema.

### `archived_at` vs `deleted_at`

Two different ideas, both needed:

- **`archived_at`** — a *user-facing* state. "Hide this from the Today screen and from pickers, but keep it in historical charts." Deleting an hours category logged against for 200 days destroys 200 days of history; archiving does not. Offer real deletion only when a thing has zero entries.
- **`deleted_at`** — *bookkeeping*. The row is gone from the user's perspective entirely, but the record survives so a future sync knows it was deleted rather than never existing.

### Soft deletes and unique constraints

A subtlety worth getting right up front. `hour_entries` is unique on `(category_id, entry_date)`. If a row is soft-deleted and the user logs that category again on that date, a plain unique constraint rejects the insert — the tombstone is still occupying the slot.

**Every unique constraint in this document is a partial index**, scoped to live rows:

```sql
CREATE UNIQUE INDEX ux_hour_entries_cat_date
  ON hour_entries (category_id, entry_date)
  WHERE deleted_at IS NULL;
```

SQLite supports partial indexes. Without the `WHERE`, this bites the first time a category is cleared and re-entered on the same day.

---

## Config

### `settings`

Exactly one row. One source of truth for preferences — nothing split into a separate key-value store.

```
theme                 TEXT      -- 'dark' | 'light' | 'system'
language              TEXT      -- 'en' | ...
start_of_week         INTEGER   -- 0 = Sunday, 1 = Monday
default_graph_view    TEXT      -- 'week' | 'month' | 'year'
rest_timer_seconds    INTEGER   -- default 90
seeded_at             TEXT      -- nullable; guards the first-run seed
last_backup_at        TEXT      -- nullable; ISO timestamp of the last export (0011)
reminder_enabled      INTEGER   -- 0/1, default 0: the daily log reminder (0013)
reminder_minutes      INTEGER   -- default 1200 (20:00), minutes after midnight (0013)
library_version       INTEGER   -- default 0: which starting library this phone has been given (0014); 3 since 2026-10-13
```

`last_backup_at` is written by the export, into the live row **and into the
copy being exported**, so a phone restored from a backup says when the data it
holds was backed up. It is the only column here the user never sets.

**The app is metric-only.** Kilograms, grams, meters, kilometres, hours, min/km. No pounds, no miles, no imperial anything — so there are no unit-preference columns here, and the "Unit preferences" row on `settings-general`, "Default weight unit" on `settings-gym`, and "Distance unit" / "Pace format" on `settings-cardio` all come out of Settings.

This costs nothing to reverse later, and that is entirely because of the storage convention above. Values are already canonical kg and meters, so adding a display toggle one day is three nullable columns and some formatting code — no data migration, no historical values to reinterpret. Storing "whatever unit was active at logging time" is what would have made this expensive, and we are not doing that.

Screens: `settings-general`, `settings-gym`, `settings-cardio`, `settings-home`.

---

## Hours

### `hour_categories`

```
name                    TEXT     NOT NULL
color                   TEXT     NOT NULL   -- '#9184d9'
show_on_graph           INTEGER  NOT NULL   -- 0/1
sort_order              INTEGER  NOT NULL
archived_at             TEXT
```

Maps 1:1 onto `settings-home` — an on-graph toggle, a color, and a target per day. The target is not on this row any more: it has a date, so it lives in `hour_category_targets` below. `target_hours_per_day` was dropped in `0009`.

### `hour_category_targets` — added in `0009`

```
category_id      TEXT   NOT NULL   -> hour_categories.id
effective_from   TEXT   NOT NULL   -- 'YYYY-MM-DD'; the first day this goal applies
value            REAL              -- nullable: "no goal from here on", not zero

UNIQUE (category_id, effective_from) WHERE deleted_at IS NULL
```

One row per goal change. The goal on any day is the row with the latest `effective_from` on or before it — see [Goals are a history](#goals-are-a-history).

> **Changed from the earlier draft:** `target_hours_per_week` is dropped. It is redundant with the daily target and no screen shows it. An unused column rots — nobody remembers whether it is maintained, and it eventually gets read by mistake.

### `hour_entries`

```
category_id   TEXT   NOT NULL   -> hour_categories.id
entry_date    TEXT   NOT NULL   -- 'YYYY-MM-DD'
hours         REAL   NOT NULL

UNIQUE (category_id, entry_date) WHERE deleted_at IS NULL
```

That unique constraint is the upsert key: logging hours for a category on a date either inserts or updates, never duplicates.

**A day is a local calendar date, not a timestamp.** Logging at 11pm or 1am must land on the day the user believes it is. Storing a timestamp makes every weekly rollup drift by timezone. Dates in, dates out, no timezone math anywhere.

---

## Nutrition

Deliberately separate from hours. The two look similar — user-defined list, one number per day — but they carry different attributes, and folding them into one table with a `kind` column would make every column nullable and every query filter on `kind`.

**Share the code, not the tables.** One generic "manage a list of user-defined things" screen and hook, reused three times.

### `nutrition_fields`

```
name           TEXT      NOT NULL   -- 'Protein'
unit           TEXT      NOT NULL   -- 'g', 'kcal'
sort_order     INTEGER   NOT NULL
archived_at    TEXT
```

> **Note:** the goal — `daily_target` until `0009` — is not on this row any more. It lives in `nutrition_field_targets`, with the same shape and the same reasons as `hour_category_targets`.
>
> **Where fields are edited, as of 2026-08-25:** at the bottom of `settings-food`, under the ingredient list. There is no `settings-nutrition` screen any more. A field is a *column on a food*; on a screen of its own it never explained what it was for.

### `nutrition_field_targets` — added in `0009`

```
field_id         TEXT   NOT NULL   -> nutrition_fields.id
effective_from   TEXT   NOT NULL   -- 'YYYY-MM-DD'
value            REAL              -- nullable

UNIQUE (field_id, effective_from) WHERE deleted_at IS NULL
```

### Goals are a history

A goal is a fact about a day, the same way a logged value is. Storing it as one number on the category meant a change destroyed the old value: lower Sleep from 8 h to 7 h on the 20th, and every day before the 20th was measured against 7 h from then on, on Today and on Graphs, with nothing left to say it had ever been 8.

So each change is a row, and three rules follow from it:

1. **The goal on a day is the latest change on or before it.** A change on the 20th covers the 20th itself and runs until the next change, if one is scheduled — a later change keeps its own value.
2. **Past days keep the goal they had.** A goal can be changed from today onward, never for a day already lived. The repository refuses an earlier `effective_from` (`setHourTarget`, `setNutritionTarget`), so the rule holds even if a screen forgets it. Values *logged* on a past day stay editable; only the goal is locked.
3. **Typing the old goal back removes the change** rather than storing a row that restates it.

Goals that existed before `0009` start at `0000-01-01` (`SINCE_ALWAYS` in `src/lib/target-history.ts`). Their real history was overwritten in place and cannot be recovered, so "this has been the goal for as long as we know" is the honest statement. A category created after `0009` gets its first goal from the day it was created.

The 24-hour budget on hours goals is checked on every day a change covers — the day it starts and every later day where another category's scheduled change starts — not only on the day being edited (`fitsFrom` in `src/lib/targets.ts`).

### `nutrition_entries`

```
field_id     TEXT   NOT NULL   -> nutrition_fields.id
entry_date   TEXT   NOT NULL
value        REAL   NOT NULL

UNIQUE (field_id, entry_date) WHERE deleted_at IS NULL
```

---

## Food and saved meals — decided 2026-08-24, built 2026-08-25

Nutrition grew three concepts. They are genuinely different and each earns its
place:

| | What it is | Where it lives |
|---|---|---|
| **Nutrition field** | A column: Kcal, Protein, Fibre. User-defined. | `nutrition_fields` |
| **Food** | An ingredient with its values **per 100 g**. Eggs, oats, chicken. | `foods` |
| **Saved meal** | A **fixed recipe** — named, with foods and their weights. | `saved_meals` |
| **Meal** | Something eaten on a given day. | `meals` |

### The starting library — 2026-10-03

A fresh install opens with **200 foods** — the ones eaten most in Algeria, values per 100 g, from `db/200-foods-nutrition.md` — and **643 exercises** in eleven groups, from the exercise dataset in `db/exercises-dataset/` (`exercises.json` and its pictures). `scripts/make-library.mjs` turns them into `src/db/library-data.ts` and `src/db/library-images.ts`; change the sources and run `npm run make:library`, never the generated files.

Each exercise arrives with how to do it (a one-line summary, numbered steps, then tips), its equipment, the muscles it works — main and helpers, see `exercises` — and its pictures as `exercise_media` rows: the start and end of the movement (or the one position, for a hold or a stretch), then a picture of each main muscle the dataset has one for. The dataset's body parts become the groups: the seven a fresh install already had, plus **Core**, **Full body**, **Stretching** and **Cardio**, created by the import when missing. The measurement follows the dataset: the weighted dip and pull-up are `bodyweight_plus`, stretches, cardio and whatever the dataset marks as bodyweight are `bodyweight`, and the rest `weight_reps`.

They are written by `db/library.ts`, not by the first-run seed, because they also reach phones that had the app before: `settings.library_version` says which version a phone has, and a phone below the one the build ships is given the library once, at its next launch.

**It adds by name.** A food or exercise whose name the phone already has — ignoring case and spacing — is left alone, so nobody gains a second "Banana" and nothing a person wrote is changed. A food value the table has no figure for (`–`) is no row, not a 0. **Fiber** and **Sugar** are created if missing, hidden from Today and from Graphs, so Today keeps its four boxes while every food carries all six values. Rows are written a millisecond apart, so the library reads back in the file's order.

**Versions.** **1** (2026-10-04) was 1,000 foods from a USDA table and the 50 exercises; **2** (2026-10-12) replaced the foods with the 200; **3** (2026-10-13) replaced the 50 exercises with the 643. A phone moving up has the earlier library's rows taken back — soft-deleted, like the trash can — but only those the import wrote (created inside the few seconds it ran, so a person's own row with a library name is theirs), never edited, with no photo or link of their own, and not in use: a food logged in a meal, saved in one, or pinned; an exercise in any workout, any template, the workout being built, or pinned. Every doubt keeps the row. The earlier names are frozen in `src/db/library-v1-names.ts`; the decision is `planLibraryRetirement` in `lib/library-import.ts`, with tests.

**An old exercise that stays is filled in, not duplicated.** Eighteen of the fifty ship in the new library under another name — `Deadlift` is `Barbell Deadlift`, `Dips` is `Chest Dips` — so `library-v1-names.ts` pairs each old name with the one it ships as, and a kept `Deadlift` stops the import adding a `Barbell Deadlift` beside it. The kept row gains its muscles; a description or equipment only where it had none, so cues a person wrote are never touched; and the library's pictures only if it has no picture of its own.

### `foods`

```
name          TEXT      NOT NULL
image_uri     TEXT                 -- the copy's file name in food-images/, never a path
```

Values live in a child table so a field added later needs no migration:

```
-- food_values
food_id       TEXT      NOT NULL   -> foods.id
field_id      TEXT      NOT NULL   -> nutrition_fields.id
per_100g      REAL      NOT NULL

UNIQUE (food_id, field_id) WHERE deleted_at IS NULL
```

**Per 100 g, always.** It is how labels are written and the only basis on which
one saved entry serves every portion size. Logging then needs a weight and
nothing else.

**A food carries only the fields it has values for.** Not every food has a
meaningful figure for every column, and storing zeros would make "no data" and
"none of it" indistinguishable — which matters the first time a total is wrong
and nobody can tell why.

### `saved_meals` — a fixed recipe

Ramy's call, 2026-08-24: a saved meal is **foods and weights**, not a name with
totals attached.

```
-- saved_meals
name          TEXT      NOT NULL   -- 'Breakfast'

-- saved_meal_items
saved_meal_id TEXT      NOT NULL   -> saved_meals.id
food_id       TEXT      NOT NULL   -> foods.id
grams         REAL      NOT NULL
sort_order    INTEGER   NOT NULL
```

Nothing nutritional is stored on a saved meal. Its totals are computed from its
foods at the moment it is used, so **correcting a food's values corrects every
recipe containing it** — the alternative silently keeps stale numbers in every
meal that referenced it, with nothing to indicate they had drifted.

Using one copies its items into a `meal` for that day, weights editable. The
copy is deliberate: a day's record must not change retroactively because a
recipe was edited afterwards.

### `meals` — what was eaten on a day

```
-- meals
entry_date    TEXT      NOT NULL   -- 'YYYY-MM-DD'
description   TEXT      NOT NULL   -- 'Usual breakfast'

-- meal_items
meal_id       TEXT      NOT NULL   -> meals.id
food_id       TEXT      NOT NULL   -> foods.id
grams         REAL      NOT NULL
```

Unlike a saved meal, a logged meal **does** keep its computed values, in the
same child-table shape as `food_values`. That is not a contradiction of "never
store derived values" — it is the opposite requirement. A recipe should follow
its ingredients forever; a day already lived must not move because a food was
corrected next month. So the recipe stores only items, and the day stores both
the items *copied in* and the numbers as they stood.

Keeping the items on the meal is also what makes it editable: before, a meal
could only be reopened as four numbers, so "a bit more rice" meant redoing the
sum by hand.

A value typed over the computed figure wins and is stored as typed. A weighed
portion is rarely exactly what the label says.

### What this replaces

The `settings-nutrition` screen is gone. Fields are edited where they are used —
under the food library — rather than on a screen of their own that never
explained what a field was for. Two screens took its place, and neither of them
is about fields:

| Screen | Route | What it is |
|---|---|---|
| `settings-food` | `/settings/food` | The ingredient library. Per 100 g, and which values each food carries. Fields are managed at the bottom. |
| `settings-meals` | `/settings/meals` | The saved recipes. Create, edit, delete. |

Saved meals are reachable where they are used too: the meals sheet on `today`
lists them as chips, and composing a plate offers to save it as one.

---

## Gym

The deepest domain: library → media → templates → workouts → sets.

### `muscle_groups`

```
name          TEXT      NOT NULL
sort_order    INTEGER   NOT NULL
```

Seeded with seven rows: Chest, Back, Biceps, Triceps, Shoulders, Forearms, Legs.

> **Decision — this was previously a hardcoded list, not a table.** `settings-gym` has a "Manage / reorder categories" row, and `muscle-groups` shows them in a specific order. Reordering needs a `sort_order` that lives somewhere, and a hardcoded array cannot hold one.
>
> A table gives ordering and renaming for free, and `exercises` gets a real foreign key. The list stays closed in v1 — **reorder and rename, no add or delete** — which is exactly what the prototype shows. Anatomy does not change; the ordering preference does.

### `exercises`

The library. **Starts with the 643 exercises of the starting library** (version 3, 2026-10-13) — see "The starting library" above. It used to start empty, on the grounds that a starter library is someone else's plan; a common fifty, filed by muscle group, turned out to be a running start rather than clutter, and the fifty became 643 once each could come with pictures and steps.

```
name                TEXT   NOT NULL   -- 'Weighted Dips'
muscle_group_id     TEXT   NOT NULL   -> muscle_groups.id
description         TEXT              -- 'Lean forward, elbows ~45°...'
equipment           TEXT              -- 'Bodyweight + belt', 'Barbell'
measurement_kind    TEXT   NOT NULL   -- see below
archived_at         TEXT
primary_muscles     TEXT              -- 'gluteus_maximus,quadriceps' (0015)
secondary_muscles   TEXT              -- 'hamstrings,erector_spinae' (0015)
```

**`primary_muscles` / `secondary_muscles`** (0015, 2026-10-13) are the muscles the exercise works most and the ones that help, as comma-separated anatomical names. They draw the "Muscles worked" map on the exercise's page — main muscles in the accent, helpers lighter — and `lib/muscles.ts` decides where each one sits on the figure and what it is called (`pectoralis_major` is "Chest"). Comma-separated text rather than a child table because they are only ever read whole, with the exercise, and never queried by muscle. `null` on an exercise someone made themselves, which simply shows no map.

`equipment` and `measurement_kind` are both new — `exercise-new` has a field for each.

**`measurement_kind`** is the important one, and the easiest to get quietly wrong. `set-logger` logs Dips as **`+10 kg`** and Bench Press as **`75 kg`**. Those are different meanings sharing one column. Values:

| Value | Meaning | `weight_kg` holds |
|---|---|---|
| `weight_reps` | Barbell, dumbbell, machine | The weight lifted |
| `bodyweight` | Push-ups, pull-ups | `0` |
| `bodyweight_plus` | Weighted dips, weighted pull-ups | The **added** weight only |

Without this, the "12.4 tonnes this week" on `stats-gym` silently mixes two different quantities and nothing reports an error.

### `exercise_media`

Unlimited images and videos per exercise.

```
exercise_id   TEXT      NOT NULL   -> exercises.id
kind          TEXT      NOT NULL   -- 'image' | 'video'
filename      TEXT      NOT NULL   -- RELATIVE. see below
sort_order    INTEGER   NOT NULL
```

**`filename` is relative, never an absolute path.** This is native-specific and it will bite otherwise. The image picker returns a *temporary* URI the OS is free to purge, so the file must be copied into the app's permanent document directory first. And iOS changes the app's container path between updates, so an absolute path silently breaks every image after an app update. Store the filename only; resolve the full path at render time from the document directory.

**Or `library:<key>`, for a starting-library picture** (2026-10-13). Those pictures are built into the app, so there is no file to copy and none on the phone: the row names the bundled image (`library:flat/bench-press-start`), `features/gym/media-source.ts` resolves it, and removing it soft-deletes the row without touching any file. A backup carries the row and not the picture, which every install already has. `lib/library-media.ts` is the one place that tells the two kinds apart.

### `workout_templates` and `workout_template_exercises`

```
-- workout_templates
name          TEXT      NOT NULL   -- 'Push Day'
sort_order    INTEGER   NOT NULL
archived_at   TEXT

-- workout_template_exercises   (join table, own UUID id, not a composite key)
template_id    TEXT      NOT NULL   -> workout_templates.id
exercise_id    TEXT      NOT NULL   -> exercises.id
sort_order     INTEGER   NOT NULL
```

Templates are named ordered lists (`settings-gym`). They are **not** assigned to weekdays — there is no schedule table, because the prototype has no schedule UI.

### `workouts`

One gym session.

```
workout_date   TEXT   NOT NULL   -- 'YYYY-MM-DD'
template_id    TEXT              -- nullable -> workout_templates.id
notes          TEXT              -- whole-session note
finished_at    TEXT              -- nullable; null = still in progress
```

`stats-gym` colors bars as *"purple = planned session · grey = extra"*. Since templates carry no weekday schedule, **planned simply means `template_id IS NOT NULL`** — the session came from a saved template rather than being assembled ad hoc.

### `workout_exercises`

**A new table, and the one most likely to be questioned.**

`workout-active` lists six exercises for today's session, and three of them have **no sets logged yet** — Dips shows "Tap to log", Overhead Press shows "Last: 3×8 · 40 kg". If a workout's exercises existed only implicitly through `workout_sets`, an exercise with zero sets could not appear on the screen at all. The workout needs its own ordered list, independent of whether anything has been logged.

```
workout_id    TEXT      NOT NULL   -> workouts.id
exercise_id   TEXT      NOT NULL   -> exercises.id
sort_order    INTEGER   NOT NULL
note          TEXT                 -- nullable

UNIQUE (workout_id, exercise_id) WHERE deleted_at IS NULL
```

It also solves the second problem: `set-logger` writes a note — *"Felt strong — try +12.5 kg next session."* — and `exercise-detail` shows that note against **one exercise within one session** (*"Paused reps, felt solid"*). That note has no home on `workouts` (whole session) or `workout_sets` (single set). It belongs here.

The "3/6 done" progress on `workout-active` is derived: exercises in this workout that have at least one set, over the total.

### `workout_sets`

```
workout_exercise_id   TEXT      NOT NULL   -> workout_exercises.id
set_number            INTEGER   NOT NULL
part_number           INTEGER   NOT NULL   DEFAULT 1
reps                  INTEGER   NOT NULL
weight_kg             REAL      NOT NULL   -- meaning depends on measurement_kind

INDEX (workout_exercise_id, set_number, part_number)
```

Hanging off `workout_exercises` rather than carrying both `workout_id` and `exercise_id` keeps a set from ever referring to an exercise that is not in the workout.

**A row is a *part*, not a set** (added 2026-09-20, migration `0008_set_parts`). Dropping the weight without racking the bar — `8 × 14 kg` straight into `4 × 12 kg` — is one set holding two pieces of work. Writing it as two rows with two `set_number`s would claim a rest that never happened and make a five-set session count as ten, so rows sharing a `set_number` under one `workout_exercise_id` are one set, ordered by `part_number`.

`part_number` defaults to 1, which is why the migration is additive and touched nothing: every row written before it *was* a one-part set.

The distinction only matters in two places. Anything that **sums or maximises** — volume, top set, total reps, personal records — reads the flat list of rows and is correct without knowing a set was split, because the rows are exactly the pieces of work. Anything that **counts sets or draws one** has to group first; `countSets` and `groupSets` in `src/lib/sets.ts` are that grouping, and every `sets.length` that meant "how many sets" now goes through them.

---

## Cardio

### `cardio_types`

Called "sections" in the prototype (`cardio-types`, `cardio-type-new`).

```
name                       TEXT      NOT NULL   -- 'Running'
description                TEXT                 -- new; 1l has a field for it
kind                       TEXT      NOT NULL   -- 'walking' | 'running' | 'trail' | 'cycling' (0010)
is_default                 INTEGER   NOT NULL   -- 0/1
weekly_distance_goal_m     INTEGER              -- nullable
weekly_session_goal        INTEGER              -- nullable
sort_order                 INTEGER   NOT NULL
archived_at                TEXT
```

**`kind` is the calorie model, and the name cannot carry it.** The user names
an activity — "Ride Bike", "Sand Beach Running" — and the kind says what it is:
walking, running, running on rough ground, or cycling. Added in `0010`. Every
activity that existed before it was given a kind from its name (cycling first,
so "Mountain bike" is a ride; then trail, hike, sand, beach, mountain; then run
and jog), and anything unclear became `walking`, the lowest estimate. Settings
→ Cardio → an activity is where a wrong guess is corrected.

`0010` also adds the four defaults — Walking, Running, Trail running, Cycling —
to an install seeded before it, skipping any kind the user already has. On a
fresh install it adds nothing: migrations run before the first-run seed, which
creates the same four itself.

### `cardio_sessions`

```
cardio_type_id              TEXT      NOT NULL   -> cardio_types.id
session_date                TEXT      NOT NULL   -- 'YYYY-MM-DD', local day of start
status                      TEXT      NOT NULL   -- 'recording' | 'paused' | 'completed'
started_at                  TEXT      NOT NULL   -- ISO 8601
ended_at                    TEXT                 -- nullable until finished
duration_seconds            INTEGER   NOT NULL   -- moving time, excludes pauses
distance_m                  REAL      NOT NULL
calories                    INTEGER              -- nullable
notes                       TEXT

-- optional per-record targets, set on 1m before starting
target_distance_m           REAL
target_duration_seconds     INTEGER
target_calories             INTEGER
target_pace_s_per_km        INTEGER
```

Three things worth calling out:

**`status` exists so a run survives the app being killed — and is now used for it.** The row is written as `recording` the moment Start is pressed, the route is appended every few seconds, and the totals and the `recording` / `paused` status are checkpointed on pause, on resume and every fifteen seconds. Finish sets `completed`. A killed app loses at most the unflushed tail; the next launch finds the open row and puts the session back **paused**, because whether you kept moving while the app was dead is not something it can know.

**Only `completed` rows are history.** `sessionsQuery` filters on it, once, for every reader — Graphs, the streak, the day view, Today, the Cardio tab — so a run still in progress never appears in a total.

**`calories` is stored, and equals the model.** Finish computes it with `timelineCalories` from the saved points and the whole seconds the row stores — exactly what the details window recomputes — so the calorie curve ends on the stored number. See [Calories](#calories-a-met-model-per-kind) below. Sessions saved before the model keep the number they were saved with; their curve is scaled to it.

**Pace is not stored.** It is `duration ÷ distance`, computed on read. A stored pace column goes stale the first time a session's distance is edited, and nothing reports it.

**The `target_*` columns** hold the one target chosen before Start — calories, distance or duration; never two. `lib/cardio-target.ts` reads and writes them as a single union so nothing above the repository can hold two at once. `target_pace_s_per_km` is no longer written: the UI speaks speed, not pace. These are per-session targets and are unrelated to the weekly goals on `cardio_types`.

### `cardio_track_points`

The GPS trace. One row per position fix.

```
session_id     TEXT   NOT NULL   -> cardio_sessions.id
recorded_at    TEXT   NOT NULL   -- ISO 8601
latitude       REAL   NOT NULL
longitude      REAL   NOT NULL
altitude_m     REAL
accuracy_m     REAL              -- used to reject bad fixes
speed_mps      REAL              -- as reported by the OS
moving_seconds REAL              -- moving time at this fix, pauses excluded (0010)
segment        INTEGER NOT NULL  -- 0, then +1 after every resume (0010)
```

**`moving_seconds`, because a gap between fixes is not a pause.** With a 5 m
distance filter, standing still produces no fixes either, so the charts' time
axis cannot be recovered from `recorded_at`. Null on points saved before
`0010`, which fall back to their wall-clock offset.

**`segment`, so a pause is never a distance.** The first fix after a resume
starts from zero rather than from the last fix before the pause — the walk to
the café and back is not part of the run — and the map draws one line per
segment instead of a straight line across the break. The same rule
(`acceptFix` in `lib/cardio-series.ts`) accumulates the distance live and
rebuilds it from the saved points, so the two can never disagree.

Only accepted fixes are saved, and a coordinate that is not a finite number is
rejected as inaccurate before anything measures from it.

> **Decision — a table of points, rather than an encoded polyline on the session row.**
>
> A polyline is far smaller and simpler to back up, but it has to be rewritten in full on every fix while recording, and it loses the raw accuracy values that distance filtering depends on. A table appends one row per second and survives a crash mid-run.
>
> Size is not a real objection: a 45-minute run at one fix per second is ~2,700 rows; four runs a week for a year is ~560,000 rows, on the order of 35 MB. That is fine for SQLite. If backup archives ever get uncomfortable, points can be downsampled on finish — but compressing before there is a problem is the kind of optimization that causes one.
>
> `deleted_at` is carried for consistency but points are never individually deleted; they go when their session does.

### Run alerts: nothing stored

What a session has already announced — the kilometres, and whether its
target was reached — is state, and it has to survive the app being killed:
a session put back after a crash must not announce "1 km, 2 km…" again. It
is **not** a column. It is rebuilt from the session's own saved route and
figures when the session is put back (`ledgerForRestore` in
`lib/cardio-alerts.ts`): every whole km the saved route has passed was
announced when it was passed, and the target is reached if the saved figures
reach it. Storing it would be storing a value derived from the rows beside
it, which is the one thing this schema does not do; derived, it cannot
disagree with the route it describes.

### Calories: a MET model per kind

`kcal = MET × body weight (kg) × hours`, summed over one-minute buckets of
moving time, in `lib/cardio-energy.ts`. The values are cited in the file:

- **Walking, running, cycling** — MET by speed band from the 2024 Adult
  Compendium of Physical Activities, interpolated between band midpoints.
  Every curve starts at standing still (1.3 MET), so a stop at a crossing
  never scores as running.
- **Uphill** — the ACSM metabolic equations' grade term, walking or running
  gait. Not applied yet: phone GPS altitude is too noisy at a five-metre step
  to give a grade worth trusting, so the recorder passes flat.
- **Trail** — the running model with Soule & Goldman's terrain coefficient
  (1.2, between dirt road and heavy brush) on the movement part only, as
  Pandolf applies it.

Body weight is the latest logged on or before the session's date, or 70 kg
when none is — said on the live window, with a hint to log one on Today.

---

## Names copied for reading — added in `0012`

Decided 2026-09-26: the exported `.db` should be readable on its own. Open a
backup in any SQLite viewer and `hour_entries` used to show a `category_id`
UUID beside each number; it now shows `category_name` too.

| Table | Copied names | From |
|---|---|---|
| `hour_entries`, `hour_category_targets` | `category_name` | `hour_categories` |
| `nutrition_entries`, `nutrition_field_targets` | `field_name` | `nutrition_fields` |
| `food_nutrition` | `food_name`, `field_name` | `foods`, `nutrition_fields` |
| `saved_meal_items` | `saved_meal_name`, `food_name` | `saved_meals`, `foods` |
| `meal_items` | `meal_name`, `food_name` | `meals`, `foods` |
| `meal_values` | `meal_name`, `field_name` | `meals`, `nutrition_fields` |
| `exercises` | `muscle_group_name`, `measurement_name` | `muscle_groups`, `measurement_options` |
| `exercise_links`, `exercise_media`, `workout_exercises` | `exercise_name` | `exercises` |
| `workout_template_exercises` | `template_name`, `exercise_name` | `workout_templates`, `exercises` |
| `workouts` | `template_name` (null for an unplanned session) | `workout_templates` |
| `workout_sets` | `exercise_name` | `exercises`, through `workout_exercises` |
| `cardio_sessions` | `cardio_type_name` | `cardio_types` |
| `pins` | `item_name` | whichever table `kind` names |

Not copied: `cardio_track_points` — a row per GPS fix, thousands per run, whose
session is one lookup away — and tables that point at nothing.

**Why this does not break the rule below.** A copied value is normally refused
because it goes stale on the first rename and nothing says so. These are kept
by the **database**, not the app: `0012` adds three kinds of trigger —

- `trg_<table>_names_insert` fills the copy the moment a row is written;
- `trg_<table>_names_move` refreshes it when a row is pointed at a different
  parent (only when an id actually changed);
- `trg_<parent>_rename` rewrites every copy when the original is renamed (only
  on a real rename — saving a colour leaves them alone).

The app never writes these columns and never reads them. Every screen still
reads a name from the row it belongs to, which stays the one source of truth;
the copies exist for people reading the file. So no code path — today's or one
written later — can forget to keep them in step.

**Two things a later migration must never break**, both enforced by
[`readable-names-migration.test.ts`](../src/db/__tests__/readable-names-migration.test.ts):

1. **The triggers must survive.** When drizzle-kit changes a column's type it
   rebuilds the table — create, copy, drop, rename — and dropping a table drops
   its triggers. The copies would then stop updating with no error. The test
   checks all 44 triggers exist after whichever migration is last, so that
   rebuild fails the suite instead; the fix is to recreate the triggers in the
   same migration.
2. **One statement per breakpoint.** On the phone each chunk between
   `--> statement-breakpoint` markers goes through `prepareSync`, which runs
   the first statement and silently drops the rest. The test applies
   migrations the same way, so a merged chunk fails there too.

---

## Nothing derived is ever stored

Every value below is computed on read. None of them gets a column. (The
`…_name` copies above are the one deliberate exception, and the triggers are
why they are safe.)

| Value | Screen | Computed from |
|---|---|---|
| Pace (`6:16 /km`) | Graphs | `duration_seconds ÷ distance_m` |
| Average speed (`9.1 km/h`) | cardio summary, details, week | total distance ÷ total **moving** time — never an average of speeds |
| Speed per minute, calorie curve, per-km splits | session details | Rebuilt from the saved points (`lib/cardio-series.ts`) |
| Week totals, average per cardio day | Cardio tab | `lib/cardio-stats.ts`; the per-day average divides by distinct days, not sessions |
| Gym volume (`12.4 t`) | `home`, `stats-gym` | `Σ reps × weight_kg` |
| Times done / best weight / avg reps | `exercise-detail` | Aggregates over that exercise's sets |
| "Last: 3×8 · 40 kg" | `workout-active`, `set-logger` | Most recent prior session for that exercise |
| "3/6 done" | `today`, `workout-active` | Exercises with ≥1 set, over total |
| Live speed | live window | Distance over the last 30 s of moving time |
| Streak (🔥 12) | every root screen | See below |

### Two of these need a rule, not just a formula

**Volume, for bodyweight exercises.** `weight_kg` holds the *external* load: the plates on the belt for `bodyweight_plus`, and zero for `bodyweight`. So volume undercounts bodyweight work — thirty push-ups contribute nothing to the weekly tonnage.

The alternative is storing the user's body weight in `settings` and folding it in. That is more accurate but introduces a number that changes over time and would have to be versioned to keep history correct.

**Recommendation for v1: count external load only**, and label the stat "volume" rather than implying it is total work moved. It is at least *consistent*, which a half-applied body weight would not be. Revisit if the number feels wrong in use.

**Streak.** The prototype shows `🔥 12` on every root screen but never defines it. It needs a product decision before it can be computed.

**Recommendation:** a day counts if **any** entry exists for it in any domain — hours, nutrition, a workout, or a cardio session. The streak is the run of consecutive counting days ending today, or ending yesterday if today has nothing logged yet (so it does not read as broken at 9am).

---

## Indexes

Beyond the primary keys and the partial unique indexes already listed:

```
hour_entries          (entry_date)
nutrition_entries     (entry_date)
exercises             (muscle_group_id)
workouts              (workout_date)
workout_exercises     (workout_id)
workout_sets          (workout_exercise_id, set_number, part_number)
cardio_sessions       (session_date)
cardio_sessions       (cardio_type_id, session_date)
cardio_track_points   (session_id, recorded_at)
```

Everything is read by date range — Home rolls up a week, a month, or a year — so the date columns carry the load.

---

## `meal_values` — added in `0001`, and **no longer used**

```
meal_values
meal_id, field_id, value  (+ the four entity columns)
```

**Added on a misreading, and superseded 2026-09-18.** The meal sheet let a
hand-typed figure override the computed one, and that was taken as deliberate —
so this table existed to hold the typed figure. It was not deliberate. A meal's
totals **are** the sum of its foods, which is what the note on `meals` said all
along: correcting a food corrects every meal containing it.

Nothing writes to it or reads it. The table stays because a shipped migration
is never edited, and an unused table costs less than rewriting history.

**Where the two kinds of value actually live:**

| What | Where |
|---|---|
| A meal's totals | Nowhere — computed from `meal_items` and `food_nutrition` |
| A value logged with no meal behind it | `nutrition_entries` |

`nutrition_entries` had never been written to until now: "Add a value"
fabricated a meal named after the field with no ingredients in it. That is what
made a meal's totals look like something typed rather than something summed.

---

## First-run seed

A fresh install must be usable immediately. Guarded by `settings.seeded_at`.

| Table | Seeded with |
|---|---|
| `settings` | One row of defaults |
| `muscle_groups` | The seven, in order |
| `measurement_options` | The three built-ins, keyed by their `MeasurementKind` |
| `hour_categories` | Dev, Gym, Sleep — with colors |
| `nutrition_fields` | Kcal, Protein (g), Carbs (g), Fat (g) |
| `cardio_types` | Walking and Running, both `is_default` |
| `exercises`, `foods`, `workout_templates` | **Nothing.** These libraries are personal. |

Implemented in [`src/db/seed.ts`](../src/db/seed.ts), run by the gate in `app/_layout.tsx` once migrations report success.

Seeding is a normal insert on first run, **not a migration**. Migrations must stay idempotent across versions; seed content is allowed to change between releases without rewriting history.

**`measurement_options` ids are not UUIDs.** The three built-ins use the `MeasurementKind` strings — `weight_reps`, `bodyweight`, `bodyweight_plus` — as their primary keys, because `exercises.measurement_kind` stores that id and the three bases are what volume arithmetic branches on. A random id would sever an exercise from the way it is measured.

**No targets are seeded.** No rows are written to `hour_category_targets` or `nutrition_field_targets`. A target is a goal, and a seeded one presents a guess as a decision the user made; no row means no goal, which is different from a goal of zero. Structure — names, units, colours, order — is what makes the app usable on first launch.

**The whole seed is one transaction**, with `seeded_at` written inside it, so a process killed mid-write leaves an unseeded database that retries cleanly rather than a half-filled one that never will.

---

## What this schema does not cover yet

Known gaps, recorded so they are not rediscovered as surprises:

1. **Logging a past day.** Every entry table supports any `entry_date`, so the data side is fine — but no screen offers it. `today` is always today and `day-details` is read-only. This will be wanted.
2. **Nutrition configuration.** No Settings screen; `daily_target`, `unit` and ordering have nowhere to be edited.
3. **Backup and restore.** ~~A row with nothing behind it.~~ Done: the export is one SQLite file with every media file inside it, in a `backup_media` table that exists only in the copy — see `db/backup-media.ts`. `cardio_track_points` and exercise clips are the parts that dominate its size.
4. **Empty states.** On day one the library is empty, the charts have no data, and `muscle-groups` shows seven groups with zero exercises each. Undesigned.
5. **Map tiles.** `cardio_track_points` stores the route; drawing it needs a maps library and a Google Maps Android API key, which is a build-time concern rather than a schema one.
