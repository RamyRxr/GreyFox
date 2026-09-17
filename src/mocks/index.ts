/**
 * What is left of the fake data for the UI pass.
 *
 * Shrinking by design: each domain's entries are deleted as it moves to
 * SQLite, because sample data sitting beside real data is worse than none —
 * nothing on screen says which is which. Hours and nutrition are gone. Gym,
 * cardio and todos are still here, and this file disappears with the last of
 * them.
 *
 * Values mirror the prototype so screens look like the design, but the
 * *shapes* are the real ones from `src/types`.
 */
import type {
  CardioSession,
  CardioType,
  Exercise,
  MeasurementOption,
  MuscleGroup,
  Settings,
  TodoItem,
  WorkoutSession,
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

/* ------------------------------------------------------------------ hours */

/* ------------------------------------------------------------------ todos */

/*
  Seeded for both lists, because they hold different tasks.

  The simple list and the matrix are separate now, so seeding only quadranted
  tasks would open the app on an empty simple list — which is the default mode.
*/
export const todayTodos: TodoItem[] = [
  { id: 'todo-1', text: 'Push Day at the gym', done: false, quadrant: null },
  { id: 'todo-2', text: 'Two hours of French', done: false, quadrant: null },
  { id: 'todo-3', text: 'Meal prep for tomorrow', done: true, quadrant: null },
  { id: 'todo-4', text: 'Book the physio', done: false, quadrant: 'urgent-important' },
  { id: 'todo-5', text: 'Reply to the gym about membership', done: false, quadrant: 'urgent-only' },
  { id: 'todo-6', text: 'Plan next month of training', done: false, quadrant: 'important-only' },
  { id: 'todo-7', text: 'Tidy the food library', done: false, quadrant: 'neither' },
];

/* -------------------------------------------------------------- nutrition */

/* -------------------------------------------------------------------- gym */

/**
 * The measurement options offered when creating an exercise.
 *
 * Seeded, not hardcoded — a user can add their own. Their ids are the three
 * `MeasurementKind` strings so exercises written before the list existed
 * still resolve, and `builtIn` keeps them from being deleted out from under
 * the exercises that reference them.
 */
export const measurementOptions: MeasurementOption[] = [
  {
    ...entity('weight_reps'),
    name: 'kg',
    hint: 'Barbell, dumbbell, machine',
    basis: 'weight_reps',
    builtIn: true,
  },
  {
    ...entity('bodyweight'),
    name: 'Bodyweight',
    hint: 'Push-ups, pull-ups',
    basis: 'bodyweight',
    builtIn: true,
  },
  {
    ...entity('bodyweight_plus'),
    name: 'Bodyweight + kg',
    hint: 'Weighted dips or pull-ups',
    basis: 'bodyweight_plus',
    builtIn: true,
  },
];

export const muscleGroups: MuscleGroup[] = [
  { ...entity('mg-chest'), name: 'Chest', sortOrder: 0 },
  { ...entity('mg-back'), name: 'Back', sortOrder: 1 },
  { ...entity('mg-biceps'), name: 'Biceps', sortOrder: 2 },
  { ...entity('mg-triceps'), name: 'Triceps', sortOrder: 3 },
  { ...entity('mg-shoulders'), name: 'Shoulders', sortOrder: 4 },
  { ...entity('mg-forearms'), name: 'Forearms', sortOrder: 5 },
  { ...entity('mg-legs'), name: 'Legs', sortOrder: 6 },
];

export const exercises: Exercise[] = [
  { ...entity('ex-bench'), name: 'Bench Press', muscleGroupId: 'mg-chest', description: 'Flat barbell press. Shoulder blades retracted, controlled descent.', equipment: 'Barbell · flat bench', links: ['youtube.com/watch?v=rT7DgCr-3pg', 'instagram.com/reel/bench-setup'], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-incline'), name: 'Incline DB Press', muscleGroupId: 'mg-chest', description: null, equipment: 'Dumbbell · 30° incline', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-fly'), name: 'Cable Fly', muscleGroupId: 'mg-chest', description: null, equipment: 'Cable · mid pulley', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-dips'), name: 'Weighted Dips', muscleGroupId: 'mg-chest', description: 'Lean forward, elbows ~45°, full depth. Add plates on the belt.', equipment: 'Bodyweight + belt', links: [], measurementKind: 'bodyweight_plus', archivedAt: null },
  { ...entity('ex-ohp'), name: 'Overhead Press', muscleGroupId: 'mg-shoulders', description: null, equipment: 'Barbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-lateral'), name: 'Lateral Raise', muscleGroupId: 'mg-shoulders', description: null, equipment: 'Dumbbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-pullup'), name: 'Pull-ups', muscleGroupId: 'mg-back', description: 'Full hang at the bottom, chin over the bar.', equipment: 'Bodyweight', links: [], measurementKind: 'bodyweight', archivedAt: null },
  { ...entity('ex-row'), name: 'Barbell Row', muscleGroupId: 'mg-back', description: null, equipment: 'Barbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-latpull'), name: 'Lat Pulldown', muscleGroupId: 'mg-back', description: null, equipment: 'Cable', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-curl'), name: 'Barbell Curl', muscleGroupId: 'mg-biceps', description: null, equipment: 'Barbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-hammer'), name: 'Hammer Curl', muscleGroupId: 'mg-biceps', description: null, equipment: 'Dumbbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-pushdown'), name: 'Triceps Pushdown', muscleGroupId: 'mg-triceps', description: null, equipment: 'Cable', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-skull'), name: 'Skull Crushers', muscleGroupId: 'mg-triceps', description: null, equipment: 'EZ bar', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-squat'), name: 'Back Squat', muscleGroupId: 'mg-legs', description: 'Brace hard, knees tracking over the toes.', equipment: 'Barbell · rack', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-deadlift'), name: 'Deadlift', muscleGroupId: 'mg-legs', description: null, equipment: 'Barbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-legpress'), name: 'Leg Press', muscleGroupId: 'mg-legs', description: null, equipment: 'Machine', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-wrist'), name: 'Wrist Curl', muscleGroupId: 'mg-forearms', description: null, equipment: 'Dumbbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-machine-press'), name: 'Machine Chest Press', muscleGroupId: 'mg-chest', description: null, equipment: 'Machine', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-pushup'), name: 'Push-ups', muscleGroupId: 'mg-chest', description: 'Body in one line from heel to head. Elbows tucked to about 45°.', equipment: 'Bodyweight', links: [], measurementKind: 'bodyweight', archivedAt: null },
  { ...entity('ex-cable-row'), name: 'Seated Cable Row', muscleGroupId: 'mg-back', description: null, equipment: 'Cable', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-tbar'), name: 'T-Bar Row', muscleGroupId: 'mg-back', description: null, equipment: 'Barbell · landmine', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-facepull'), name: 'Face Pull', muscleGroupId: 'mg-shoulders', description: 'High elbows, pull to the forehead, pause at the end.', equipment: 'Cable · rope', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-reardelt'), name: 'Rear Delt Fly', muscleGroupId: 'mg-shoulders', description: null, equipment: 'Dumbbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-arnold'), name: 'Arnold Press', muscleGroupId: 'mg-shoulders', description: null, equipment: 'Dumbbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-preacher'), name: 'Preacher Curl', muscleGroupId: 'mg-biceps', description: null, equipment: 'EZ bar · bench', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-cable-curl'), name: 'Cable Curl', muscleGroupId: 'mg-biceps', description: null, equipment: 'Cable', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-overhead-ext'), name: 'Overhead Extension', muscleGroupId: 'mg-triceps', description: null, equipment: 'Dumbbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-close-grip'), name: 'Close-Grip Bench', muscleGroupId: 'mg-triceps', description: null, equipment: 'Barbell · flat bench', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-rdl'), name: 'Romanian Deadlift', muscleGroupId: 'mg-legs', description: 'Hinge at the hip, bar close, stop where the hamstrings stop.', equipment: 'Barbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-legcurl'), name: 'Leg Curl', muscleGroupId: 'mg-legs', description: null, equipment: 'Machine', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-legext'), name: 'Leg Extension', muscleGroupId: 'mg-legs', description: null, equipment: 'Machine', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-calf'), name: 'Standing Calf Raise', muscleGroupId: 'mg-legs', description: null, equipment: 'Machine', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-split-squat'), name: 'Bulgarian Split Squat', muscleGroupId: 'mg-legs', description: null, equipment: 'Dumbbell · bench', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-farmers'), name: "Farmer's Carry", muscleGroupId: 'mg-forearms', description: 'Walk tall, shoulders down, grip until it goes.', equipment: 'Dumbbell', links: [], measurementKind: 'weight_reps', archivedAt: null },
  { ...entity('ex-reverse-curl'), name: 'Reverse Curl', muscleGroupId: 'mg-forearms', description: null, equipment: 'EZ bar', links: [], measurementKind: 'weight_reps', archivedAt: null },
];

