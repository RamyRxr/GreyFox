# GreyFox — screens

The 24 screens of the app, by name. Every other document refers to them this way.

The prototype (`Final UI.dc.html`) labels its artboards `1a`–`1x`, which are stable ids but say nothing about what the screen is. The **Name** column is the vocabulary used everywhere else — in `data-model.md`, in `architecture.md`, and in the route files themselves, so a screen name and its route are the same word. The **Prototype** column is only for finding the artboard in the canvas.

---

## Today — the write surface

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `today` | `1a` | `(today)/index` | The home screen. Hours grid, nutrition grid, gym + cardio summary cards. |
| `today-edit` | `1b` | *not a route* | `today` with an edit flag on — remove buttons appear on each cell. |
| `workout-empty` | `1c` | `(today)/workout/index` | Today's workout before anything is added. Add exercise, or pick a template. |
| `workout-active` | `1d` | `(today)/workout/index` | The same route once exercises exist. Ordered list, per-exercise progress. |
| `set-logger` | `1e` | `(today)/workout/[exerciseId]` | Log sets for one exercise: reps × weight, plus a note. |
| `record-setup` | `1m` | `(today)/cardio/new` | Pick a cardio type, set optional targets, start. |
| `record-live` | `1n` | `(today)/cardio/recording` | The live GPS recording — clock, distance, pace, route map. |

## Gym — the library

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `muscle-groups` | `1f` | `(gym)/index` | The seven groups, each with an exercise count. |
| `exercise-list` | `1g` | `(gym)/[groupId]` | Exercises within one muscle group. |
| `exercise-detail` | `1h` | `(gym)/exercise/[id]` | Stats (times done, best weight, avg reps) and full session history. |
| `exercise-new` | `1i` | `(gym)/exercise/new` | Create an exercise: name, media, description, group, equipment, measurement. |

## Cardio — types and past records

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `cardio-types` | `1j` | `(cardio)/index` | The activity types, with monthly totals. Called "sections" in the prototype. |
| `cardio-type-detail` | `1k` | `(cardio)/[typeId]` | One type: distance graph and saved records. |
| `cardio-type-new` | `1l` | `(cardio)/new-section` | Add a type, from a preset or from scratch. |

## Home — read-only

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `home` | `1o` | `(home)/index` | Three summary cards — hours, gym, cardio — for the current week. |
| `stats-hours` | `1v` | `(home)/hours` | Multi-series line chart, one line per category, with goal lines. |
| `stats-gym` | `1w` | `(home)/gym` | Volume bars, planned sessions coloured differently from extras. |
| `stats-cardio` | `1x` | `(home)/cardio` | Distance per day, with distance / sessions / avg pace tiles. |
| `day-details` | `1p` | `(home)/day/[date]` | One day across all four domains. Reached by tapping a chart point. |

## Settings

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `settings` | `1q` | `(settings)/index` | Four sections. |
| `settings-general` | `1r` | `(settings)/general` | Language, theme, start of week, reminders, backup. |
| `settings-gym` | `1s` | `(settings)/gym` | Workout templates, rest timer, muscle group order. |
| `settings-cardio` | `1t` | `(settings)/cardio` | Manage types, weekly goals. |
| `settings-home` | `1u` | `(settings)/home` | Per-category graph visibility, colour, daily target. |

---

## Build sequencing

The UI-first plan does not treat all 24 equally.

**In the UI pass** — 19 screens where the layout genuinely is the work. Everything above except the five below.

**Deferred to their logic** — building these against fake data would be wasted effort:

| Screen | Why |
|---|---|
| `stats-hours`, `stats-gym`, `stats-cardio` | A static chart proves nothing. The open question is whether the chart library can do four overlaid series with a goal line and tap-to-navigate — that's a spike against real data, not a layout task. |
| `record-live` | Almost entirely logic, and it is being redrawn anyway: it needs a map, and its BPM tile has no data source now that heart rate is out of scope. |
| `day-details` | Depends on all four domains reading correctly. Cheap once they do, misleading before. |

---

## Screens the prototype does not have yet

Recorded so they are not rediscovered as surprises:

1. **Logging a past day.** `today` is always the current date and `day-details` is read-only, so a missed day cannot be filled in. The data model supports any `entry_date`; there is simply no screen.
2. **Nutrition configuration.** Hours are configured in `settings-home`, cardio in `settings-cardio`, gym in `settings-gym`. Nutrition has no settings screen at all — units, targets, and ordering have nowhere to live.
3. **Backup and restore.** `settings-general` has a row with nothing behind it.
4. **Empty states.** Only `workout-empty` has one. On a fresh install the exercise library is empty, the charts have no data, and `muscle-groups` shows seven groups with zero exercises each.
5. **A map on `record-live`.** The route is the whole point of GPS tracking and the current artboard has no map on it.
