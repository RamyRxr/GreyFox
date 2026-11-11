import { sql } from 'drizzle-orm';
import type { CardioKind, CardioStatus } from '@/types';
import {
  index, integer, real, sqliteTable, text, uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/**
 * The database, as Drizzle sees it.
 *
 * [`docs/data-model.md`](../../docs/data-model.md) is the source of truth for
 * *why* each column exists and which screen demanded it; this file is the same
 * shape expressed so TypeScript and `drizzle-kit` can both read it. Where the
 * two disagree the document wins and this file is wrong — but see "Beyond the
 * document" below, because the app has grown past it in places and those
 * additions are recorded there rather than left to be discovered.
 *
 * ## Conventions, and why SQLite needs them
 *
 * SQLite has a small type system, so several conventions do the work column
 * types would do elsewhere:
 *
 * - **Booleans are `INTEGER` 0/1.** `{ mode: 'boolean' }` hands TypeScript a
 *   real boolean either side of that.
 * - **A calendar day is `TEXT 'YYYY-MM-DD'`**, never a timestamp. Logging at
 *   23:30 must land on the day it was typed, not on whatever UTC thinks; and
 *   the format sorts and compares correctly as a plain string.
 * - **Timestamps are ISO 8601 UTC text**, for the same sortability.
 * - **One canonical unit each**: kilograms, metres, seconds. Conversion is a
 *   display concern. Storing whatever unit was active at logging time is what
 *   makes a later unit toggle a data migration instead of a formatting change.
 *
 * ## Every table carries the same four columns
 *
 * `id`, `created_at`, `updated_at`, `deleted_at` — see `entity()` below.
 *
 * ## Beyond the document
 *
 * The UI was built before persistence, so a few things exist in the app that
 * the document predates. They are here because the hooks cannot be written
 * without them, and `data-model.md` is updated in the same change:
 *
 * - `show_target_on_graph` on categories and fields — the target line became a
 *   per-series switch rather than one global one.
 * - `color`, `show_on_graph`, `show_target_on_graph` on nutrition fields, which
 *   reached parity with hours categories.
 * - `note` on foods, `description` / `rest_seconds` / `planned_minutes` on
 *   workout templates, `links` on exercises.
 * - `measurement_options` — measurement kinds became user-extensible, so they
 *   are rows rather than a hardcoded union.
 * - `todos` — the day's task list, including its Eisenhower quadrant.
 * - `todo_mode` and `show_hour_targets` on settings.
 */

/**
 * The four columns every table carries.
 *
 * Spread into each table rather than inherited, because Drizzle has no table
 * inheritance and a helper that returned a table would lose the column types.
 *
 * **Why a UUID and not an autoincrement integer.** Sync is not in v1; this is
 * about not closing the door on it. Two devices both creating "row 7" cannot
 * be reconciled, and retrofitting UUIDs later is a rewrite of every table and
 * every foreign key in the database. The cost today is one `randomUUID()` call.
 *
 * **Why a `deleted_at` tombstone and not a real delete.** A row that simply
 * vanishes is indistinguishable from one that never existed, so a deletion on
 * one device would be undone by the other the first time they met. It also
 * separates cleanly from `archived_at`, which is a *user-facing* hide: an
 * archived category disappears from Today and from pickers while every logged
 * hour and every historical chart keeps it.
 */
const entity = {
  id: text('id').primaryKey(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
};

/** Live rows only. See the note on partial indexes at the first use. */
const live = sql`deleted_at IS NULL`;

/**
 * A copy of the name a row points at — `hour_entries.category_name` beside
 * `category_id` — so an exported backup reads as "Dev, 3 h" in any SQLite
 * viewer instead of a UUID.
 *
 * **The database keeps these, not the app.** Triggers added in `0012` fill the
 * copy when a row is written and rewrite every copy when the original is
 * renamed, so no code path can forget to — the reason a copied value would
 * normally be refused here (it goes stale on the first rename, and nothing
 * says so). The app never writes them and never reads them: every screen
 * still reads the name from the row it belongs to, which stays the one source
 * of truth.
 *
 * Nullable because the trigger runs *after* the insert, and because a row
 * whose parent is missing has no name to copy.
 */
const nameCopy = (column: string) => text(column);

/* ------------------------------------------------------------------ config */

/**
 * One row, ever.
 *
 * Preferences live in the database rather than in a key-value store so there
 * is one file to back up and one thing to restore. Splitting them would mean a
 * backup that restored your data but not your week-start.
 */
export const settings = sqliteTable('settings', {
  ...entity,
  theme: text('theme').notNull(),
  language: text('language').notNull(),
  /** 0 = Sunday, 1 = Monday. */
  startOfWeek: integer('start_of_week').notNull(),
  defaultGraphView: text('default_graph_view').notNull(),
  /** 'simple' | 'matrix' — which task list the Plan section shows. */
  todoMode: text('todo_mode').notNull(),
  showHourTargets: integer('show_hour_targets', { mode: 'boolean' }).notNull(),
  restTimerSeconds: integer('rest_timer_seconds').notNull(),
  /**
   * How tall you are, in metres. Null until it is entered.
   *
   * **A setting, not a dated log like `body_weights`.** Weight is dated
   * because it moves and because a session has to be scored against what you
   * weighed at the time; an adult's height does not move, so versioning it
   * would be machinery guarding against a change that does not happen —
   * and it would put a second thing on the Today screen asking to be filled
   * in every day.
   *
   * Metres, so it sits in the same canonical-unit rule as everything else:
   * one unit stored, conversion only for display. See trap 2 in docs/principles.md.
   */
  heightM: real('height_m'),
  /** Non-null once the first-run seed has run. Guards it from running twice. */
  seededAt: text('seeded_at'),
  /**
   * When a backup was last exported, as an ISO timestamp. Null until the first.
   *
   * Kept here rather than in the backup screen's state, which forgot it the
   * moment the screen closed — and the Settings hub had nothing to read at
   * all, so it said "Never" whatever had happened. The phone is the only copy
   * of this data, and how long ago it was last copied off is the one figure on
   * Settings that must never be made up.
   */
  lastBackupAt: text('last_backup_at'),
  /**
   * The daily "log today" reminder: whether it is on, and when it fires, in
   * minutes after midnight on the phone's own clock.
   *
   * Two columns rather than a nullable time, so switching it off keeps the
   * time you chose — switching it back on should not quietly reset it to 20:00.
   * The notification itself is scheduled with the phone (see
   * `features/settings/reminder.ts`); these say what it should be.
   */
  reminderEnabled: integer('reminder_enabled', { mode: 'boolean' }).notNull().default(false),
  reminderMinutes: integer('reminder_minutes').notNull().default(20 * 60),
  /**
   * Which version of the starting library this phone has been given — the
   * foods and exercises built from the tables in `db/`. 0 until it has had one.
   *
   * A number rather than a flag, so a later release can add to the library
   * and give existing phones the new part once, the same way. See
   * `db/library.ts`.
   */
  libraryVersion: integer('library_version').notNull().default(0),
});

/* ------------------------------------------------------------------- hours */

export const hourCategories = sqliteTable('hour_categories', {
  ...entity,
  name: text('name').notNull(),
  color: text('color').notNull(),
  showOnGraph: integer('show_on_graph', { mode: 'boolean' }).notNull(),
  showTargetOnGraph: integer('show_target_on_graph', { mode: 'boolean' }).notNull(),
  sortOrder: integer('sort_order').notNull(),
  archivedAt: text('archived_at'),
  /**
   * Unused. Added in `0017` for an hours stopwatch that was later taken out
   * of the app; nothing reads or writes it.
   *
   * It stays because a migration that has been written is never edited, and
   * removing the column would mean another migration on a table whose
   * copied-name triggers (`0012`) have to survive it, for no gain. Like
   * `meal_values`, it is a shape that outlived its use.
   */
  timerStartedAt: text('timer_started_at'),
});

export const hourEntries = sqliteTable('hour_entries', {
  ...entity,
  categoryId: text('category_id').notNull().references(() => hourCategories.id),
  entryDate: text('entry_date').notNull(),
  hours: real('hours').notNull(),
  categoryName: nameCopy('category_name'),
}, (t) => [
  /*
    A **partial** unique index, and this is the one to understand.

    One category can hold one value per day, so the pair is unique. But a plain
    unique constraint counts tombstones: clear a category and log it again on
    the same day, and the insert is rejected by a soft-deleted row still
    occupying the slot — a bug that only appears after a value has been
    cleared, which is exactly when nobody is looking for it.

    Scoping the index to live rows is what makes soft deletes and uniqueness
    coexist. Every unique constraint in this schema is scoped this way.
  */
  uniqueIndex('ux_hour_entries_category_date').on(t.categoryId, t.entryDate).where(live),
  /* Every chart reads a date range; this is the index that makes that cheap. */
  index('ix_hour_entries_date').on(t.entryDate),
]);

/**
 * A category's goal, as a history of changes rather than one number.
 *
 * Each row says "from `effective_from` on, the goal is `value`", and the goal
 * for any day is the latest row on or before it. This replaced
 * `hour_categories.target_hours_per_day` in `0009`: a single column meant
 * saving a new goal destroyed the old one, so every past day was re-judged
 * against the new goal. See `lib/target-history.ts`.
 *
 * `effective_from` is a local calendar date, like every date in this schema —
 * see trap 1. Goals that existed before this table start at `SINCE_ALWAYS`,
 * because their real history was overwritten and cannot be recovered.
 *
 * `value` is nullable for the same reason the column it replaced was: "no goal
 * from this day on" and "a goal of zero" are different facts.
 */
export const hourCategoryTargets = sqliteTable('hour_category_targets', {
  ...entity,
  categoryId: text('category_id').notNull().references(() => hourCategories.id),
  effectiveFrom: text('effective_from').notNull(),
  value: real('value'),
  categoryName: nameCopy('category_name'),
}, (t) => [
  /*
    One live change per category per day. Partial, like every unique index in
    this schema, so a change that was removed and made again is not blocked by
    its own tombstone.
  */
  uniqueIndex('ux_hour_category_targets_category_from')
    .on(t.categoryId, t.effectiveFrom)
    .where(live),
]);

/* --------------------------------------------------------------- nutrition */

export const nutritionFields = sqliteTable('nutrition_fields', {
  ...entity,
  name: text('name').notNull(),
  /** 'kcal' | 'g' | 'mg' | 'L' — chosen when the field is created. */
  unit: text('unit').notNull(),
  color: text('color').notNull(),
  showOnGraph: integer('show_on_graph', { mode: 'boolean' }).notNull(),
  showTargetOnGraph: integer('show_target_on_graph', { mode: 'boolean' }).notNull(),
  /**
   * Whether this value has a cell on the Today panel.
   *
   * Separate from `archivedAt`, which hides a value from *everywhere* — the
   * food form, the pickers, every screen that offers one. This hides a cell
   * from one grid and nothing else: a value you record but do not want to
   * read every day is still a value you record.
   *
   * Defaulted `true` because that is what every existing row meant before the
   * column existed, and a value added later is added to be looked at.
   */
  showOnToday: integer('show_on_today', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull(),
  archivedAt: text('archived_at'),
});

/**
 * A nutrition field's goal, as a history of changes. See `hourCategoryTargets`
 * — the same shape and the same reasons, for kcal and grams instead of hours.
 */
export const nutritionFieldTargets = sqliteTable('nutrition_field_targets', {
  ...entity,
  fieldId: text('field_id').notNull().references(() => nutritionFields.id),
  effectiveFrom: text('effective_from').notNull(),
  value: real('value'),
  fieldName: nameCopy('field_name'),
}, (t) => [
  uniqueIndex('ux_nutrition_field_targets_field_from').on(t.fieldId, t.effectiveFrom).where(live),
]);

/**
 * A value logged directly against a day, with no meal behind it.
 *
 * Separate from meals on purpose. A day's totals are the sum of its meals plus
 * these; a value recorded any other way would have to be added in somewhere
 * else too, and the first time the two sums disagreed nothing would say which
 * was right.
 */
export const nutritionEntries = sqliteTable('nutrition_entries', {
  ...entity,
  fieldId: text('field_id').notNull().references(() => nutritionFields.id),
  entryDate: text('entry_date').notNull(),
  value: real('value').notNull(),
  fieldName: nameCopy('field_name'),
}, (t) => [
  uniqueIndex('ux_nutrition_entries_field_date').on(t.fieldId, t.entryDate).where(live),
  index('ix_nutrition_entries_date').on(t.entryDate),
]);

/* ----------------------------------------------------------- food and meals */

export const foods = sqliteTable('foods', {
  ...entity,
  name: text('name').notNull(),
  /**
   * The **filename** of a copied image, never an absolute path.
   *
   * iOS changes the app's container path between updates, so an absolute path
   * silently breaks every image the first time the app updates — months later,
   * with no error. The full path is rebuilt at render time from the document
   * directory plus this.
   */
  imageUri: text('image_uri'),
  note: text('note'),
});

/**
 * A food's values, **per 100 g** — one row per value it carries.
 *
 * Per 100 g is how a label is written and the only basis on which one saved
 * entry serves every portion size. A row per value rather than a column per
 * value, because the fields are user-defined: a column per field would mean a
 * migration every time someone adds "Sodium".
 *
 * A food carries only the values it actually has. A missing row is "no data",
 * which is a different fact from a stored zero.
 */
export const foodNutrition = sqliteTable('food_nutrition', {
  ...entity,
  foodId: text('food_id').notNull().references(() => foods.id),
  fieldId: text('field_id').notNull().references(() => nutritionFields.id),
  per100g: real('per_100g').notNull(),
  foodName: nameCopy('food_name'),
  fieldName: nameCopy('field_name'),
}, (t) => [
  uniqueIndex('ux_food_nutrition_food_field').on(t.foodId, t.fieldId).where(live),
]);

/** A fixed recipe — a name and a list of foods with weights. */
export const savedMeals = sqliteTable('saved_meals', {
  ...entity,
  name: text('name').notNull(),
});

export const savedMealItems = sqliteTable('saved_meal_items', {
  ...entity,
  savedMealId: text('saved_meal_id').notNull().references(() => savedMeals.id),
  foodId: text('food_id').notNull().references(() => foods.id),
  grams: real('grams').notNull(),
  sortOrder: integer('sort_order').notNull(),
  savedMealName: nameCopy('saved_meal_name'),
  foodName: nameCopy('food_name'),
});

/**
 * What was actually eaten on a day.
 *
 * `name` and `description` are two different questions and were once folded
 * into one: the name is how you recognise it in a list, the description is
 * what was in it. Merging them titled every logged meal with its own
 * ingredient list.
 *
 * **A meal stores its items, never its totals.** Correcting the values on Oats
 * has to correct every meal containing oats, and a stored total would go stale
 * the moment that happened with nothing to report it.
 */
export const meals = sqliteTable('meals', {
  ...entity,
  entryDate: text('entry_date').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
}, (t) => [
  index('ix_meals_date').on(t.entryDate),
]);

export const mealItems = sqliteTable('meal_items', {
  ...entity,
  mealId: text('meal_id').notNull().references(() => meals.id),
  foodId: text('food_id').notNull().references(() => foods.id),
  grams: real('grams').notNull(),
  mealName: nameCopy('meal_name'),
  foodName: nameCopy('food_name'),
});

/**
 * What a meal actually contained, per field — as recorded, not as calculated.
 *
 * **This is not a stored derived value, which is why it does not break trap 3.**
 * The note on `meals` above says a meal stores its items and never its totals,
 * and that was written before the entry sheet existed. What the sheet does is
 * different in kind: the computed figure is a *suggestion*, and a typed one
 * replaces it. Its own comment puts it best — "a portion is rarely exactly what
 * the label says, and a form that overrides your correction is worse than one
 * that never helped."
 *
 * So these rows are an observation the user made, and nothing else in the
 * database can reproduce them:
 *
 * - a meal eaten out has values and **no items at all**; deriving from items
 *   would make it impossible to log
 * - a corrected figure (210 kcal on the label, 235 as weighed) must survive,
 *   and re-deriving would silently discard it
 * - a value logged under a field since archived stays readable, because the
 *   day it belongs to already happened
 *
 * A row per value rather than a JSON column on `meals`, for the same reason as
 * `food_nutrition`: the fields are user-defined, and a period rollup is then
 * one `sum(value) ... group by field_id` instead of parsing every meal of the
 * year in JavaScript.
 */
export const mealValues = sqliteTable('meal_values', {
  ...entity,
  mealId: text('meal_id').notNull().references(() => meals.id),
  fieldId: text('field_id').notNull().references(() => nutritionFields.id),
  value: real('value').notNull(),
  mealName: nameCopy('meal_name'),
  fieldName: nameCopy('field_name'),
}, (t) => [
  uniqueIndex('ux_meal_values_meal_field').on(t.mealId, t.fieldId).where(live),
]);

/* --------------------------------------------------------------------- gym */

export const muscleGroups = sqliteTable('muscle_groups', {
  ...entity,
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

/**
 * How a set is measured — rows, not a hardcoded union.
 *
 * `kg`, `Bodyweight` and `Bodyweight + kg` ship as built-ins and the user can
 * add named kinds of their own. The *arithmetic* still has only those three
 * shapes, so a custom kind carries a `basis` saying which one it follows.
 */
export const measurementOptions = sqliteTable('measurement_options', {
  ...entity,
  name: text('name').notNull(),
  hint: text('hint').notNull(),
  /** 'weight_reps' | 'bodyweight' | 'bodyweight_plus' — which arithmetic it follows. */
  basis: text('basis').notNull(),
  builtIn: integer('built_in', { mode: 'boolean' }).notNull(),
});

export const exercises = sqliteTable('exercises', {
  ...entity,
  name: text('name').notNull(),
  muscleGroupId: text('muscle_group_id').notNull().references(() => muscleGroups.id),
  description: text('description'),
  equipment: text('equipment'),
  measurementKind: text('measurement_kind').notNull(),
  archivedAt: text('archived_at'),
  muscleGroupName: nameCopy('muscle_group_name'),
  measurementName: nameCopy('measurement_name'),
  /**
   * The muscles the exercise works most, as comma-separated anatomical slugs
   * (`gluteus_maximus,quadriceps`) — what the "Muscles worked" map colours in
   * strongest. Filled from the starting library; `null` on an exercise someone
   * made themselves, which simply shows no map (0015).
   */
  primaryMuscles: text('primary_muscles'),
  /** The muscles it works as helpers, the same way, coloured in lighter (0015). */
  secondaryMuscles: text('secondary_muscles'),
}, (t) => [
  index('ix_exercises_muscle_group').on(t.muscleGroupId),
]);

/**
 * Reference links on an exercise — a row each rather than a joined string.
 *
 * A delimiter in a text column is a parser waiting to be written, and the
 * first URL containing the delimiter breaks it.
 */
export const exerciseLinks = sqliteTable('exercise_links', {
  ...entity,
  exerciseId: text('exercise_id').notNull().references(() => exercises.id),
  url: text('url').notNull(),
  sortOrder: integer('sort_order').notNull(),
  exerciseName: nameCopy('exercise_name'),
});

export const exerciseMedia = sqliteTable('exercise_media', {
  ...entity,
  exerciseId: text('exercise_id').notNull().references(() => exercises.id),
  /** 'image' | 'video'. */
  kind: text('kind').notNull(),
  /** Relative, for the reason given on `foods.imageUri`. */
  filename: text('filename').notNull(),
  sortOrder: integer('sort_order').notNull(),
  exerciseName: nameCopy('exercise_name'),
});

export const workoutTemplates = sqliteTable('workout_templates', {
  ...entity,
  name: text('name').notNull(),
  description: text('description').notNull(),
  /** Overrides the global rest timer while this template is being run. */
  restSeconds: integer('rest_seconds'),
  plannedMinutes: integer('planned_minutes'),
  sortOrder: integer('sort_order').notNull(),
  archivedAt: text('archived_at'),
});

export const workoutTemplateExercises = sqliteTable('workout_template_exercises', {
  ...entity,
  templateId: text('template_id').notNull().references(() => workoutTemplates.id),
  exerciseId: text('exercise_id').notNull().references(() => exercises.id),
  sortOrder: integer('sort_order').notNull(),
  templateName: nameCopy('template_name'),
  exerciseName: nameCopy('exercise_name'),
});

/**
 * One session.
 *
 * `template_id` being non-null is what "planned" means on the Home chart —
 * templates carry no weekday schedule, so a planned session is simply one that
 * came from a saved template rather than being assembled on the spot.
 */
export const workouts = sqliteTable('workouts', {
  ...entity,
  workoutDate: text('workout_date').notNull(),
  templateId: text('template_id').references(() => workoutTemplates.id),
  notes: text('notes'),
  /** Null while the session is still in progress. */
  finishedAt: text('finished_at'),
  /** Banked when the session finishes, excluding time spent paused. */
  minutes: integer('minutes'),
  /** Null for a session assembled on the spot, like `template_id`. */
  templateName: nameCopy('template_name'),
}, (t) => [
  index('ix_workouts_date').on(t.workoutDate),
]);

export const workoutExercises = sqliteTable('workout_exercises', {
  ...entity,
  workoutId: text('workout_id').notNull().references(() => workouts.id),
  exerciseId: text('exercise_id').notNull().references(() => exercises.id),
  sortOrder: integer('sort_order').notNull(),
  note: text('note'),
  exerciseName: nameCopy('exercise_name'),
}, (t) => [
  uniqueIndex('ux_workout_exercises_workout_exercise')
    .on(t.workoutId, t.exerciseId).where(live),
]);

export const workoutSets = sqliteTable('workout_sets', {
  ...entity,
  workoutExerciseId: text('workout_exercise_id').notNull()
    .references(() => workoutExercises.id),
  setNumber: integer('set_number').notNull(),
  /**
   * Which piece of the set this row is.
   *
   * **`(set_number, part_number)` is what a set is now, not `set_number`
   * alone.** A drop set — `8 × 14 kg` straight into `4 × 12 kg` with no rest
   * — is one set holding two pieces of work, and writing it as two rows with
   * two `set_number`s would claim a rest that never happened and make a
   * five-set session count as ten.
   *
   * Defaults to 1, so every row written before this became part one of its
   * own set and nothing had to be rewritten. See migration 0008.
   */
  partNumber: integer('part_number').notNull().default(1),
  reps: integer('reps').notNull(),
  /** Meaning depends on the exercise's `measurement_kind`. Always kilograms. */
  weightKg: real('weight_kg').notNull(),
  /** Two steps away — through `workout_exercises` — and kept all the same. */
  exerciseName: nameCopy('exercise_name'),
}, (t) => [
  index('ix_workout_sets_entry').on(t.workoutExerciseId, t.setNumber, t.partNumber),
]);

/* ------------------------------------------------------------- body weight */

/**
 * What you weighed on a given day.
 *
 * **A dated log, not one number in `settings`.** Bodyweight work is only
 * measurable against the weight you were at the time, so a single current
 * figure would silently rewrite every past session the next time you stepped
 * on the scales — two hundred days of volume moving because of this morning.
 * A row per day means a session in March is still scored against March.
 *
 * Same shape as `hour_entries` and for the same reason: one value per day,
 * upserted on the date, the unique index scoped to live rows so a cleared
 * entry does not leave a tombstone squatting on the slot.
 *
 * Kilograms, like every other weight in this schema. See trap 2 in docs/principles.md.
 */
export const bodyWeights = sqliteTable('body_weights', {
  ...entity,
  entryDate: text('entry_date').notNull(),
  kg: real('kg').notNull(),
}, (t) => [
  uniqueIndex('ux_body_weights_date').on(t.entryDate).where(live),
  index('ix_body_weights_date').on(t.entryDate),
]);

/* ------------------------------------------------------------------ cardio */

export const cardioTypes = sqliteTable('cardio_types', {
  ...entity,
  name: text('name').notNull(),
  description: text('description'),
  /**
   * Which calorie model this activity follows: 'walking' | 'running' |
   * 'trail' | 'cycling'. Added in `0010`; existing custom types were mapped by
   * name and anything unclear became 'walking', the lowest estimate, which
   * Settings can change.
   */
  kind: text('kind').$type<CardioKind>().notNull().default('walking'),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull(),
  weeklyDistanceGoalM: integer('weekly_distance_goal_m'),
  weeklySessionGoal: integer('weekly_session_goal'),
  sortOrder: integer('sort_order').notNull(),
  archivedAt: text('archived_at'),
});

export const cardioSessions = sqliteTable('cardio_sessions', {
  ...entity,
  cardioTypeId: text('cardio_type_id').notNull().references(() => cardioTypes.id),
  /** The local calendar day the session started on. */
  sessionDate: text('session_date').notNull(),
  /** 'recording' | 'paused' | 'completed'. */
  status: text('status').$type<CardioStatus>().notNull(),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  /**
   * What the recording is called — "Morning run".
   *
   * Added in `0002`. The column was missed when `0000` was written, while the
   * recording screen had already been setting it and two screens were already
   * reading it. Nullable, because a session saved before this shipped has no
   * title and inventing one would be a worse answer than none.
   */
  title: text('title'),
  /** Moving time: excludes pauses. Pace is computed from it, never stored. */
  durationSeconds: integer('duration_seconds').notNull(),
  distanceM: real('distance_m').notNull(),
  calories: integer('calories'),
  notes: text('notes'),
  targetDistanceM: real('target_distance_m'),
  targetDurationSeconds: integer('target_duration_seconds'),
  targetCalories: integer('target_calories'),
  targetPaceSPerKm: integer('target_pace_s_per_km'),
  cardioTypeName: nameCopy('cardio_type_name'),
}, (t) => [
  index('ix_cardio_sessions_date').on(t.sessionDate),
]);

/**
 * One GPS fix.
 *
 * Rows rather than an encoded polyline on the session — an open question
 * until the schema settled it. Rows are appendable while a recording is
 * running, which a polyline is not without rewriting the whole string on every
 * fix, and they keep `accuracy_m` per point so a bad fix can be rejected after
 * the fact rather than only as it arrives.
 *
 * The recorder appends the accepted fixes as a run goes
 * (`features/cardio/recorder.ts`), which is what lets a killed app come back
 * with its route.
 */
export const cardioTrackPoints = sqliteTable('cardio_track_points', {
  ...entity,
  sessionId: text('session_id').notNull().references(() => cardioSessions.id),
  recordedAt: text('recorded_at').notNull(),
  latitude: real('latitude').notNull(),
  longitude: real('longitude').notNull(),
  altitudeM: real('altitude_m'),
  /** As reported by the OS. Used to reject fixes that drifted. */
  accuracyM: real('accuracy_m'),
  speedMps: real('speed_mps'),
  /**
   * Moving time at this fix, in seconds from the start — pauses excluded.
   *
   * Added in `0010`. `recorded_at` is wall-clock time, and a gap between two
   * fixes does not say whether it was a pause: the 5 m distance filter means
   * standing still produces no fixes either. The charts' time axis needs
   * moving time, so it is recorded as each fix arrives. Null on points saved
   * before `0010`, which fall back to their wall-clock offset.
   */
  movingSeconds: real('moving_seconds'),
  /**
   * Which stretch of the recording this fix belongs to — 0, then +1 after
   * every resume. The route is drawn as one line per segment so a pause is
   * not a straight line across the map, and distance is never measured from
   * the last fix before a pause to the first one after it.
   */
  segment: integer('segment').notNull().default(0),
}, (t) => [
  index('ix_cardio_track_points_session').on(t.sessionId),
]);

/* ------------------------------------------------------------------- todos */

/**
 * One task on a given day.
 *
 * Per-day rather than a rolling list: the app is organised around calendar
 * days, and a task that quietly follows you forward for three weeks is a
 * different product.
 *
 * `quadrant` is null for a task written in the simple list and set for one
 * filed into the Eisenhower matrix. The two lists are separate, so null is a
 * first-class value rather than "not yet sorted".
 */
export const todos = sqliteTable('todos', {
  ...entity,
  entryDate: text('entry_date').notNull(),
  text: text('text').notNull(),
  done: integer('done', { mode: 'boolean' }).notNull(),
  /** null | 'urgent-important' | 'urgent-only' | 'important-only' | 'neither' */
  quadrant: text('quadrant'),
  sortOrder: integer('sort_order').notNull(),
}, (t) => [
  index('ix_todos_date').on(t.entryDate),
]);

/* -------------------------------------------------------------------- pins */

/**
 * Things pinned to the top of their own list.
 *
 * Added in `0002`. **`item_id` carries no foreign key on purpose**: what it
 * points at depends on `kind` — an exercise, a food, a saved meal or a
 * template — and SQLite cannot express a reference whose target table varies.
 * The cost is that a pin can outlive the thing it points at, which is why
 * `usePinPartition` skips an id it cannot resolve rather than rendering a gap.
 *
 * `sort_order` is pin order, not list order. Pinning four exercises and having
 * them reshuffle on every render would defeat the point of pinning them, so
 * the newest pin goes last and the list stays stable as it grows.
 */
export const pins = sqliteTable('pins', {
  ...entity,
  /** 'exercise' | 'food' | 'savedMeal' | 'template'. */
  kind: text('kind').notNull(),
  itemId: text('item_id').notNull(),
  sortOrder: integer('sort_order').notNull(),
  /** Whichever table `kind` names — the same four the pin can point at. */
  itemName: nameCopy('item_name'),
}, (t) => [
  uniqueIndex('ux_pins_kind_item').on(t.kind, t.itemId).where(live),
]);

/* --------------------------------------------------------- workout draft */

/**
 * The workout in progress, parked so it survives the app being killed.
 *
 * One row, ever — there is one session at a time.
 *
 * **This is the one place a JSON column is the right answer, and it is worth
 * saying why given `nutrition_entries` exists a few tables up.** That one is a
 * row per value precisely because it is *queried*: a period rollup sums it,
 * grouped by field. This is the opposite kind of thing. It is opaque client state,
 * read and written whole, never filtered, never aggregated, and never joined —
 * and it holds half-typed text like `reps: '8'`, `weightKg: '77.'`, which has
 * no honest column type at all.
 *
 * Modelling it as real rows would mean either discarding the half-typed values,
 * which is what makes a decimal impossible to enter, or inventing columns that
 * store `'77.'` in a `REAL`. A blob the app writes and reads back verbatim is
 * both simpler and more truthful.
 *
 * The session becomes real rows in `workouts` when it is finished. This is only
 * for the gap in between, which on a gym floor can be an hour of the phone
 * sitting in a bag while Android looks for memory to reclaim.
 */
export const workoutDraft = sqliteTable('workout_draft', {
  ...entity,
  /** The whole `stores/workout.ts` state, serialised. */
  state: text('state').notNull(),
});
