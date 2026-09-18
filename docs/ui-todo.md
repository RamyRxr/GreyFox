# UI pass — issues and fixes

Audit of the UI build after the first run on a real device. Ordered by severity.

Status is kept current as items land: **fixed** · **open** · **deferred** (blocked on
something that has not been built yet).

---

## 1 · Things that look interactive and do nothing

The worst category, because the screen gives no hint that it is inert.

| # | Issue | Status |
|---|---|---|
| 1.1 | **`set-logger` sets cannot be edited.** `TextCell` accepts `value` and `onChangeText` and renders a `<Text>`. Typing is impossible and the `update()` handler is dead code. | fixed |
| 1.2 | **`today` grid cells cannot be edited.** `GridCell` wraps a `<Text>` in a `Pressable` whose `onPress` was never passed. The app's main write surface accepted no input at all. | fixed |
| 1.3 | **Edit mode's remove buttons do nothing.** `onRemove` was never wired. | fixed |
| 1.4 | **Nine `onPress={() => {}}` rows** across Settings — tappable-looking rows that swallow the tap. | fixed |
| 1.5 | **Every "Add …" affordance is inert** — add category, add exercise, add field, new template, add activity. | fixed |
| 1.6 | **Rest timer is static text.** `1:30` never counts down. | fixed |

## 2 · Wrong output

| # | Issue | Status |
|---|---|---|
| 2.1 | **Volume shown in tonnes.** Should be kilograms — the unit everything else in the app uses, and the unit sets are logged in. | fixed |
| 2.2 | **`CardLabel` prints garbage for interpolated titles.** It called `String(children)` on a React children array, so `day-details` rendered `HOURS · ,18.0, H`. | fixed |
| 2.3 | **Mock data contradicts itself.** `exerciseCountByGroup` claims Chest has 6 exercises; the `exercises` array has 4. Tapping Chest showed a different number than the tile. | fixed |
| 2.4 | **`record-live` pace climbs forever.** Distance was a constant while the clock ticked, so pace rose every second instead of holding. | fixed |
| 2.5 | **`record-live` calories hardcoded** to 248 regardless of duration. | fixed |
| 2.6 | **Streak hardcoded to 12** on every root screen. | fixed |

## 3 · Unreachable or dishonest UI

| # | Issue | Status |
|---|---|---|
| 3.1 | **`workout-empty` was unreachable.** `started` was initialised `true` and nothing set it false, so the empty state existed but could never render. | fixed |
| 3.2 | **`day-details` always drew a cardio card**, even for a day with no session. | fixed |
| 3.3 | **`RowGroup`** was exported and did nothing. | fixed |
| 3.4 | **Charts had no empty state.** A week with no data drew an empty axis with no explanation. | fixed |

## 4 · Native behaviour that was missing

| # | Issue | Status |
|---|---|---|
| 4.1 | **The keyboard covered inputs.** No `KeyboardAvoidingView`, so the note field on `set-logger` and the lower fields on every form were hidden once focused. | fixed |
| 4.2 | **No keyboard dismissal.** Nothing closed the keyboard on tapping away. | fixed |
| 4.3 | **Numeric fields used the text keyboard** in places, making entry slow. | fixed |

## 4b · The store selectors looped

Reported on device as `Maximum update depth exceeded`, pointing at
`today/_layout.tsx` — which had nothing to do with it.

Zustand compares the previous and next selector result with `Object.is`. Every
selector that *built* something — `.filter()`, `.sort()`, `?? {}`, a fresh
object — returned a new reference each call, so the store looked changed on
every render, which re-rendered, which built another new reference.

Selectors now return a raw slice of state and nothing else; all filtering and
shaping happens in a `useMemo` keyed on that slice. The rule is written at the
top of `features/hours/index.ts`, where it is most likely to be read before the
mistake is repeated.

## 6 · Polish pass — headers, streak strip, rewards

Applied from the three design prompts. See [`design-system.md`](design-system.md)
for the rules these established.

**Structure**
- Headers standardised into `root` / `page` / `modal`. The streak flame is now
  root-only; it was on the workout and running screens where it meant nothing.
- `day-details` got a real `‹ Tue, Aug 19 ›` stepper instead of a lone chevron
  that read as a disclosure arrow.
- The Week/Month/Year control moved out of the stats headers into its own
  full-width row, identically on all three screens.
- **New `DayStrip`** — seven day circles with streak states, week stepping, and
  tap-to-open. Used on Today *and* as the day picker on `day-details`, replacing
  two different day-selector patterns with one component.

**Information that existed but was never shown**
- Hours as a stacked bar above the editable grid — glanceable, without giving
  up the ability to type.
- Per-set delta chips on `set-logger`, against the best previously recorded.
- Last-performed date and weight on every exercise row.
- Per-group volume bars on the muscle-group tiles.
- Weekly-goal progress on each cardio activity — the goal was collected in
  Settings and never visualised anywhere.
- Week-over-week delta chips and sparklines on Home.
- PR badges on gym history and on cardio records; a trophy row on exercise
  detail.
- Time-remaining estimate on the workout screen.
- Version, streak and last-backup status at the top of Settings.

**Reward and motion**
- Gold as a second accent, so purple stops meaning four things at once.
- A full PR celebration — light burst, gold pulse, auto-dismiss.
- The rest timer is finally visible: a chip that follows you across screens.
- Streak as a hero number that counts up, with the day circles beneath it.
- Weekly recap card on Today, dismissible.
- Day circles light with a flame sweeping up from the bottom; an unlogged today
  pulses gently.
