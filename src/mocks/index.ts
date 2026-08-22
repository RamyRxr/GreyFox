/**
 * Fake data for the UI pass.
 *
 * Values mirror the prototype so screens look like the design, but the
 * *shapes* are the real ones from `src/types`. When the database lands, this
 * file is deleted and the hooks in `src/features` start returning rows from
 * SQLite instead. If the seam held, no screen should need to change.
 */
import type {
  CardioSession,
  CardioType,
  Exercise,
  ExerciseHistoryEntry,
  HourCategory,
  MuscleGroup,
  NutritionField,
  Settings,
  WorkoutTemplate,
} from '@/types';

const NOW = '2026-08-19T09:41:00.000Z';

/** Fills in the four columns every row carries, so mocks stay readable. */
const entity = (id: string) => ({
  id,
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
});

export const TODAY: string = '2026-08-19';

/* ------------------------------------------------------------------ hours */

export const hourCategories: HourCategory[] = [
  { ...entity('hc-sleep'), name: 'Sleep', color: '#9184d9', targetHoursPerDay: 8, showOnGraph: true, sortOrder: 0, archivedAt: null },
  { ...entity('hc-dev'), name: 'Dev', color: '#7ab8b0', targetHoursPerDay: 5, showOnGraph: true, sortOrder: 1, archivedAt: null },
  { ...entity('hc-french'), name: 'French', color: '#7a9fd9', targetHoursPerDay: 2, showOnGraph: true, sortOrder: 2, archivedAt: null },
  { ...entity('hc-design'), name: 'Design', color: '#d98fa8', targetHoursPerDay: 2, showOnGraph: true, sortOrder: 3, archivedAt: null },
  { ...entity('hc-drawing'), name: 'Drawing', color: '#d9b784', targetHoursPerDay: 1, showOnGraph: false, sortOrder: 4, archivedAt: null },
];

/** Today's logged hours, keyed by category id. Missing key = not logged yet. */
export const todayHours: Record<string, number> = {
  'hc-sleep': 7.5,
  'hc-dev': 5,
  'hc-french': 1.5,
  'hc-design': 2,
};

/* -------------------------------------------------------------- nutrition */

export const nutritionFields: NutritionField[] = [
  { ...entity('nf-kcal'), name: 'Kcal', unit: 'kcal', dailyTarget: 2400, sortOrder: 0, archivedAt: null },
  { ...entity('nf-protein'), name: 'Protein', unit: 'g', dailyTarget: 160, sortOrder: 1, archivedAt: null },
  { ...entity('nf-carbs'), name: 'Carbs', unit: 'g', dailyTarget: null, sortOrder: 2, archivedAt: null },
  { ...entity('nf-fat'), name: 'Fat', unit: 'g', dailyTarget: null, sortOrder: 3, archivedAt: null },
];

export const todayNutrition: Record<string, number> = {
  'nf-kcal': 2140,
  'nf-protein': 146,
  'nf-carbs': 210,
  'nf-fat': 72,
};

/* -------------------------------------------------------------------- gym */

export const muscleGroups: MuscleGroup[] = [
  { ...entity('mg-chest'), name: 'Chest', sortOrder: 0 },
  { ...entity('mg-back'), name: 'Back', sortOrder: 1 },
  { ...entity('mg-biceps'), name: 'Biceps', sortOrder: 2 },
  { ...entity('mg-triceps'), name: 'Triceps', sortOrder: 3 },
  { ...entity('mg-shoulders'), name: 'Shoulders', sortOrder: 4 },
  { ...entity('mg-forearms'), name: 'Forearms', sortOrder: 5 },
  { ...entity('mg-legs'), name: 'Legs', sortOrder: 6 },
];

export const exerciseCountByGroup: Record<string, number> = {
  'mg-chest': 6,
  'mg-back': 5,
  'mg-biceps': 4,
  'mg-triceps': 4,
  'mg-shoulders': 5,
  'mg-forearms': 3,
  'mg-legs': 7,
};

