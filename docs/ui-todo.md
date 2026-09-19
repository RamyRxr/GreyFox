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

## 9 · Everything that adds something should be a window — **done**

Adding and editing an exercise were routes. Both were only a full-screen
wrapper around `ExerciseFormSheet`, which already existed.

**Solved by making the form wire itself.** `ExerciseFormHost` takes three props
— is it open, which exercise, and which group to preselect — and pulls the
other twelve from `features/gym` internally. Three screens now open the form
without importing eight hooks each.

That was the actual obstacle. The sheet needed groups, measurement kinds,
media and four callbacks, so every screen wanting it repeated the same wiring:
three copies to drift, three to update when the form grows a field.

| Was | Now |
|---|---|
| `gym/exercise/new` | `ExerciseFormHost` on the Gym tab and on a group |
| `gym/exercise/[id]/edit` | `ExerciseFormHost` on a group and on the detail page |

`gym/exercise/[id]` **stays a page** — it is for seeing an exercise, and the
rule is pages for viewing, windows for doing.

Media is empty while creating, as it was before: a photo attaches to an
exercise id, and a new exercise has none until it is saved.

### Still routes, and deliberately

`today/workout`, `today/record`, `gym/history` and the settings screens are
places you *go*, not things you *do*. They keep their own back stack.

## 10 · Nutrition, second pass — windows, and what a card is for

### 10.1 · One window, one width — **done**

`WindowFrame` (`components/layout/window-frame.tsx`). Three windows on this
screen had each picked their own width, padding and close button, so the same
act — open a thing, fill it in, close it — looked like three mechanisms.

Two sizes, **one width**: `medium` floats, `max` fills the screen but for a
margin. Only the vertical margin varies, because on a phone the horizontal
padding *is* the width.

It is the counterpart to `SheetFrame`, which stays what it is: a full-screen
push with a back caret, for places you **go**. This is a window laid over where
you already are, with an X, for things you **do**.

### 10.2 · The unit chip asks, it no longer decides — **done**

Today → Nutrition → edit mode. Tapping a cell's unit chip used to *cycle*
kcal → g → mg → L. Three things were wrong with that: every choice was a guess
about how many taps away it was, there was no way back if you overshot, and
each tap **wrote** — so getting from kcal to L stored two units you never
wanted on the way.

`UnitPicker` (`components/ui/unit-picker.tsx`) is a small window with the four
laid out at once and an X. One tap is one decision.

### 10.3 · "What you ate" is now the day's window — **done**

- A `max` window titled **Today's Meals & Foods**, or `Meals & Foods` with the
  date when it is not today. The old head spent the largest text on the screen
  restating the date you were already on — and this screen has moved to any
  date since that title was written, so "Today's" had to stop being unconditional
- Day-total names go from 12pt `textMuted` to 13.5pt `textSecondary`. The name
  is what makes the number mean anything; at footnote size the table was four
  numbers you had to remember the order of
- **The logged card is the library's meal card.** Name, what it comes to as
  four value pills, then what is on the plate — three foods with their weights,
  `+N more` past that. It was a name, a note and a run-on string of values,
  which never showed what was *in* the meal at all
- Pencil and bin come off the card. The whole card opens the meal, because
  correcting a weight and deleting the meal are both decided after looking at
  it, and both live in the window it opens now

### 10.4 · "Add a value" becomes "Add a food" — **done**

It logged a bare number against the day with nothing behind it: 30 g of
protein, from nowhere. That kept the total honest and threw away the only thing
that makes a total worth having later.

`FoodEntrySheet` logs **one food at one weight**, as a meal of one named after
the food. It keeps its link to the library, so correcting the food corrects
every day it appears on, and it reads back as "Banana 120 g".

**This reverses 7.2**, which wired that button to `nutrition_entries`. The
table still exists and `useNutritionTotals` still sums it, so anything logged
that way still counts — nothing writes to it any more. `useAddNutritionEntry`
is left in place for the same reason: the day total is meals *plus* entries,
and that is still what the data model says.

### 10.5 · The meal window reads like a record — **done**

