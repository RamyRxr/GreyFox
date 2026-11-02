/**
 * Domain types, written directly from `docs/data-model.md`.
 *
 * These are the contract between screens and data. The values come from
 * SQLite through Drizzle, and screens never learn how — which is what let the
 * screens be built against stand-in data first and kept when the database
 * arrived.
 *
 * Conventions carried over from the schema:
 *   - `id` is a UUID string
 *   - a calendar day is 'YYYY-MM-DD', never a timestamp
 *   - a timestamp is ISO 8601
 *   - weight is always kilograms, distance always metres, duration seconds
 */

/** A calendar day: 'YYYY-MM-DD'. */
export type DateKey = string;
/** An ISO 8601 instant. */
export type Timestamp = string;

export interface Entity {
  id: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  deletedAt: Timestamp | null;
}

/* ------------------------------------------------------------------ hours */

export interface HourCategory extends Entity {
  name: string;
  color: string;
  /** When its stopwatch was started; null when it is not running. See `lib/hour-timer.ts`. */
  timerStartedAt: string | null;
  /*
    No goal here. A category's goal depends on which day you ask about, so it
    lives in `hour_category_targets` and is read with `targetOn` for a date —
    see `lib/target-history.ts`.
  */
  showOnGraph: boolean;
  /**
   * Whether its dashed target line is drawn on that chart.
   *
   * Separate from `showOnGraph` because they answer different questions. A
   * category can be worth charting without its goal cluttering the plot, and
   * a goal is worth seeing only when the line it belongs to is there at all.
   */
  showTargetOnGraph: boolean;
  sortOrder: number;
  archivedAt: Timestamp | null;
}

/* -------------------------------------------------------------- nutrition */

export interface NutritionField extends Entity {
  name: string;
  /** `kcal`, `g`, `mg`, `L` — chosen when the field is created. */
  unit: string;
  /** The dot beside the name, and this field's slice of its unit's bar. */
  color: string;
  /** Whether this field is drawn on the Home tab's Nutrition chart. */
  showOnGraph: boolean;
  /** Whether its dashed target line is drawn. See `HourCategory`. */
  showTargetOnGraph: boolean;
  /**
   * Whether this value has a cell on the Today panel.
   *
   * Not the same question as archiving. Archiving hides a value everywhere and
   * is how you retire one; this hides a cell from one grid, so a value you
   * record without wanting to read it daily stays out of the way.
   */
  showOnToday: boolean;
  /* No goal here either — see `HourCategory`. It is `nutrition_field_targets`. */
  sortOrder: number;
  archivedAt: Timestamp | null;
}

/**
 * One food inside a meal: which food, and how much of it.
 *
 * Weight in grams, always, because a food's values are stored per 100 g. The
 * pair is enough to reconstruct every number, which is why a meal keeps its
 * items rather than only the totals they produced — reopening a meal can then
 * show the plate again instead of four numbers with no explanation.
 */
export interface MealItem {
  foodId: string;
  grams: number;
}

/**
 * An ingredient, with its values **per 100 g**.
 *
 * Per 100 g is how nutrition labels are written and the only basis on which
 * one saved entry serves every portion size. Logging then needs a weight and
 * nothing else, and the arithmetic happens once in code rather than every day
 * in your head.
 *
 * `per100g` is keyed by nutrition field id, and **a food carries only the
 * fields it actually has values for**. Storing a zero for the rest would make
 * "no data" and "none of it" indistinguishable, which matters the first time a
 * total looks wrong and nothing explains why.
 */
export interface Food {
  id: string;
  name: string;
  /** A photo from the library. Temporary URI until persistence lands. */
  imageUri: string | null;
  /** Optional: a brand, a shop, how it is prepared. Empty when unset. */
  note?: string;
  per100g: Record<string, number>;
}

/**
 * A saved recipe: a name, and the foods and weights that make it up.
 *
 * Nothing nutritional is stored here. Totals are computed from the foods at
 * the moment the meal is used, so correcting a food's values corrects every
 * recipe containing it — the alternative silently keeps stale numbers in every
 * meal that referenced it, with nothing to say they had drifted.
 */
export interface SavedMeal {
  id: string;
  name: string;
  items: MealItem[];
}