export const workoutTemplates: WorkoutTemplate[] = [
  { ...entity('wt-push'), name: 'Push Day', description: 'Heavy chest, then shoulders and triceps', restSeconds: null, plannedMinutes: 70, sortOrder: 0, archivedAt: null, exerciseIds: ['ex-bench', 'ex-incline', 'ex-fly', 'ex-dips', 'ex-ohp', 'ex-lateral'] },
  { ...entity('wt-pull'), name: 'Pull Day', description: 'Back thickness first, arms after', restSeconds: 180, plannedMinutes: 65, sortOrder: 1, archivedAt: null, exerciseIds: ['ex-pullup', 'ex-row', 'ex-latpull', 'ex-curl', 'ex-hammer'] },
  { ...entity('wt-legs'), name: 'Leg Day', description: 'Squat heavy, then volume', restSeconds: 210, plannedMinutes: 75, sortOrder: 2, archivedAt: null, exerciseIds: ['ex-squat', 'ex-legpress', 'ex-deadlift'] },
  { ...entity('wt-upper'), name: 'Upper Body', description: 'One session covering push and pull', restSeconds: null, plannedMinutes: 60, sortOrder: 3, archivedAt: null, exerciseIds: ['ex-bench', 'ex-row', 'ex-ohp', 'ex-latpull', 'ex-curl', 'ex-pushdown'] },
  { ...entity('wt-arms'), name: 'Arms & Forearms', description: 'Short accessory day', restSeconds: 90, plannedMinutes: 35, sortOrder: 4, archivedAt: null, exerciseIds: ['ex-curl', 'ex-hammer', 'ex-pushdown', 'ex-skull', 'ex-wrist'] },
  { ...entity('wt-quick'), name: 'Quick Session', description: 'Twenty minutes when time is short', restSeconds: 60, plannedMinutes: 20, sortOrder: 5, archivedAt: null, exerciseIds: ['ex-pullup', 'ex-dips'] },
  { ...entity('wt-full'), name: 'Full Body', description: 'One squat, one press, one pull, then accessories', restSeconds: 150, plannedMinutes: 80, sortOrder: 6, archivedAt: null, exerciseIds: ['ex-squat', 'ex-bench', 'ex-row', 'ex-facepull', 'ex-calf', 'ex-farmers'] },
  { ...entity('wt-shoulders'), name: 'Shoulders & Arms', description: 'Delts first while they are fresh', restSeconds: 90, plannedMinutes: 55, sortOrder: 7, archivedAt: null, exerciseIds: ['ex-ohp', 'ex-arnold', 'ex-lateral', 'ex-reardelt', 'ex-preacher', 'ex-overhead-ext'] },
  { ...entity('wt-posterior'), name: 'Posterior Chain', description: 'Hinge day — hamstrings, glutes and upper back', restSeconds: 180, plannedMinutes: 70, sortOrder: 8, archivedAt: null, exerciseIds: ['ex-rdl', 'ex-deadlift', 'ex-legcurl', 'ex-tbar', 'ex-facepull'] },
  { ...entity('wt-machines'), name: 'Machines Only', description: 'For a crowded gym or a light week', restSeconds: 75, plannedMinutes: 45, sortOrder: 9, archivedAt: null, exerciseIds: ['ex-machine-press', 'ex-latpull', 'ex-cable-row', 'ex-legpress', 'ex-legext', 'ex-legcurl', 'ex-pushdown'] },
];