Name row, a dashed rule, then **what is in this meal** written out in words,
three foods to a line. The contents line is the one thing that tells two
versions of "Lunch" apart and it was only visible by scrolling to the section
that produces it.

Sections reordered to the order the questions are asked in: what is this, what
does it come to, where do I start from, what is in it. "What it comes to" was
last, under the food cards — which put the one figure you open a logged meal to
check at the very end of the window.

**Delete lives here now**, beside "Save this as a meal". It is the one confirmed
destructive action in the app: everywhere else deletes on the tap and offers an
`UndoBar`, which is the better trade, but this button closes the window it is
in — there would be nothing left on screen to hang the undo on, and a logged
meal has no restore behind it the way an archived food does.

## 11 · Nutrition, third pass — affordances

Everything here came from using the second pass. The theme is the same in each
case: a control that does not look like what it is.

### 11.1 · A field that looks like a field — **done**

`LineField` (`components/ui/line-field.tsx`). The meal window's name and note
were bare text on the background — no label, no border, only a placeholder — on
the reasoning that a box around a heading tells you to enter data into
something the placeholder has already explained.

Wrong in use: with nothing to distinguish them from a caption, they read as a
heading and a subtitle and never got tapped. A field that is not recognisable
as a field is not a field.

A name above, a surface under, and a rule along the bottom that turns accent
while it has focus — three signals, and still far lighter than a full box.

### 11.2 · One table for one kind of number — **done**

`ValueTable` (`components/food/value-table.tsx`). The day total, what a meal
comes to and what a portion comes to were the same table written three times,
and had already drifted: two put the value *above* the name and left the
columns ragged against the left edge. Same figure, three readings.

### 11.3 · The windows — **done**

- `WindowFrame` loses its `max` size. Every window now hugs its contents and
  caps at the screen, so a day with two meals on it is a window two meals tall
  rather than a screenful of nothing
- **Add a meal / Add a food are pinned in the footer.** They were the last
  thing in the body, so on a busy day the way to add a seventh meal was below
  the other six
- `WindowFrame` gains an `actions` slot in the head. Save-as-recipe and Delete
  moved there from the bottom of the meal window's body, where they sat between
  the last section and the footer and read as two more form controls
- The meal window's footer reads **Save changes** when it is editing one

### 11.4 · What it comes to, and what you choose to see — **done**

- The card is `ValueTable` now, so it is the day total exactly
- It is always there, reading dashes before anything is picked. A card that
  appears out of nowhere on the first food is a worse surprise than one that
  was always there
- **"New value" is gone from this window** and the pencil on the card's corner
  replaces it. Editing shows every value you have ever defined, the ones this
  meal has nothing to say about at low opacity; tapping one adds it to the
  reading and its figure comes from whichever foods carry it
- Which values are shown is stored as the *exceptions* — `hidden` and `extra` —
  so the default keeps working as the weights change underneath it. It is
  window state, not a column: this is a way of looking at a meal, not a fact
  about one

### 11.5 · Recipes are ingredients, not templates — **done**

Choosing a saved meal used to **replace** everything already picked, which made
"toast and the usual shake" impossible to log as one meal. They are toggle
chips now and a recipe *adds* its weights: two recipes that both contain rice
give one line of rice at the combined weight, and unpicking one subtracts
exactly what it added.

The head's bookmark icon writes the current meal to the library, so it appears
in that row immediately.

### 11.6 · The food window — **done**

- A window at the shared width, chapter breaks instead of three raised panels
- Name and note become `LineField`s. The photo button is unchanged
- Carried-value chips trade their dot for a rule in the value's colour, at the
  width of the word — the dot was a second roundel inside a pill that already
  had a background
- **The per-100 g inputs are a grid.** One row per value — dot, name, a
  bordered box, a stranded unit — was a box inside a card inside a panel, and
  eight of them ran off the bottom of the screen. Three across, in the day
  total's shape: name, coloured rule, figure. The cell *is* the input, and its
  border goes accent while it has the caret
- The new-value form's name and target drop from 54pt to 42pt, and the four
  unit boxes become pills sized to the word. "g" is one character and had a
  quarter of the row
- The target box is now `UnitInput`, which its own doc had been asking for:
  "the food form still carries the older shape; it is the obvious next call
  site whenever that screen is revisited"