export const exercises: Exercise[] = [
  { ...entity('ex-bench'), name: 'Bench Press', muscleGroupId: 'mg-chest', description: 'Flat barbell press. Shoulder blades retracted, controlled descent.', equipment: 'Barbell · flat bench', measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-incline'), name: 'Incline DB Press', muscleGroupId: 'mg-chest', description: null, equipment: 'Dumbbell · 30° incline', measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-fly'), name: 'Cable Fly', muscleGroupId: 'mg-chest', description: null, equipment: 'Cable · mid pulley', measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-dips'), name: 'Weighted Dips', muscleGroupId: 'mg-chest', description: 'Lean forward, elbows ~45°, full depth. Add plates on the belt.', equipment: 'Bodyweight + belt', measurementKind: 'bodyweight_plus', archivedAt: null },
  { ...entity('ex-ohp'), name: 'Overhead Press', muscleGroupId: 'mg-shoulders', description: null, equipment: 'Barbell', measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-lateral'), name: 'Lateral Raise', muscleGroupId: 'mg-shoulders', description: null, equipment: 'Dumbbell', measurementKind: 'weight_reps', archivedAt: null },
];

export const workoutTemplates: WorkoutTemplate[] = [
  { ...entity('wt-push'), name: 'Push Day', sortOrder: 0, archivedAt: null, exerciseIds: ['ex-bench', 'ex-incline', 'ex-fly', 'ex-dips', 'ex-ohp', 'ex-lateral'] },
  { ...entity('wt-pull'), name: 'Pull Day', sortOrder: 1, archivedAt: null, exerciseIds: [] },
];

/** Today's workout as the prototype shows it: three done, three still to log. */
export interface TodayExerciseRow {
  exerciseId: string;
  name: string;
  /** Formatted summary of sets already logged today, or null if none yet. */
  done: string | null;
  /** Formatted summary of the previous session, shown when nothing is logged. */
  last: string | null;
}

export const todayWorkout = {
  templateName: 'Push Day',
  rows: [
    { exerciseId: 'ex-bench', name: 'Bench Press', done: '4 sets · 8/8/6/6 · 75 kg', last: null },
    { exerciseId: 'ex-incline', name: 'Incline DB Press', done: '3 sets · 10/9/8 · 26 kg', last: null },
    { exerciseId: 'ex-fly', name: 'Cable Fly', done: '3 sets · 12/12/10 · 15 kg', last: null },
    { exerciseId: 'ex-dips', name: 'Weighted Dips', done: null, last: null },
    { exerciseId: 'ex-ohp', name: 'Overhead Press', done: null, last: '3×8 · 40 kg' },
    { exerciseId: 'ex-lateral', name: 'Lateral Raise', done: null, last: '3×12 · 10 kg' },
  ] as TodayExerciseRow[],
};

export const exerciseHistory: ExerciseHistoryEntry[] = [
  { date: '2026-08-19', topSetKg: 77.5, note: 'Paused reps, felt solid', sets: [
    { ...entity('s1'), workoutExerciseId: 'we1', setNumber: 1, reps: 8, weightKg: 75 },
    { ...entity('s2'), workoutExerciseId: 'we1', setNumber: 2, reps: 8, weightKg: 75 },
    { ...entity('s3'), workoutExerciseId: 'we1', setNumber: 3, reps: 6, weightKg: 77.5 },
    { ...entity('s4'), workoutExerciseId: 'we1', setNumber: 4, reps: 6, weightKg: 77.5 },
  ] },
  { date: '2026-08-15', topSetKg: 75, note: null, sets: [
    { ...entity('s5'), workoutExerciseId: 'we2', setNumber: 1, reps: 8, weightKg: 72.5 },
    { ...entity('s6'), workoutExerciseId: 'we2', setNumber: 2, reps: 8, weightKg: 75 },
    { ...entity('s7'), workoutExerciseId: 'we2', setNumber: 3, reps: 7, weightKg: 75 },
    { ...entity('s8'), workoutExerciseId: 'we2', setNumber: 4, reps: 6, weightKg: 75 },
  ] },
  { date: '2026-08-12', topSetKg: 72.5, note: null, sets: [
    { ...entity('s9'), workoutExerciseId: 'we3', setNumber: 1, reps: 10, weightKg: 70 },
    { ...entity('s10'), workoutExerciseId: 'we3', setNumber: 2, reps: 8, weightKg: 72.5 },
    { ...entity('s11'), workoutExerciseId: 'we3', setNumber: 3, reps: 8, weightKg: 72.5 },
  ] },
];

/* ----------------------------------------------------------------- cardio */

export const cardioTypes: CardioType[] = [
  { ...entity('ct-walking'), name: 'Walking', description: 'Easy pace, usually evenings.', isDefault: true, weeklyDistanceGoalM: null, weeklySessionGoal: 4, sortOrder: 0, archivedAt: null },
  { ...entity('ct-running'), name: 'Running', description: null, isDefault: true, weeklyDistanceGoalM: 15000, weeklySessionGoal: null, sortOrder: 1, archivedAt: null },
];

export const cardioMonthlyTotals: Record<string, { sessions: number; distanceM: number }> = {
  'ct-walking': { sessions: 9, distanceM: 31400 },
  'ct-running': { sessions: 6, distanceM: 28900 },
};

export const cardioSessions: CardioSession[] = [
  { ...entity('cs-1'), cardioTypeId: 'ct-running', sessionDate: '2026-08-17', status: 'completed', startedAt: '2026-08-17T06:12:00.000Z', endedAt: '2026-08-17T06:44:00.000Z', title: 'Morning run', durationSeconds: 1920, distanceM: 5100, calories: 348, notes: null, targetDistanceM: null, targetDurationSeconds: null, targetCalories: null, targetPaceSPerKm: null },
  { ...entity('cs-2'), cardioTypeId: 'ct-running', sessionDate: '2026-08-14', status: 'completed', startedAt: '2026-08-14T18:02:00.000Z', endedAt: '2026-08-14T18:30:00.000Z', title: 'Evening run', durationSeconds: 1680, distanceM: 4400, calories: 297, notes: null, targetDistanceM: null, targetDurationSeconds: null, targetCalories: null, targetPaceSPerKm: null },
  { ...entity('cs-3'), cardioTypeId: 'ct-running', sessionDate: '2026-08-11', status: 'completed', startedAt: '2026-08-11T07:00:00.000Z', endedAt: '2026-08-11T07:35:00.000Z', title: 'Intervals', durationSeconds: 2100, distanceM: 5600, calories: 371, notes: null, targetDistanceM: null, targetDurationSeconds: null, targetCalories: null, targetPaceSPerKm: null },
];

/** Preset activity types offered when creating a new one. */
export const cardioPresets = [
  'Ride Bike',
  'Sand Beach Running',
  'Walking',
  'Hiking',
  'Swimming',
  'Jump Rope',
];

/* ------------------------------------------------------------------- home */

/** Hours per category per day for the current week, in category sort order. */
export const weekHoursByCategory: Record<string, number[]> = {
  'hc-sleep': [7.5, 8, 6.5, 7, 8.5, 9, 7.5],
  'hc-dev': [5, 4, 6, 5.5, 3, 2, 5],
  'hc-french': [1.5, 2, 1, 1.5, 2, 1, 1.5],
  'hc-design': [2, 1.5, 2.5, 2, 1, 3, 2],
};

/** Gym volume in tonnes per day; `planned` marks a session from a template. */
export const weekGymVolume = [
  { day: 1, tonnes: 2.4, planned: true },
  { day: 2, tonnes: 0, planned: false },
  { day: 3, tonnes: 3.1, planned: true },
  { day: 4, tonnes: 1.2, planned: false },
  { day: 5, tonnes: 3.4, planned: true },
  { day: 6, tonnes: 0, planned: false },
  { day: 7, tonnes: 2.3, planned: true },
];

/** Kilometres per day for the current week. */
export const weekCardioKm = [4.2, 0, 5.1, 3.3, 0, 4.4, 4.2];

export const weekLabel = 'Aug 12 – 18';

/* --------------------------------------------------------------- settings */

export const settings: Settings = {
  theme: 'dark',
  language: 'English',
  startOfWeek: 1,
  defaultGraphView: 'week',
  restTimerSeconds: 90,
  seededAt: NOW,
};

/** Consecutive days with at least one entry in any domain. */
export const streak = 12;