/**
 * Sessions already finished.
 *
 * Sample history until persistence lands, so the workout log has something to
 * show on a fresh install rather than an empty screen that looks broken.
 */
export const workoutHistory: WorkoutSession[] = [
  {
    date: '2026-08-22', templateName: 'Push Day', minutes: 58,
    entries: [
      { exerciseId: 'ex-bench', name: 'Bench Press', note: 'Paused reps',
        sets: [{ reps: 8, weightKg: 75 }, { reps: 8, weightKg: 75 }, { reps: 6, weightKg: 77.5 }] },
      { exerciseId: 'ex-incline', name: 'Incline DB Press', note: '',
        sets: [{ reps: 10, weightKg: 26 }, { reps: 9, weightKg: 26 }] },
      { exerciseId: 'ex-ohp', name: 'Overhead Press', note: '',
        sets: [{ reps: 8, weightKg: 40 }, { reps: 8, weightKg: 40 }] },
    ],
  },
  {
    date: '2026-08-20', templateName: 'Pull Day', minutes: 51,
    entries: [
      { exerciseId: 'ex-fly', name: 'Cable Fly', note: '',
        sets: [{ reps: 12, weightKg: 15 }, { reps: 12, weightKg: 15 }, { reps: 10, weightKg: 17.5 }] },
      { exerciseId: 'ex-lateral', name: 'Lateral Raise', note: 'Slow negatives',
        sets: [{ reps: 12, weightKg: 10 }, { reps: 12, weightKg: 10 }] },
    ],
  },
  {
    date: '2026-08-18', templateName: 'Push Day', minutes: 64,
    entries: [
      { exerciseId: 'ex-bench', name: 'Bench Press', note: '',
        sets: [{ reps: 8, weightKg: 72.5 }, { reps: 8, weightKg: 75 }, { reps: 7, weightKg: 75 }] },
      { exerciseId: 'ex-dips', name: 'Weighted Dips', note: '',
        sets: [{ reps: 8, weightKg: 10 }, { reps: 8, weightKg: 10 }, { reps: 6, weightKg: 12.5 }] },
    ],
  },
];

/* ----------------------------------------------------------------- cardio */

export const cardioTypes: CardioType[] = [
  { ...entity('ct-walking'), name: 'Walking', description: 'Easy pace, usually evenings.', isDefault: true, weeklyDistanceGoalM: null, weeklySessionGoal: 4, sortOrder: 0, archivedAt: null },
  { ...entity('ct-running'), name: 'Running', description: null, isDefault: true, weeklyDistanceGoalM: 15000, weeklySessionGoal: null, sortOrder: 1, archivedAt: null },
];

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

/* --------------------------------------------------------------- settings */

export const settings: Settings = {
  theme: 'dark',
  language: 'English',
  startOfWeek: 1,
  defaultGraphView: 'week',
  todoMode: 'simple',
  showHourTargets: true,
  restTimerSeconds: 90,
  seededAt: NOW,
};