### 11.7 · "New food" is a plus — **done**

At the end of a row of chips that each say the name of a food, a chip saying
"New food" reads as a food called New Food.

## 12 · Nutrition, fourth pass — the card takes the shape of its contents

### 12.1 · The underline loses; the box wins — **done**

`LineField` is gone and `Field` (`components/ui/field.tsx`) absorbed it.

Three versions of the same two inputs in as many passes: bare text, then a rule
along the bottom, now a closed box. The underline failed for the same reason
the bare text did — a line under a word reads as a divider between two pieces
of text as readily as it reads as a field, so the name and the note still
looked like a title and a caption.

A closed box is the shape people have been taught means "type here", and there
is no clever version of that worth the ambiguity. The border and the label go
accent together on focus; that is the only moving part.

**`Field` was already the app's labelled input** — used by the gym and cardio
forms — so the new behaviour went there rather than beside it. Those three
screens get it for free: a real focus state, `TextField`'s local text state
instead of a fully controlled input, and a 44pt field where they had 32.

### 12.2 · The photo belongs beside the name — **done**

It had a row of its own next to the note, which gave the least important thing
on the form its own line. A food is recognised by its name and its picture
together. The square is the one fixed-width thing on the form, so it takes the
end of the line and the name takes the rest.

### 12.3 · The per-100 g grid, tighter — **done**

Three across with 8pt of padding gave "31 g" a 135pt cell to sit in the middle
of: a grid mostly made of the space around its numbers. Four across now,
matching the table it is the editable twin of, and centred so a last row of two
sits under the middle rather than hugging the left edge.

### 12.4 · A card shaped like what is in it — **done**

Four values make a rectangle. A fifth used to open a second full-width row with
three columns of nothing in it — a card two thirds empty, and the emptiness
read as data missing rather than as a value having been added.

The last row is now only as wide as it is full, centred under the one above:
five values make a **T**, six a wider one, seven wider still, and eight square
the card off again. Rows of four after that, so it generalises past eight
without a special case.

Two details that make it hold together:

- **The padding lives on the column, not on the row.** A row with side padding
  makes its columns narrower than the row above by a fixed amount, so a
  half-width bottom row would no longer line up under the top one
- **Only a partial row is centred.** A full second row keeps `alignSelf:
  'stretch'`; centring one with no width of its own collapses it to the width
  of its contents, which is how eight values would have failed to square up

Columns are separated by dashed rules, drawn as a stack of small marks rather
than as `borderStyle: 'dashed'` — React Native renders a dashed single edge as
a solid line on Android, which is the platform this is built for.

### 12.5 · Day total gets the pencil too — **done**

`useVisibleValues` moved out of the meal window and into `value-table.tsx`
beside the table it drives, so the day total and a meal's summary share one
rule for what shows. A day is measured in whatever the foods eaten on it carry,
which is not the same set from one day to the next — so which values you want
in front of you is a decision there as well.

## 13 · Hiding is not deleting

### 13.1 · The × on a nutrition cell is gone — **done**

Edit mode on Today put an × on the corner of every nutrition cell, and it
**archived** the value: retired it from the food form, from every picker, from
every screen that offers one. That made "I do not want to look at this every
day" and "I am done recording this" the same gesture, on a badge that reads as
delete.

The badge is an **eye** now, and it toggles one thing: whether this value has a
cell on the Today panel. Edit mode shows every value, the switched-off ones at
low opacity, and tapping the badge brings one back — the same idea as the
pencil on the values card, with the grid keeping its own shape.

Archiving still exists, in Settings → Nutrition, which is where retiring a
value belongs.

**Migration `0004`** adds `nutrition_fields.show_on_today`, defaulted true —
what every existing row meant before the column existed. It is a real column
rather than window state because the Today panel is the screen you open twenty
times a day: a preference that resets on every visit is not a preference.

The whole panel follows it, not only the cells. A ring for a value whose cell
is hidden would be a goal for something the screen is not reporting.

### 13.2 · The food form stops asking for a daily target — **done**

"New value" is **"New nutrition"**, and the box beside its name is gone.