- Eased progress bars, animated chart draw-in, set-complete bounce.
- A 1px light top edge on every raised surface.

**Lap splits** on the recording screen, stored as elapsed times so each lap is a
subtraction rather than a second clock that could drift.

---

## 5 · Deferred — blocked on later work

| # | Issue | Blocked on |
|---|---|---|
| 5.1 | Goal lines on `stats-hours` | Drawn now from `targetHoursPerDay`, but only for the week view — month and year need real bucketing from `src/lib/dates.ts` |
| 5.2 | Tap a chart point to open `day-details` | Real data; the chart library's touch handler needs a date per point |
| 5.3 | The map on `record-live` | `react-native-maps`, an API key, and a development build |
| 5.4 | Real persistence | SQLite + Drizzle. Everything currently lives in an in-memory store that resets when the app restarts. |
| 5.5 | Form validation | React Hook Form + Zod, which land with persistence |
| 5.6 | Drag to reorder | No drag library yet; rows show their order and can be moved with arrows |

---

## What "working" means during the UI pass

There is no database yet, so every edit lives in an in-memory store
(`src/stores/app-data.ts`) that resets when the app restarts. That is expected.

The important part is the **seam**: screens never touch that store directly. They
call hooks in `src/features/*`, exactly as described in `architecture.md`. When
SQLite arrives, those hooks change and the screens do not.

That seam is the actual deliverable of this pass — the working inputs are how we
prove it holds.

---

# Round 2 — after the first real data test (2026-09-18)

Found by using the app with an **empty** database for the first time. Most of
these were invisible while the seed shipped 23 invented foods.

## 6 · Fixed

| # | Issue | Commit |
|---|---|---|
| 6.1 | An empty food library could not be escaped — the meal sheet hid the portion editor, and the "New food" button lives inside it. Settings hid "Add meal" the same way | `fix: let an empty food library be escaped from` |

## 7 · Nutrition — the model is wrong, not just the layout

### 7.1 · Meal totals must be derived, never typed

**Reverses migration `0001`.** `meal_values` was added because the meal sheet
let a hand-typed figure override the computed one, and that was read as
deliberate. It is not: a meal's totals are **the sum of its foods**, full stop.

- Totals in the meal window become read-only, computed by `totalsForItems`
- `meal_values` stops being written. The table stays — a shipped migration is
  never edited — but nothing uses it
- `docs/data-model.md` was right the first time and its note should be restored

### 7.2 · "Add a value" is a separate thing, and its table already exists

Beside "Add meal" on Today. It logs a value against the **day**, with no meal
behind it — which is exactly what `nutrition_entries` was created for and why
nothing has ever written to it.

- Wire "Add a value" to `nutrition_entries`
- `useNutritionTotals(date)` becomes **meals + direct entries**, which is what
  the schema note on that table already says

## 8 · The new-meal window, redesigned

Current layout is a name box, a description box, a chip row, and a flat
`VALUES` list of editable numbers. Every part of that is wrong.

- **8.1 — A chosen food becomes a card**, not a chip: its name, its per-100 g
  values underneath, and the **weight in grams** as the input, in the place the
  three stepper buttons occupy now. Match the food cards in
  `settings/foods-meals`
- **8.2 — The `VALUES` section becomes one totals card**, styled like the day
  total on "what you ate". Read-only, because of 7.1
- **8.3 — A "+ value" button under that card.** It offers the nutrition fields
  the user's foods actually carry, and adding one shows the sum across the
  foods in this meal that have it
- ~~**8.4 — Name and description need designing**~~ **done** — a title and a
  caption, unboxed, rather than two labelled form fields
- ~~**8.5 — Split layout**~~ **done** — `SectionDivider` chapter breaks replace
  the three boxed panels, matching `template-form-sheet` and Gym settings

## 9 · Everything that adds something should be a window

The app has pages for *viewing* and windows for *doing*, except where it does
not. These are still routes and should be sheets:

- `gym/exercise/new` and `gym/exercise/[id]/edit` — `ExerciseFormSheet` already
  exists and both pages duplicate it
- Add food, add meal, create template, pick exercise — audit each
- The meal screen reached from Today's nutrition section

**Most of the components already exist** (`exercise-form-sheet`,
`food-form-sheet`, `meal-form-sheet`, `exercise-picker`). This is mostly
routing, not new UI — but it is **not** a small change, and here is the real
shape of it.

### What actually has to move

`gym/exercise/[id]/index.tsx` **stays a page**. It is for *seeing* an exercise,
and the rule is pages for viewing, windows for doing. Only these two go:

| Route | Opened from |
|---|---|
| `gym/exercise/new` | `gym/index.tsx:204`, `gym/group/[groupId].tsx:131` |
| `gym/exercise/[id]/edit` | `gym/group/[groupId].tsx:99` |

### Why it is not a one-liner

`ExerciseFormSheet` takes **twelve props** — groups, measurement options,
media, `onAddGroup`, `onAddMeasurement`, `onAddMedia`, `onRemoveMedia`,
`onSave`, plus open/close state and a remount key. Today `settings/gym.tsx` is
the only screen that wires all of that, and it does so twice.

Converting means two more screens each grow that wiring, or the sheet and its
wiring get lifted into something both can mount. The second is the right
answer and is a real piece of design, not a find-and-replace.

**Do this as its own focused run.** A half-converted version leaves the Gym tab
with dangling routes and an Add button that does nothing.