/**
 * One thing eaten on a given day, with what it contained.
 *
 * Nutrition used to be a single number per field per day — 2,140 kcal typed in
 * once, with no record of where it came from. A day is actually a handful of
 * meals, and totals are the *sum* of them: storing the meals means the total
 * can never disagree with its parts, and "what did I eat" becomes answerable.
 *
 * `values` is keyed by nutrition field id, so a user-defined field like Fibre
 * works the same as Kcal with no schema change. `items` is what it was built
 * from, when it was built from the library — copied in rather than referenced,
 * so editing a recipe afterwards cannot rewrite a day already logged.
 */
export interface Meal {
  id: string;
  /**
   * What it is called — "Usual breakfast".
   *
   * Separate from `description`, which is what was in it. A meal answers two
   * questions and they are not the same one: the name is how you recognise it
   * in a list, the description is what you actually ate. Folding them together
   * meant every logged meal was titled with its own ingredient list.
   */
  name: string;
  /** Free text: what was in it, or a note about it. May be empty. */
  description: string;
  values: Record<string, number>;
  items: MealItem[];
}

/* -------------------------------------------------------------------- gym */

export interface MuscleGroup extends Entity {
  name: string;
  sortOrder: number;
}

/**
 * How a set for this exercise is measured. This exists because the prototype
 * logs Dips as "+10 kg" and Bench Press as "75 kg" — the same column meaning
 * two different things. Without the distinction, weekly volume silently
 * mixes them.
 */
export type MeasurementKind = 'weight_reps' | 'bodyweight' | 'bodyweight_plus';

/**
 * A named way of measuring a set, as offered by the exercise form.
 *
 * The *arithmetic* still has only the three shapes above — that is what
 * `volumeKg` branches on, and inventing a fourth would mean inventing what it
 * means. What a user can add is a **name and an explanation** for one of those
 * three: "Weighted vest", "Banded", "Each side". So an option carries a
 * `basis` saying which arithmetic it follows, and the picker asks for it
 * rather than guessing — a custom bodyweight movement filed under the default
 * would quietly contribute load it never had.
 *
 * The three seeded options use the legacy `MeasurementKind` strings as their
 * ids, so every exercise written before this existed still resolves.
 */
export interface MeasurementOption extends Entity {
  name: string;
  /** One line of examples: "Weighted dips or pull-ups". */
  hint: string;
  basis: MeasurementKind;
  /** The seeded three, which cannot be removed. */
  builtIn: boolean;
}

export interface Exercise extends Entity {
  name: string;
  muscleGroupId: string;
  description: string | null;
  equipment: string | null;
  /**
   * Links showing or explaining the movement — YouTube, Instagram, an article.
   *
   * A still photo cannot show tempo or the path of the bar, and hosting video
   * is not something a local-first app should take on, so the app stores links
   * and lets the phone open them.
   *
   * A list rather than the single `videoUrl` this used to be: one movement
   * usually has a demo, a cue you keep rewatching and a form check, and there
   * was nowhere to put the second one.
   */
  links: string[];
  /**
   * The id of a `MeasurementOption`, not one of the three bases directly.
   *
   * A plain string because the list is user-extensible now. The three built-in
   * options use the basis strings as their ids, so this stays readable and
   * every exercise written before custom options existed still resolves.
   */
  measurementKind: string;
  archivedAt: Timestamp | null;
  /**
   * The muscles it works most and as helpers, as anatomical slugs
   * (`pectoralis_major`) — see `lib/muscles.ts` for their names and where each
   * sits on the body map. Empty on an exercise someone made themselves.
   */
  primaryMuscles: string[];
  secondaryMuscles: string[];
}

/**
 * A photo or clip attached to an exercise, while the app still holds it in
 * memory.
 *
 * `uri` is what the picker hands back — a temporary location the OS may purge —
 * or, for a starting-library picture, its `library:` name: a picture inside
 * the app, never a file (see `lib/library-media.ts`; show it with `mediaSource`).
 * When the exercise is saved, the file is copied into the app's document
 * directory and only the filename is kept, because iOS changes the container
 * path between updates and an absolute path silently breaks every image —
 * see `addExerciseMedia`.
 */
export interface DraftMedia {
  id: string;
  kind: 'image' | 'video';
  uri: string;
}