That box was the value's *daily target*, sitting a few points above the
per-100 g boxes and looking exactly like them — so the commonest mistake was
typing the food's protein into the goal for protein. A goal is a fact about
your week, not about a chicken breast. Settings → Nutrition owns it, and so
does the target box on the Today cell.

In its place is the unit, as a **select**: the answer, a caret, and the four
options on demand. They used to sit open permanently, which gave the least
consequential question on the form a row of its own and made "g" — one
character, and the answer nine times out of ten — as loud as the name.

### 13.3 · Windows grow instead of jumping — **done**

A window's height is its contents' height, so opening a section inside one
jumped it to a new size between two frames, which reads as the window being
replaced rather than as it growing. `WINDOW_MOTION` puts a spring on the
window's layout and `PANEL_MOTION` fades the section in and out; the size
change is carried by the window alone, because a panel that also slides is two
motions describing one event and they never quite agree.

## 14 · The bug that ate digits, and one chart instead of three

### 14.1 · `selectTextOnFocus` is gone from the whole app — **done**

Typing `23` into a value produced `3`. Typing `123` produced `23`.

It was on every numeric field, for the obvious convenience: tap a weight, type
the new one, done. On Android it maps to `setSelectAllOnFocus`, which
re-selects the contents whenever the native text is set **while the field has
focus** — and a controlled field sets its text on every keystroke. So the `2`
landed, the parent re-rendered, the `2` was selected, and the `3` replaced it.

Fields that re-render their parent on focus had it worst — which is how it
survived this long. The food form's new value cells highlight while they hold
the caret, and that one extra render per focus is what made it reproducible
every time instead of occasionally.

Removed from all eleven call sites, with the reasoning written into
`TextField`'s own doc so it does not get added back a field at a time.

### 14.2 · One chart on Today, not three — **done**

`ProgressDeck` is deleted, and with it `ActivityRings` and `HoursPie`.

The deck paged between rings, these bars and — for hours — a pie. The two round
ones were the better looking and the worse at the only question the panel asks:
*which am I furthest behind on*. Concentric arcs have different circumferences,
so two rings at the same fraction look nothing alike and cannot be compared by
eye. Every bar starts in the same place and is the same length.

`Ring` moved into `progress-bars.tsx`, since the shape outlived the chart that
named it.

### 14.3 · Fourteen ticks, and a label that starts where the bar does — **done**

Sixteen ticks ran the track to the edges of the panel. It is fourteen now at
the **same tick size**, which is the same thing as giving the bar a margin —
and that is literally where the margin lives, as 32pt of padding on the row.
The label above carries the same padding, so a name starts where its track
starts instead of at the panel's edge.

### 14.4 · The chart keeps its place when there is no chart — **done**

With no targets set, the chart returned `null` and the grid of cells sat
against the top border of the panel, which reads as a layout fault rather than
as an empty state.

The stage now reserves three bars' worth of height whatever is in it:

- nothing → an icon and a line saying what would put a chart here
- one target → one bar, centred in the room rather than pinned to its top
- two → both, centred as a pair
- three → exactly full
- four or more → the panel grows, and the reservation stops mattering

### 14.5 · One food, one line — **done**

"What food did you eat" laid the name and the weight box against opposite edges
of the card. That is the layout for a *list* of rows — it lines names up so
they can be scanned — and there is only ever one row here, so all it bought was
a gap down the middle of the only thing on the card. `Chicken : 120 g`, centred.

## 15 · Sixteen ticks, parked charts, and a readable task list

### 15.1 · Back to sixteen ticks — **done**

Fourteen paid for the bar's margin out of the wrong budget: it shortened the
track by making it *say* something different. Sixteen again, and the margin
stays where it belongs — 32 points of padding on the row, which is also what
lines the label up with the start of its track.

### 15.2 · The round charts are parked, not deleted — **done**

`ActivityRings`, `HoursPie` and `ProgressDeck` are back in `components/charts/`
and nothing imports them. Today still renders `ProgressBars` alone.

They are kept whole so bringing the deck back is a decision rather than a
rewrite. `Ring` stays in `progress-bars.tsx` — with the chart that is actually
rendered — and `activity-rings.tsx` re-exports it, so there is still one
definition.

