/**
 * Domain types, written directly from `docs/data-model.md`.
 *
 * These are the contract between screens and data. During the UI pass the
 * values come from `src/mocks`; later they come from SQLite through Drizzle.
 * Screens never learn which — that is the whole point of writing these first.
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
  targetHoursPerDay: number | null;
  showOnGraph: boolean;
  sortOrder: number;
  archivedAt: Timestamp | null;
}

export interface HourEntry extends Entity {
  categoryId: string;
  entryDate: DateKey;
  hours: number;
}

/* -------------------------------------------------------------- nutrition */

export interface NutritionField extends Entity {
  name: string;
  unit: string;
  dailyTarget: number | null;
  sortOrder: number;
  archivedAt: Timestamp | null;
}

export interface NutritionEntry extends Entity {
  fieldId: string;
  entryDate: DateKey;
  value: number;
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

export interface Exercise extends Entity {
  name: string;
  muscleGroupId: string;
  description: string | null;
  equipment: string | null;
  measurementKind: MeasurementKind;
  archivedAt: Timestamp | null;
}

export interface ExerciseMedia extends Entity {
  exerciseId: string;
  kind: 'image' | 'video';
  /** Relative filename only — never an absolute path. See the schema notes. */
  filename: string;
  sortOrder: number;
}

export interface WorkoutTemplate extends Entity {
  name: string;
  sortOrder: number;
  archivedAt: Timestamp | null;
  exerciseIds: string[];
}

export interface Workout extends Entity {
  workoutDate: DateKey;
  templateId: string | null;
  notes: string | null;
  finishedAt: Timestamp | null;
}

export interface WorkoutExercise extends Entity {
  workoutId: string;
  exerciseId: string;
  sortOrder: number;
  note: string | null;
}

export interface WorkoutSet extends Entity {
  workoutExerciseId: string;
  setNumber: number;
  reps: number;
  /** Meaning depends on the exercise's `measurementKind`. */
  weightKg: number;
}

/* ----------------------------------------------------------------- cardio */

export interface CardioType extends Entity {
  name: string;
  description: string | null;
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

export interface TrackPoint {
  sessionId: string;
  recordedAt: Timestamp;
  latitude: number;
  longitude: number;
  altitudeM: number | null;
  accuracyM: number | null;
  speedMps: number | null;
}

/* --------------------------------------------------------------- settings */

export type GraphView = 'week' | 'month' | 'year';

export interface Settings {
  theme: 'dark';
  language: string;
  /** 0 = Sunday, 1 = Monday. */
  startOfWeek: 0 | 1;
  defaultGraphView: GraphView;
  restTimerSeconds: number;
  seededAt: Timestamp | null;
}

/* ------------------------------------------------------------------ todos */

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
}

/* ------------------------------------------------- editing (pre-persistence) */

/**
 * A set while it is being typed.
 *
 * Fields are strings, not numbers, because a half-typed value is not a number:
 * "7." and "" both have to survive a render, and coercing them early makes the
 * cursor jump and the field fight the user.
 */
export interface DraftSet {
  reps: string;
  weightKg: string;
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

/** One exercise inside today's workout, with its sets already attached. */
export interface WorkoutExerciseView {
  exercise: Exercise;
  workoutExercise: WorkoutExercise;
  sets: WorkoutSet[];
  /** Summary of the most recent previous session, for the "Last: …" line. */
  lastSession: string | null;
}

/** One past session of a single exercise, for the history list. */
export interface ExerciseHistoryEntry {
  date: DateKey;
  sets: WorkoutSet[];
  note: string | null;
  topSetKg: number;
}
