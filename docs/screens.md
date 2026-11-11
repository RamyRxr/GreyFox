# GreyFox — screens

Every screen in the app, by name. Other documents and code comments refer to
screens this way (`set-logger`, `day-details`, …), so this is where a name is
looked up.

The names came from the prototype the app was designed from (`Final UI.dc.html`,
removed from the repository on 2026-10-11 and still in git history), whose
artboards were labelled `1a`–`1x`. A screen kept its name as it was rebuilt;
the ones that were merged or replaced are listed under
[Retired names](#retired-names) with where they went.

**A screen is a route; a window is not.** Many things open as a **window** — a
sheet that slides up over the screen you are on (`WindowFrame`) — rather than
as a page of their own: starting a run, editing a food, picking exercises. They
are listed after the routes, because they are reached from a screen rather than
navigated to.

Up to date as of 2026-10-14.

---

## Today — the write surface

| Name | Route | What it is |
|---|---|---|
| `today` | `/today` · `/today?date=` | The write surface for **any** day — the stepper and the week strip reach past and future days. The streak, the day strip, then **Plan** (the day's to-dos, as a simple list or a focus matrix), **Hours**, **Nutrition** (values, and meals built from foods), **Body** (weight and height) and **Training** (cards into today's workout and cardio). |
| `workout` | `/today/workout` | The live gym session: how many exercises are logged (a count and a bar with one segment each), the exercises in order, and the session card — its status, the clock, and round Discard, Finish and Pause / Resume buttons, where Discard asks before it throws the session away. Empty, it offers a template or a pick of exercises. A session belongs to the day it started: once that day is over it is saved on that day (or cleared, if nothing was logged), so each day starts empty. |
| `set-logger` | `/today/workout/[exerciseId]` | One exercise, between sets: what you did last time, the sets so far (a set can hold drop parts), the rest timer, a note — then the exercise's photos and videos, its target muscles and its links, and a row into the exercise page. |
| `today-exercise` | `/today/exercise/[id]` | An exercise's page, reached from the set logger — the same page the Gym tab shows, in this tab's stack so Back returns to the session. |
| `today-cardio` | `/today/cardio` | Today's cardio: what is done, a run in progress, the way to start one, and **Add a session by hand** for what the phone did not record. |

## Gym — the library and the record

| Name | Route | What it is |
|---|---|---|
| `muscle-groups` | `/gym` | The library's groups — eleven on a fresh install — each with an exercise count; search across all 643 exercises; new exercise; templates. |
| `exercise-list` | `/gym/group/[groupId]` | One group's exercises, pinned ones first, each with its heaviest load and best set. Edit mode pins, renames and archives. |
| `exercise-detail` | `/gym/exercise/[id]` | One exercise: times done, best load, average reps, every set by day, **Muscles worked**, photos and videos, links, how to do it, history. |
| `gym-history` | `/gym/history` | Every finished session, newest first. |
| `gym-session` | `/gym/history/[date]` | One finished session, with the ones either side a tap away. Each exercise can be **edited** (`SessionEntrySheet`), and the session **deleted**, with Undo. |

## Cardio — the week and the record

| Name | Route | What it is |
|---|---|---|
| `cardio` | `/cardio` | A week strip, the week's figures (distance, duration, calories, average speed, average per cardio day), the activities, and recent sessions. |
| `cardio-type-edit` | `/cardio/type/[typeId]` | Edit an activity — what Settings → Cardio opens. (This route used to be the activity's history page; that is now the activity window.) |
| `cardio-type-new` | `/cardio/type/new` | Add an activity, from a preset or from scratch. A preset fills the name and the kind, which decides the calorie model. |

## Graphs — read-only

The tab was called Home until 2026-09-21, which is why its route is still
`/home`.

| Name | Route | What it is |
|---|---|---|
| `graphs` | `/home` | **One page** for every domain's trends — hours, nutrition, gym, cardio, body weight — split by labelled rules. Each section keeps its own period (day, week, month, year): March's training says nothing about wanting to see March's sleep. |
| `day-details` | `/home/day/[date]` | One day across all four domains. Reached by tapping a chart point. |

## Settings

| Name | Route | What it is |
|---|---|---|
| `settings` | `/settings` | The hub: version, streak and last backup, then the app's screens and one per domain. |
| `settings-general` | `/settings/general` | Theme (dark, light, system), language, week start, default graph view, the daily log reminder. |
| `settings-backup` | `/settings/backup` | Export, import, the **Spreadsheet** section (hours, nutrition, workouts, cardio or body weight as a CSV file), and **Delete all data**. |
| `settings-about` | `/settings/about` | Version, credits — the exercise data's required credit, the food values, the maps — and the not-medical-advice line. |
| `settings-privacy` | `/settings/privacy` | The privacy policy, drawn from `docs/privacy-policy.md` itself (`privacy-policy.fr.md` in French). |
| `settings-licences` | `/settings/licences` | Every open-source package the app ships with, and its licence. |
| `settings-home` | `/settings/home` | The hours categories: colour, graph visibility, daily target, archive. |
| `settings-nutrition` | `/settings/nutrition` | The values nutrition is measured in — Kcal, Protein, anything added — and whether each shows on Today and on Graphs. |
| `settings-foods-meals` | `/settings/foods-meals` | The food library (values per 100 g) and saved meals (recipes of foods and weights). |
| `settings-graphs` | `/settings/graphs` | What Graphs draws, across every domain, and the target lines. |
| `settings-gym` | `/settings/gym` | Workout templates, the rest timer, muscle groups and their order. |
| `settings-cardio` | `/settings/cardio` | Activities, their order and weekly goals. |

---

## Windows

Opened over a screen rather than navigated to. Each is a component in
`src/components/`; the name is the component's.

| Area | Window | What it is |
|---|---|---|
| Cardio | `StartWindow` | Pick an activity, then a target — calories, distance, duration or none — then Start. |
| | `LiveWindow` | The run being recorded: the route on a map, distance, duration, speed, calories, Pause / Resume / Finish. Its × closes the window, not the run. |
| | `SummaryWindow` | A finished session at a glance. |
| | `DetailsWindow` | One session in full: the route, the figures, and three charts — speed, time per km, and calories. **Edit** and **Delete** in its header. |
| | `SessionFormWindow` | A session **typed in by hand** (from `today-cardio`) or a finished one **corrected** (from `DetailsWindow`): activity, day, start time, moving time, distance, and the calories it will store. |
| | `ActivityWindow` | One activity's history, with a carousel of routes. |
| | `SessionsWindow` | A list of sessions: all of them, one activity's, or one day's from the week strip. |
| Gym | `ExerciseFormSheet` | Create or edit an exercise. |
| | `ExerciseDetailSheet` | An exercise's page as a window, over the Gym search or a list. |
| | `TemplateFormSheet`, `TemplateDetailSheet` | Create, edit and read a workout template. |
| | `WorkoutBuilderHost` | Every way into today's workout: pick exercises, start from a template, make a new exercise. |
| | `GroupExercisesWindow` | One group's exercises, from Gym settings. |
| | `SessionDetailSheet` | One day of one exercise, set by set, from its history. |
| | `SessionEntrySheet` | Correct one exercise of a finished session, from `gym-session`: its sets in the live logger's set cards, its note, or remove it from the session. |
| Food | `MealsSheet` | The day's meals, from Today's nutrition. |
| | `MealEntrySheet`, `MealDetailSheet`, `MealFormSheet` | Log a meal, read one, build a saved meal. |
| | `FoodEntrySheet`, `FoodDetailSheet`, `FoodFormSheet` | Add a food to a meal at a weight, read a food per 100 g, create or edit one. |
| Shared | `BrowseSheet` | "See all" for any long list — foods, meals, exercises, templates — with search, drawn a screen at a time. |

---

## Retired names

Names used in older documents and comments, and where each went.

| Name | Was | Now |
|---|---|---|
| `today-edit` | `today` with remove buttons on | Still a flag, not a route — the panels' edit mode. |
| `log-past-day` | a backfill screen | `today?date=` — one write surface for every date. |
| `workout-empty`, `workout-active` | two states of `/today/workout` | `workout`. |
| `record-setup` | `/today/record/new` | `StartWindow`, from `today-cardio` (cardio rebuild, 2026-09-25). |
| `record-live` | `/today/record/live` | `LiveWindow`. A window, so closing it does not stop the run. |
| `cardio-types` | `/cardio` | `cardio`, rebuilt around the week. |
| `cardio-type-detail` | an activity's history page | `ActivityWindow`; the route now edits the activity (`cardio-type-edit`). |
| `exercise-new` | `/gym/exercise/new` | `ExerciseFormSheet`. |
| `templates` | `/gym/templates` | `TemplateDetailSheet` and `TemplateFormSheet`, from Gym and Settings. |
| `home` | the Home tab | `graphs` — same route, `/home`. |
| `stats-hours`, `stats-gym`, `stats-cardio` | three separate stats screens | Sections of `graphs`: three taps between the tab and a chart were three too many. |
| `settings-food`, `settings-meals` | the food library and saved meals | `settings-foods-meals`. |
| `settings-nutrition` (first version) | fields on a screen of their own | Removed, then brought back (as `settings-nutrition` above) once foods moved out — the values and the foods are different jobs. |