### 15.3 · A break between the two charts — **done**

`PanelDivider` (`components/layout/section-divider.tsx`). The tick chart and
the stacked bar sat a few points apart and read as one confused graphic.

A hairline with a small mark set into the middle and real air on both sides —
the space does most of the work and the rule is there to say the space is
deliberate. Deliberately not `SectionDivider`: that carries a name, and naming
something inside a panel that already has a name claims the panel holds two
sections when it holds two views of one.

### 15.4 · "Add meal" is a chip — **done**

It was the full width of the panel in a filled accent block: the heaviest
treatment on the screen, given to a link, sitting directly under a grid of
small coloured cells where it fought every one of them. Sized to its own words
now, resting on the panel's own surface.

### 15.5 · The task list, readable — **done**

- Task text and the add field go from 13 to **14.5**. It is the sentence the
  screen exists to show and it was set smaller than the captions around it
- **Simple / Focus matrix become one segmented track.** They were a pair of
  separately bordered boxes, which is the shape of two independent choices —
  and this is one choice with two answers, exactly one of which is always true

### 15.6 · A quadrant says what it is for — **done**

The name sat off to the left, and the advice — "do these first" — was being
used as the *empty-list message*, so it disappeared the moment the box had
anything in it. That is backwards: the advice is what the box means and is
worth reading every time; an empty list needs one short line and nothing else.

Centred name, the advice under it, a rule, then a single line reading
`Empty list` with an icon. An empty quadrant used to be most of a card of
blank space; that space now holds the only thing worth putting in it.

## 16 · Tabs, not buttons

### 16.1 · A word with a line under it — **done**

Every boxed version of the mode switch was wrong in the same way: a border or
a fill around each word makes them two independent controls, when they are one
control with two positions. Text only now, the live one accented, with a rule
under it.

**The line does not jump across.** Between the two rails sits a dot, with a gap
either side. Changing mode retreats the lit line into that dot — it shortens
while its far end stays put, so it is drawn *in* — and then lets it out the
other side, growing from the dot outwards.

One shared value drives both halves against `[0, 0.5, 1]`: the first half of
the travel empties the side being left, the second fills the side being arrived
at. The two can never be lit at once, and at the moment of handover the dot is
the only thing on screen carrying the colour — so it brightens and swells as it
passes, which is what makes it read as carrying rather than as a full stop that
happens to sit there.

### 16.2 · An empty box says what an empty list says — **done**

A quadrant said "Empty list", which labels a state rather than telling you what
to do, and it was the one place on the card that did not. Both now say
"Nothing planned yet. Write the first thing down." from one constant, because
there is no reason for the four boxes to speak differently from the flat list —
it is the same list with a filing system.

The rule above the add row is back in the boxes too. It was dropped on the
grounds that a box that small does not need dividing; it does, or the input
sits directly under the last task and reads as another one, half-written.

### 16.3 · Both panels break in the same place — **done**

`PanelDivider` was conditional in both sections — on hours being logged, and on
a unit having two or more values in it — so the two panels were laid out
differently depending on the day's data, and Nutrition usually had no break at
all.

It renders unconditionally in both now. It is the break between what the panel
*shows* and what it *takes*: charts above, the grid you type into below. That
division exists whether or not today has anything in it.

### 16.4 · The card resizes into the other list — **done**

Switching mode swapped a flat sequence for four boxes, which are very
different heights, in one frame — the card and half the screen under it jumped.

`AutoHeight` (`components/layout/auto-height.tsx`) animates the height as a
real layout value.

**Why not `layout={LinearTransition}`.** Reanimated's layout animations animate
a view's own frame, but Yoga has already laid the parent out at the final size
— so the card snaps to its new height and the view grows inside it, and
everything below jumps in one frame while the thing that caused the jump is
still moving. Animating an explicit `height` puts the change *in* the layout:
the shadow tree is committed every frame, so the card grows with its contents
and the rest of the screen slides underneath.

The contents are measured in normal flow once and then taken out of it, so they
cannot fight the height being animated. The first measurement is applied
without animating — a box that springs open on arrival is telling you something
happened when nothing did.