export interface WorkoutTemplate extends Entity {
  name: string;
  /** What the day is for — "heavy chest, light triceps". May be empty. */
  description: string;
  /**
   * A rest this template overrides the global default with, in seconds.
   *
   * `null` means "use whatever Settings says", and that is the important
   * half: copying the default in at creation would freeze it, so raising the
   * global rest later would leave every existing template on the old value
   * with nothing to explain why.
   */
  restSeconds: number | null;
  /**
   * How long the session is *meant* to take, in minutes. `null` for no plan.
   *
   * A plan, never a measurement. What a session actually took is already
   * recorded per day in `gymMinutes`, and writing the measured figure back
   * here would be storing a derived value — it would go stale the first time
   * a session ran long and nothing would say so.
   */
  plannedMinutes: number | null;
  sortOrder: number;
  archivedAt: Timestamp | null;
  exerciseIds: string[];
}

/**
 * One rep×weight inside a set.
 *
 * **A set is no longer one row.** Dropping the weight without racking the bar
 * — `8 × 14 kg` straight into `4 × 12 kg` — is one set containing two pieces
 * of work, and logging it as two sets says something different: it claims two
 * rests that never happened, and it makes a five-set session read as ten.
 *
 * So rows sharing a `setNumber` under one `workoutExerciseId` are parts of the
 * same set, ordered by `partNumber`. A plain set is a set with one part, which
 * is exactly what every row written before this was.
 *
 * Volume, top set and total reps all still read straight off the flat list of
 * rows and stay correct without knowing any of this — only *counting sets*
 * needs the grouping, which is what `countSets` is for.
 */
export interface WorkoutSet extends Entity {
  workoutExerciseId: string;
  setNumber: number;
  /** 1 for a plain set; 2, 3… for each drop within the same set. */
  partNumber: number;
  reps: number;
  /** Meaning depends on the exercise's `measurementKind`. */
  weightKg: number;
}

/* ----------------------------------------------------------------- cardio */

/**
 * Which calorie model an activity follows — see `lib/cardio-energy.ts`.
 *
 * A type is named by the user ("Morning loop", "Ride Bike"), so its name
 * cannot say how hard it is. The kind can: walking, running, running on rough
 * ground, or cycling each burn energy at a different rate for the same
 * distance, and a ride scored as a run is the error this exists to prevent.
 */
export type CardioKind = 'walking' | 'running' | 'trail' | 'cycling';

export interface CardioType extends Entity {
  name: string;
  description: string | null;
  /** Which calorie model this activity follows. Added in `0010`. */
  kind: CardioKind;
  isDefault: boolean;
  weeklyDistanceGoalM: number | null;
  weeklySessionGoal: number | null;
  sortOrder: number;
  archivedAt: Timestamp | null;
}

export type CardioStatus = 'recording' | 'paused' | 'completed';

export interface CardioSession extends Entity {
  cardioTypeId: string;
  sessionDate: DateKey;
  status: CardioStatus;
  startedAt: Timestamp;
  endedAt: Timestamp | null;
  title: string | null;
  durationSeconds: number;
  distanceM: number;
  calories: number | null;
  notes: string | null;
  targetDistanceM: number | null;
  targetDurationSeconds: number | null;
  targetCalories: number | null;
  targetPaceSPerKm: number | null;
}

/* --------------------------------------------------------------- settings */

export type GraphView = 'day' | 'week' | 'month' | 'year';

export type ThemePreference = 'dark' | 'light' | 'system';

/** A language the app is written in. */
export type Language = 'en' | 'fr';

/** What the language setting holds: one of the languages, or `system` to follow the phone. */
export type LanguageSetting = Language | 'system';

export interface Settings {
  /**
   * Which palette to use. `system` follows the phone.
   *
   * It was `'dark'` — the only value the app could render — until the
   * stylesheets moved behind `makeStyles`. The column has always been text;
   * only what the app is prepared to read out of it has changed.
   */
  theme: ThemePreference;
  /**
   * Which language the app speaks. `system` follows the phone: the first of
   * its preferred languages the app is written in, English when none is.
   * See `resolveLanguage` in `src/i18n`.
   */
  language: LanguageSetting;
  /** 0 = Sunday, 1 = Monday. */
  startOfWeek: 0 | 1;
  defaultGraphView: GraphView;
  /**
   * Which task list the Plan section shows.
   *
   * A stored preference rather than component state, because it is a way of
   * working rather than a view toggle — someone who thinks in quadrants wants
   * them there tomorrow too, not just until the screen unmounts.
   */
  todoMode: 'simple' | 'matrix';
  /**
   * Whether daily targets are drawn on the Home chart.
   *
   * The chart already carries a line per category; the target adds one more on
   * top of them. Useful when you are working to a goal, clutter when you are
   * just reading what happened, so it is a preference rather than a fixed
   * choice.
   */
  showHourTargets: boolean;
  restTimerSeconds: number;
  /** How tall you are, in metres. Null until entered. See the schema. */
  heightM: number | null;
  seededAt: Timestamp | null;
  /** When a backup was last exported. Null until the first. See the schema. */
  lastBackupAt: Timestamp | null;
  /** Whether the daily "log today" reminder is on. See the schema. */
  reminderEnabled: boolean;
  /** When it fires, in minutes after midnight on the phone's clock. */
  reminderMinutes: number;
}

