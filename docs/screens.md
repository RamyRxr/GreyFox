# GreyFox — screens

The 24 screens of the app, by name. Every other document refers to them this way.

The prototype (`design/Final UI.dc.html`) labels its artboards `1a`–`1x`, which are stable ids but say nothing about what the screen is. The **Name** column is the vocabulary used everywhere else — in `data-model.md`, in `architecture.md`, and in the route files themselves, so a screen name and its route are the same word. The **Prototype** column is only for finding the artboard in the canvas.

---

## Today — the write surface

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `today` | `1a` | `/today` | The home screen. Hours grid, nutrition grid, gym + cardio summary cards. |
| `today-edit` | `1b` | *not a route* | `today` with an edit flag on — remove buttons appear on each cell. |
| `workout-empty` | `1c` | `/today/workout` | Today's workout before anything is added. Add exercise, or pick a template. |
| `workout-active` | `1d` | `/today/workout` | The same route once exercises exist. Ordered list, per-exercise progress. |
| `set-logger` | `1e` | `/today/workout/[exerciseId]` | Log sets for one exercise: reps × weight, plus a note. |
| `record-setup` | `1m` | `/today/record/new` | Pick a cardio type, set optional targets, start. |
| `record-live` | `1n` | `/today/record/live` | The live GPS recording — clock, distance, pace, route map. |
| `log-past-day` | *added* | `/today/backfill/[date]` | Fill in a day that was missed. Reached from `day-details`. |

## Gym — the library

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `muscle-groups` | `1f` | `/gym` | The seven groups, each with an exercise count. |
| `exercise-list` | `1g` | `/gym/group/[groupId]` | Exercises within one muscle group. |
| `exercise-detail` | `1h` | `/gym/exercise/[id]` | Stats (times done, best weight, avg reps) and full session history. |
| `exercise-new` | `1i` | `/gym/exercise/new` | Create an exercise: name, media, description, group, equipment, measurement. |

## Cardio — types and past records

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `cardio-types` | `1j` | `/cardio` | The activity types, with monthly totals. Called "sections" in the prototype. |
| `cardio-type-detail` | `1k` | `/cardio/type/[typeId]` | One type: distance graph and saved records. |
| `cardio-type-new` | `1l` | `/cardio/type/new` | Add a type, from a preset or from scratch. |

## Home — read-only

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `home` | `1o` | `/home` | Three summary cards — hours, gym, cardio — for the current week. |
| `stats-hours` | `1v` | `/home/hours` | Multi-series line chart, one line per category, with goal lines. |
| `stats-gym` | `1w` | `/home/gym` | Volume bars, planned sessions coloured differently from extras. |
| `stats-cardio` | `1x` | `/home/cardio` | Distance per day, with distance / sessions / avg pace tiles. |
| `day-details` | `1p` | `/home/day/[date]` | One day across all four domains. Reached by tapping a chart point. |

## Settings

| Name | Prototype | Route | What it is |
|---|---|---|---|
| `settings` | `1q` | `/settings` | Four sections. |
| `settings-general` | `1r` | `/settings/general` | Language, theme, start of week, reminders, backup. |
| `settings-gym` | `1s` | `/settings/gym` | Workout templates, rest timer, muscle group order. |
| `settings-cardio` | `1t` | `/settings/cardio` | Manage types, weekly goals. |
| `settings-home` | `1u` | `/settings/home` | Per-category graph visibility, colour, daily target. |
| `settings-nutrition` | *added* | `/settings/nutrition` | Nutrition fields, units, daily targets. |
| `settings-backup` | *added* | `/settings/backup` | Export and import everything. |

---

## What is built, and how far

Every screen above exists and renders. They run on mock data from `src/mocks`,
reached through the hooks described in `architecture.md`, so replacing the mocks
with SQLite should not change any screen file.

Three are deliberately incomplete, and each is waiting on something specific:

| Screen | Built | Waiting on |
|---|---|---|
| `stats-hours` · `stats-gym` · `stats-cardio` | Full layout, real charts drawn by `react-native-gifted-charts` | Real data, to confirm the library holds up at a year of points. Tap-a-point-to-navigate is not wired. |
| `record-live` | Full layout, ticking clock, live pace | The map is a placeholder — a real route needs `react-native-maps`, an API key and a development build |
| Every form | Layout, local state, validation-free | Nothing is persisted; React Hook Form and Zod arrive with the database |

Buttons navigate. Nothing writes, because there is nowhere to write to yet.

---

## Screens the prototype does not have yet

Recorded so they are not rediscovered as surprises:

Three of these were missing from the prototype and have now been built as `log-past-day`, `settings-nutrition` and `settings-backup` — see the tables above. What remains open:

1. **Empty states.** `workout-empty` and `exercise-list` have them. Still undesigned: the charts with no data, and `today` on a fresh install before any category exists.
2. **A map on `record-live`.** The screen has a placeholder. Drawing a real route needs `react-native-maps`, a Google Maps API key and a development build, so it lands with the GPS work rather than during the UI pass.
3. **Reordering.** `settings-gym` lists the muscle groups with a "Reorder" affordance, but no drag interaction is designed. Same for hours categories and cardio types.
4. **Editing an exercise.** `exercise-new` creates one; there is no edit screen, though `exercise-detail` is the natural place to reach it from.