`key={mode}` on the wrapper is what makes the entering animations run at all:
React tears the old list down and builds the new one rather than reconciling
one into the other. The flat list fades in as a whole; the four quadrants are
staggered 55ms apart, so the matrix reads as being dealt out.

## 17 · Controls that fit what they hold

A pass over four surfaces that had all drifted the same way: a control sized
for the space it was given rather than for the value inside it.

### 17.1 · A search bar is not a form field — **done**

`SearchField` was 54pt of typed row inside a ring, 61pt overall — taller than
anything else on a picker whose entire job is showing the list underneath it.
It was 54 because it read `layout.fieldHeight`, and that token is documented
as the height of *a field you fill in*. A search bar is a filter you glance
at; borrowing the form field's height was a naming accident, not a decision.

`layout.searchHeight` (41) is its own token now, and `layout.searchOuter` is
derived from it rather than typed out — the ring's padding and hairlines are
arithmetic, and the "+" that stands beside the search uses the derived number
so the two cannot drift when one of them moves. Both call sites
(`today/workout/index.tsx`, `template-form-sheet.tsx`) read it.

### 17.2 · The template's two timings, split down the middle — **done**

Rest and duration were two stacked cards, each with a label, a full-width
stepper and a paragraph — most of a screen to carry two numbers. The stepper
itself was 46pt buttons around a box stretched to full width, so a
three-character value sat in the middle of roughly 200 points of nothing.

They are one card now, split by a rule: rest on the left, duration on the
right, the inherit switch spanning both above the break because it governs one
half and has to be read before that half means anything. Buttons draw at 30
and stay hittable at 44 through `hitSlop` — shrinking what a control looks
like is not a reason to shrink what it is.

`STEPPER_HEIGHT` is shared by the stepper and by the inherited reading that
replaces it, so throwing the switch changes what the half *says* and not how
tall it is.

### 17.3 · A field can have a mark in it — **done**

`Field` takes an optional `leading` slot. A stack of identical grey boxes is
legible and characterless, and the uppercase label above each one is the only
thing telling them apart; a mark inside gives the field an identity you can
find without reading. The template's name and description use it, and the mark
goes accent once the field has something in it.

Not a new component — the same `Field`, one more optional slot. An underline
variant was tried and rejected back in §12 for good reasons; this is the other
way to give a box character.

### 17.4 · One title per page — **done**

The set logger had two. The header said "Logging sets" over "Today's workout",
centred; four points below it a left-aligned 27pt exercise name said what the
page was actually about. Two headings that size, in two alignments, that close
together read as a layout mistake — and the one carrying the information was
the one the header was supposed to be.

The exercise is the header's title now and its group and equipment are the
subtitle. The hero block is gone. What the screen is *for* is legible from the
section rules, which is what they are there for.

### 17.5 · The back button had no room — **done**

`ScreenHeader` opened with 7pt of top padding, so on Android the back button
landed about thirty points down a screen whose top twenty-four are already
spoken for by the clock and the camera cut-out. It read as pushed into the
corner rather than placed there. `spacing.lg` above, and the bar gives a
little of it back below so the title does not travel.

The button is also bordered on all four sides now instead of only lifted along
the top edge. A `surface`-on-`bg` chip with one bright edge is very nearly
invisible against this palette.

### 17.6 · Set boxes that are the same height — **done**

The two boxes on a set card sized themselves to their contents, which was fine
while both held a `TextInput` and broke the moment one did not: a bodyweight
exercise puts the word "Bodyweight" beside a number field, and the two boxes
came out different heights — so the card looked crooked on precisely the
exercises that have no weight to type.

`BOX_HEIGHT` and `BOX_ROW` pin the box and the line of type inside it, so the
shape is the same whatever is standing in it: a number, a word, or nothing
yet.

### 17.7 · The rest timer is a circle — **done**

It was a rounded square, which was the wrong shape twice over. A countdown is
read as a proportion of a turn; and a square's stroke covers its corners
faster than its sides, so the same second looked longer along the top than
through a corner. A circle spends every second identically, which is the one
thing this shape has to be honest about.

SVG starts a circle at three o'clock, so the whole shape is turned a quarter
back — a timer that empties has to start at twelve.