/* ------------------------------------------------------------------ todos */

/**
 * Where a task sits on the urgent/important grid.
 *
 * Eisenhower's four boxes, named by what they are rather than by what you are
 * supposed to do about them — "delegate" and "drop" are advice, and advice
 * about someone's own day does not belong in a type. `null` means the task was
 * written in the simple list and was never sorted, which is the common case
 * and must stay a first-class one: switching to the matrix should not demand
 * that every existing task be filed before the screen works.
 */
export type TodoQuadrant =
  | 'urgent-important'
  | 'urgent-only'
  | 'important-only'
  | 'neither';

/**
 * One task on a given day.
 *
 * Deliberately per-day rather than a rolling list: the app is organised around
 * calendar days, and a task that quietly follows you forward for three weeks
 * is a different product.
 */
export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  /** Null for a task written in the simple list. See `TodoQuadrant`. */
  quadrant: TodoQuadrant | null;
}

/* ------------------------------------------------------------------- pins */

/**
 * The kinds of thing that can be pinned to the top of their own list.
 *
 * A closed union rather than an open string, because every kind needs a list
 * that knows how to render a pinned section — a typo would otherwise create a
 * silent bucket that nothing ever reads.
 */
export type PinKind = 'exercise' | 'food' | 'savedMeal' | 'template';

/* ------------------------------------------------- editing (pre-persistence) */

/**
 * A set while it is being typed.
 *
 * Fields are strings, not numbers, because a half-typed value is not a number:
 * "7." and "" both have to survive a render, and coercing them early makes the
 * cursor jump and the field fight the user.
 */
export interface DraftPart {
  reps: string;
  weightKg: string;
}

/**
 * A set while it is being typed: one part, or several.
 *
 * `parts` is never empty — an empty set is removed rather than kept as a set
 * with nothing in it. See `WorkoutSet` for why a set holds parts at all, and
 * `normaliseDraftSet` for how a session parked under the old one-part shape is
 * read back.
 */
export interface DraftSet {
  parts: DraftPart[];
}

/** One exercise inside today's workout, with its draft sets and note. */
export interface WorkoutEntry {
  exerciseId: string;
  sets: DraftSet[];
  note: string;
  /**
   * Marked complete by hand.
   *
   * Separate from "has sets" because the two are genuinely different: a
   * bodyweight exercise, a set done away from the phone, or one deliberately
   * skipped all need a way to be closed out without inventing numbers.
   */
  done: boolean;
}

/* ---------------------------------------------- view models used by screens */

/**
 * A finished gym session, kept so it can be reopened later.
 *
 * Stored as a flat record of what was done rather than as references into the
 * live workout, because the workout is cleared when it finishes — the history
 * has to stand on its own.
 */
export interface WorkoutSession {
  /** The `workouts` row, so a finished session can be corrected or deleted. */
  id: string;
  date: DateKey;
  templateName: string | null;
  minutes: number;
  entries: {
    /** The `workout_exercises` row this exercise's sets belong to. */
    id: string;
    exerciseId: string;
    name: string;
    sets: SessionSet[];
    note: string;
  }[];
}

/**
 * One part of one set, as a finished session records it.
 *
 * Carries `setNumber` because without it a session cannot tell a five-set
 * workout from a three-set workout with two drops in it — the flat list looks
 * identical either way. Everything that sums (volume, reps) ignores it;
 * everything that counts sets needs it.
 */
export interface SessionSet {
  setNumber: number;
  reps: number;
  weightKg: number;
}

/** One past session of a single exercise, for the history list. */
export interface ExerciseHistoryEntry {
  date: DateKey;
  sets: WorkoutSet[];
  note: string | null;
  topSetKg: number;
}