## 18 · The gym, end to end

A pass across the whole Gym tab and the session it produces.

### 18.1 · Edit knew nothing about what it was editing — **done**

The bug that made the exercise edit form look broken. `useLiveQuery` is
effect-based and **its first render always returns an empty list**;
`ExerciseFormSheet` reads the exercise in `useState` initialisers, and those
run exactly once. So the form mounted on that first render, captured `null`,
and opened blank — the row arriving a render later changed nothing.

The initialisers are right: they are what lets you type over a field without
it being reset from under you. `ExerciseFormHost` holds the mount until the
exercise has arrived.

### 18.2 · The keyboard stopped resizing windows — **done**

The activity is `adjustPan` and always was. React Native builds every `Modal`
as its own Android dialog and calls `setSoftInputMode(ADJUST_RESIZE)` on it
unconditionally, so the one surface that cannot be configured out of resizing
is the one every window is built on.

`WindowFrame` pins the backdrop to the height it had before the keyboard and
translates the window up instead. `useStableFrame` finds that height by
ignoring a shrink at an unchanged width — the keyboard is the only thing that
does that, and it beats `Dimensions` because it needs no guesses about status
bars or cut-outs.

### 18.3 · Media is watchable — **done**

78pt tiles and nothing else is a thumbnail, and a thumbnail of your own bar
path is a grey smudge. Tapping one opens `MediaViewer`: a photo at window
size, a clip with the platform's controls plus speed from 0.25 to 2 in quarter
steps. The slow end is the point — the rep where the bar path went wrong takes
about a fifth of a second. `preservesPitch` is on, or a slowed rep sounds like
a fault.

The viewer lives inside `MediaManager`, so the edit form can watch media too —
which is when you need to, since deciding whether to replace a clip means
seeing the one you have. Adding no longer asks photo-or-video: the file you
pick already is one. The "+" moved to the section rule, out of the tile row
where it was a third dashed square that looked like the other two and meant
something else.

### 18.4 · Body weight, and volume that counts it — **done**

`volume.ts` used to score bodyweight work as zero and said why: folding in a
weight that changes over time needs versioning. The reasoning was right; the
conclusion is out of date, because `body_weights` versions it — one row per
day, and `weightOn` reads the one **in force on the session's own date**.
Never simply the latest: scoring March against this morning would rewrite the
past every time you stepped on the scales.

`volumeKg` takes the weight as a defaulted third argument, so callers with
nothing to pass behave exactly as before.

### 18.5 · Templates open where you are — **done**

The Gym tab's templates row pushed `/settings/gym` — tap something in Gym,
land in Settings. `TemplateBrowseHost` is a window instead, and a host for the
reason `ExerciseDetailHost` is one: a list, a detail sheet, an edit form and
fifteen values all derivable from one id.

### 18.6 · One shape for an exercise row — **done**

The muscle-group library and the session list now use the same 46pt photo,
name and meta line. Two lists of the same things in two shapes is how an app
stops feeling like one app. `useExerciseThumbnails` is one query for the whole
library, because a list cannot call a hook per row.

### 18.7 · Done moved to where you finish — **done**

A 44pt check circle sat a centimetre from the row that opens the logger: the
two commonest gestures in a session, adjacent, meaning different things — and
marking done without opening is much the rarer. Done is a full-width button at
the foot of the logger now, where you are standing when the last set is
logged, with room to say which state it is in instead of being a circle whose
fill you have to read.

### 18.8 · A template only counts if you did it — **done**

"Times done" is counted from sessions carrying a template's id, so recording
that id unconditionally made the number measure how often the template was
*opened*. `templateWasFollowed` requires four fifths of the template's own
exercises to survive: start Push A, delete three of its eight, and the session
is not Push A.

Measured against the template, not the session — adding exercises does not
dilute it, removing them does. Swapping counts as removing, which is why a
session padded back up to eight with two substitutes still fails.

"Add a template" sits beside "Add exercises" and *merges* rather than
replacing, claiming the attribution only if nothing else has: a push day
topped up with arms is one session, and moving the id would move the credit
and with it the eighty-percent test.
