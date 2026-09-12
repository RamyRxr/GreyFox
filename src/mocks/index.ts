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
  MeasurementOption,
  MuscleGroup,
  NutritionField,
  Food,
  Meal,
  SavedMeal,
  Settings,
  TodoItem,
  WorkoutEntry,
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

export const TODAY: string = '2026-08-19';

/* ------------------------------------------------------------------ hours */

export const hourCategories: HourCategory[] = [
  { ...entity('hc-sleep'), name: 'Sleep', color: '#9184d9', targetHoursPerDay: 8, showOnGraph: true, showTargetOnGraph: true, sortOrder: 0, archivedAt: null },
  { ...entity('hc-dev'), name: 'Dev', color: '#7ab8b0', targetHoursPerDay: 5, showOnGraph: true, showTargetOnGraph: true, sortOrder: 1, archivedAt: null },
  { ...entity('hc-french'), name: 'French', color: '#7a9fd9', targetHoursPerDay: 2, showOnGraph: true, showTargetOnGraph: true, sortOrder: 2, archivedAt: null },
  { ...entity('hc-design'), name: 'Design', color: '#d98fa8', targetHoursPerDay: 2, showOnGraph: true, showTargetOnGraph: false, sortOrder: 3, archivedAt: null },
  { ...entity('hc-drawing'), name: 'Drawing', color: '#d9b784', targetHoursPerDay: 1, showOnGraph: true, showTargetOnGraph: false, sortOrder: 4, archivedAt: null },
  { ...entity('hc-reading'), name: 'Reading', color: '#86c08e', targetHoursPerDay: 1, showOnGraph: true, showTargetOnGraph: false, sortOrder: 5, archivedAt: null },
  { ...entity('hc-training'), name: 'Training', color: '#d99a7a', targetHoursPerDay: 1.5, showOnGraph: true, showTargetOnGraph: false, sortOrder: 6, archivedAt: null },
  { ...entity('hc-admin'), name: 'Admin', color: '#b58fd9', targetHoursPerDay: 0.5, showOnGraph: false, showTargetOnGraph: false, sortOrder: 7, archivedAt: null },
];

/** Today's logged hours, keyed by category id. Missing key = not logged yet. */
export const todayHours: Record<string, number> = {
  'hc-sleep': 7.5,
  'hc-dev': 5,
  'hc-french': 1.5,
  'hc-design': 2,
  'hc-drawing': 0.5,
  'hc-reading': 1,
  'hc-training': 1.5,
};

/**
 * A starter food library, per 100 g.
 *
 * Seeded so the picker has something in it on a fresh install — an empty
 * library makes the feature look broken rather than new.
 *
 * Note that not every food carries every field. Rice has no meaningful fat
 * figure worth typing and whey has no carbs listed on its tub, so those keys
 * are simply absent — which is different from a zero, and the food form lets
 * you choose per food which values it carries.
 */
export const foods: Food[] = [
  { id: 'food-eggs', name: 'Eggs', imageUri: null,
    per100g: { 'nf-kcal': 155, 'nf-protein': 13, 'nf-carbs': 1.1, 'nf-fat': 11, 'nf-sodium': 124 } },
  { id: 'food-yoghurt', name: 'Greek yoghurt', imageUri: null,
    per100g: { 'nf-kcal': 59, 'nf-protein': 10, 'nf-carbs': 3.6, 'nf-fat': 0.4, 'nf-sugar': 3.6, 'nf-sodium': 36 } },
  { id: 'food-oats', name: 'Oats', imageUri: null,
    per100g: { 'nf-kcal': 389, 'nf-protein': 17, 'nf-carbs': 66, 'nf-fat': 7, 'nf-fibre': 10.6 } },
  { id: 'food-chicken', name: 'Chicken breast', imageUri: null,
    per100g: { 'nf-kcal': 165, 'nf-protein': 31, 'nf-carbs': 0, 'nf-fat': 3.6 } },
  { id: 'food-rice', name: 'White rice, cooked', imageUri: null,
    per100g: { 'nf-kcal': 130, 'nf-protein': 2.7, 'nf-carbs': 28 } },
  { id: 'food-broccoli', name: 'Broccoli', imageUri: null,
    per100g: { 'nf-kcal': 35, 'nf-protein': 2.4, 'nf-carbs': 7, 'nf-fibre': 3.3, 'nf-sodium': 33 } },
  { id: 'food-banana', name: 'Banana', imageUri: null,
    per100g: { 'nf-kcal': 89, 'nf-protein': 1.1, 'nf-carbs': 23, 'nf-fat': 0.3, 'nf-fibre': 2.6, 'nf-sugar': 12 } },
  { id: 'food-whey', name: 'Whey protein', imageUri: null,
    per100g: { 'nf-kcal': 400, 'nf-protein': 80, 'nf-sugar': 4 } },
  { id: 'food-salmon', name: 'Salmon fillet', imageUri: null,
    per100g: { 'nf-kcal': 208, 'nf-protein': 20, 'nf-fat': 13, 'nf-sodium': 59 } },
  { id: 'food-beef', name: 'Beef mince, 5%', imageUri: null,
    per100g: { 'nf-kcal': 137, 'nf-protein': 21, 'nf-fat': 5, 'nf-sodium': 66 } },
  { id: 'food-tuna', name: 'Tuna, tinned', imageUri: null,
    per100g: { 'nf-kcal': 116, 'nf-protein': 26, 'nf-fat': 1, 'nf-sodium': 337 } },
  { id: 'food-pasta', name: 'Pasta, cooked', imageUri: null,
    per100g: { 'nf-kcal': 158, 'nf-protein': 5.8, 'nf-carbs': 31, 'nf-fibre': 1.8 } },
  { id: 'food-potato', name: 'Potato, boiled', imageUri: null,
    per100g: { 'nf-kcal': 87, 'nf-protein': 2, 'nf-carbs': 20, 'nf-fibre': 1.8 } },
  { id: 'food-bread', name: 'Wholemeal bread', imageUri: null,
    per100g: { 'nf-kcal': 247, 'nf-protein': 13, 'nf-carbs': 41, 'nf-fat': 3.4, 'nf-fibre': 7, 'nf-sodium': 455 } },
  { id: 'food-lentils', name: 'Lentils, cooked', imageUri: null,
    per100g: { 'nf-kcal': 116, 'nf-protein': 9, 'nf-carbs': 20, 'nf-fibre': 8 } },
  { id: 'food-almonds', name: 'Almonds', imageUri: null,
    per100g: { 'nf-kcal': 579, 'nf-protein': 21, 'nf-carbs': 22, 'nf-fat': 50, 'nf-fibre': 12.5 } },
  { id: 'food-avocado', name: 'Avocado', imageUri: null,
    per100g: { 'nf-kcal': 160, 'nf-protein': 2, 'nf-carbs': 9, 'nf-fat': 15, 'nf-fibre': 7 } },
  { id: 'food-olive-oil', name: 'Olive oil', imageUri: null,
    per100g: { 'nf-kcal': 884, 'nf-fat': 100 } },
  { id: 'food-milk', name: 'Semi-skimmed milk', imageUri: null,
    per100g: { 'nf-kcal': 47, 'nf-protein': 3.4, 'nf-carbs': 4.8, 'nf-fat': 1.7, 'nf-sugar': 4.8 } },
  { id: 'food-cottage', name: 'Cottage cheese', imageUri: null,
    per100g: { 'nf-kcal': 98, 'nf-protein': 11, 'nf-carbs': 3.4, 'nf-fat': 4.3, 'nf-sodium': 364 } },
  { id: 'food-apple', name: 'Apple', imageUri: null,
    per100g: { 'nf-kcal': 52, 'nf-carbs': 14, 'nf-fibre': 2.4, 'nf-sugar': 10 } },
  { id: 'food-spinach', name: 'Spinach', imageUri: null,
    per100g: { 'nf-kcal': 23, 'nf-protein': 2.9, 'nf-carbs': 3.6, 'nf-fibre': 2.2, 'nf-sodium': 79 } },
  { id: 'food-peanut-butter', name: 'Peanut butter', imageUri: null,
    per100g: { 'nf-kcal': 588, 'nf-protein': 25, 'nf-carbs': 20, 'nf-fat': 50, 'nf-fibre': 6, 'nf-sodium': 429 } },
];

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

export const nutritionFields: NutritionField[] = [
  { ...entity('nf-kcal'), name: 'Kcal', unit: 'kcal', color: '#d98fa8', showOnGraph: true, showTargetOnGraph: true, dailyTarget: 2400, sortOrder: 0, archivedAt: null },
  { ...entity('nf-protein'), name: 'Protein', unit: 'g', color: '#7ab8b0', showOnGraph: true, showTargetOnGraph: true, dailyTarget: 160, sortOrder: 1, archivedAt: null },
  { ...entity('nf-carbs'), name: 'Carbs', unit: 'g', color: '#d9b784', showOnGraph: true, showTargetOnGraph: true, dailyTarget: 240, sortOrder: 2, archivedAt: null },
  { ...entity('nf-fat'), name: 'Fat', unit: 'g', color: '#7a9fd9', showOnGraph: true, showTargetOnGraph: true, dailyTarget: 70, sortOrder: 3, archivedAt: null },
  { ...entity('nf-fibre'), name: 'Fibre', unit: 'g', color: '#86c08e', showOnGraph: true, showTargetOnGraph: false, dailyTarget: 35, sortOrder: 4, archivedAt: null },
  { ...entity('nf-sugar'), name: 'Sugar', unit: 'g', color: '#b58fd9', showOnGraph: true, showTargetOnGraph: false, dailyTarget: 50, sortOrder: 5, archivedAt: null },
  { ...entity('nf-water'), name: 'Water', unit: 'L', color: '#7ac4d9', showOnGraph: true, showTargetOnGraph: true, dailyTarget: 3, sortOrder: 6, archivedAt: null },
  { ...entity('nf-sodium'), name: 'Sodium', unit: 'mg', color: '#d99a7a', showOnGraph: true, showTargetOnGraph: true, dailyTarget: 2300, sortOrder: 7, archivedAt: null },
];

/**
 * Saved meals — recipes, not totals.
 *
 * A saved meal is foods and weights. Its numbers are computed from the food
 * library every time it is used, so correcting Oats corrects every breakfast
 * that contains oats. Storing the totals here instead would freeze whatever
 * was true the day the recipe was written.
 */
export const savedMeals: SavedMeal[] = [
  {
    id: 'sm-breakfast',
    name: 'Usual breakfast',
    items: [
      { foodId: 'food-eggs', grams: 150 },
      { foodId: 'food-yoghurt', grams: 200 },
      { foodId: 'food-oats', grams: 60 },
    ],
  },
  {
    id: 'sm-chicken-rice',
    name: 'Chicken, rice, broccoli',
    items: [
      { foodId: 'food-chicken', grams: 200 },
      { foodId: 'food-rice', grams: 250 },
      { foodId: 'food-broccoli', grams: 150 },
    ],
  },
  {
    id: 'sm-shake',
    name: 'Shake and a banana',
    items: [
      { foodId: 'food-whey', grams: 35 },
      { foodId: 'food-banana', grams: 120 },
    ],
  },
  {
    id: 'sm-oats',
    name: 'Overnight oats',
    items: [
      { foodId: 'food-oats', grams: 80 },
      { foodId: 'food-yoghurt', grams: 150 },
      { foodId: 'food-banana', grams: 100 },
    ],
  },
  {
    id: 'sm-omelette',
    name: 'Omelette and rice',
    items: [
      { foodId: 'food-eggs', grams: 180 },
      { foodId: 'food-rice', grams: 200 },
    ],
  },
  {
    id: 'sm-chicken-broccoli',
    name: 'Chicken and broccoli',
    items: [
      { foodId: 'food-chicken', grams: 250 },
      { foodId: 'food-broccoli', grams: 200 },
    ],
  },
  {
    id: 'sm-recovery',
    name: 'Post-workout',
    items: [
      { foodId: 'food-whey', grams: 40 },
      { foodId: 'food-oats', grams: 50 },
      { foodId: 'food-banana', grams: 130 },
    ],
  },
  {
    id: 'sm-salmon',
    name: 'Salmon and potato',
    items: [
      { foodId: 'food-salmon', grams: 180 },
      { foodId: 'food-potato', grams: 300 },
      { foodId: 'food-spinach', grams: 120 },
    ],
  },
  {
    id: 'sm-bolognese',
    name: 'Beef pasta',
    items: [
      { foodId: 'food-beef', grams: 200 },
      { foodId: 'food-pasta', grams: 300 },
      { foodId: 'food-olive-oil', grams: 10 },
    ],
  },
  {
    id: 'sm-tuna-toast',
    name: 'Tuna on toast',
    items: [
      { foodId: 'food-tuna', grams: 120 },
      { foodId: 'food-bread', grams: 80 },
      { foodId: 'food-avocado', grams: 60 },
    ],
  },
  {
    id: 'sm-lentil-bowl',
    name: 'Lentil bowl',
    items: [
      { foodId: 'food-lentils', grams: 250 },
      { foodId: 'food-spinach', grams: 100 },
      { foodId: 'food-olive-oil', grams: 12 },
    ],
  },
  {
    id: 'sm-snack',
    name: 'Evening snack',
    items: [
      { foodId: 'food-cottage', grams: 200 },
      { foodId: 'food-almonds', grams: 25 },
      { foodId: 'food-apple', grams: 150 },
    ],
  },
  {
    id: 'sm-pb-toast',
    name: 'Peanut butter toast',
    items: [
      { foodId: 'food-bread', grams: 70 },
      { foodId: 'food-peanut-butter', grams: 30 },
      { foodId: 'food-milk', grams: 250 },
    ],
  },
];

/**
 * Today's meals.
 *
 * Totals are summed from these rather than stored separately, so the number on
 * the Today screen can never disagree with the meals behind it. Each one keeps
 * the items it was built from, so reopening it shows the plate again — a copy
 * of the recipe, not a reference to it, so editing the recipe later cannot
 * rewrite a day already logged.
 */
export const todayMeals: Meal[] = [
  {
    id: 'meal-1',
    name: 'Usual breakfast',
    description: 'Eggs, Greek yoghurt and oats',
    values: { 'nf-kcal': 583.9, 'nf-protein': 49.7, 'nf-carbs': 48.4, 'nf-fat': 21.5, 'nf-fibre': 6.4, 'nf-sugar': 7.2, 'nf-sodium': 258 },
    items: [
      { foodId: 'food-eggs', grams: 150 },
      { foodId: 'food-yoghurt', grams: 200 },
      { foodId: 'food-oats', grams: 60 },
    ],
  },
  {
    id: 'meal-2',
    name: 'Chicken, rice, broccoli',
    description: 'The usual lunch',
    values: { 'nf-kcal': 707.5, 'nf-protein': 72.4, 'nf-carbs': 80.5, 'nf-fat': 7.2, 'nf-fibre': 5, 'nf-sodium': 50 },
    items: [
      { foodId: 'food-chicken', grams: 200 },
      { foodId: 'food-rice', grams: 250 },
      { foodId: 'food-broccoli', grams: 150 },
    ],
  },
  {
    id: 'meal-3',
    name: 'Shake and a banana',
    description: 'Straight after training',
    values: { 'nf-kcal': 246.8, 'nf-protein': 29.3, 'nf-carbs': 27.6, 'nf-fat': 0.4, 'nf-fibre': 3.1, 'nf-sugar': 15.8 },
    items: [
      { foodId: 'food-whey', grams: 35 },
      { foodId: 'food-banana', grams: 120 },
    ],
  },
  {
    id: 'meal-4',
    name: 'Salmon and potato',
    description: 'Dinner, with spinach',
    values: { 'nf-kcal': 663.0, 'nf-protein': 42.5, 'nf-carbs': 64.3, 'nf-fat': 23.4, 'nf-fibre': 8.0, 'nf-sodium': 201 },
    items: [
      { foodId: 'food-salmon', grams: 180 },
      { foodId: 'food-potato', grams: 300 },
      { foodId: 'food-spinach', grams: 120 },
    ],
  },
  {
    id: 'meal-5',
    name: 'Evening snack',
    description: 'Cottage cheese, almonds and an apple',
    values: { 'nf-kcal': 419.8, 'nf-protein': 27.3, 'nf-carbs': 33.4, 'nf-fat': 21.1, 'nf-fibre': 6.7, 'nf-sugar': 15, 'nf-sodium': 728 },
    items: [
      { foodId: 'food-cottage', grams: 200 },
      { foodId: 'food-almonds', grams: 25 },
      { foodId: 'food-apple', grams: 150 },
    ],
  },
];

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
 * Today's workout: three exercises logged, three still to do.
 *
 * Sets are draft strings because that is what the editor works with — the same
 * shape the user's own typing produces.
 */
export const todayWorkoutEntries: WorkoutEntry[] = [
  { exerciseId: 'ex-bench', done: false, note: 'Paused reps, felt solid', sets: [
    { reps: '8', weightKg: '75' }, { reps: '8', weightKg: '75' },
    { reps: '6', weightKg: '77.5' }, { reps: '6', weightKg: '77.5' },
  ] },
  { exerciseId: 'ex-incline', done: false, note: '', sets: [
    { reps: '10', weightKg: '26' }, { reps: '9', weightKg: '26' },
    { reps: '8', weightKg: '26' },
  ] },
  { exerciseId: 'ex-fly', done: false, note: '', sets: [
    { reps: '12', weightKg: '15' }, { reps: '12', weightKg: '15' },
    { reps: '10', weightKg: '15' },
  ] },
  { exerciseId: 'ex-dips', done: false, note: '', sets: [] },
  { exerciseId: 'ex-ohp', done: false, note: '', sets: [] },
  { exerciseId: 'ex-lateral', done: false, note: '', sets: [] },
];

/** What each exercise looked like last session, for the "Last: …" line. */
export const lastSessionSummary: Record<string, string> = {
  'ex-dips': '3×8 · +10 kg',
  'ex-ohp': '3×8 · 40 kg',
  'ex-lateral': '3×12 · 10 kg',
};

/**
 * The heaviest set ever logged for each exercise.
 *
 * This is what the library should show next to an exercise — "what can I do on
 * this" is the question you arrive with, and the equipment type never answers
 * it.
 */
export const bestWeight: Record<string, number> = {
  'ex-pullup': 0, 'ex-row': 70, 'ex-latpull': 55, 'ex-curl': 32.5,
  'ex-hammer': 16, 'ex-pushdown': 34, 'ex-skull': 30, 'ex-squat': 110,
  'ex-deadlift': 140, 'ex-legpress': 180, 'ex-wrist': 20,
  'ex-bench': 77.5,
  'ex-incline': 28,
  'ex-fly': 17.5,
  'ex-dips': 12.5,
  'ex-ohp': 42.5,
  'ex-lateral': 12,
  'ex-machine-press': 65,
  'ex-pushup': 0,
  'ex-cable-row': 68,
  'ex-tbar': 60,
  'ex-facepull': 27,
  'ex-reardelt': 12,
  'ex-arnold': 22,
  'ex-preacher': 30,
  'ex-cable-curl': 25,
  'ex-overhead-ext': 27.5,
  'ex-close-grip': 65,
  'ex-rdl': 100,
  'ex-legcurl': 50,
  'ex-legext': 60,
  'ex-calf': 90,
  'ex-split-squat': 24,
  'ex-farmers': 40,
  'ex-reverse-curl': 22.5,
};

/**
 * When each exercise was last performed, at what weight, and for how much.
 *
 * The single most useful thing to know before tapping into an exercise, and
 * the exercise list previously showed only the equipment type. `reps` is the
 * rep count of the working sets and `sets` how many there were, so a card can
 * read "77.5 kg · 12 × 3" — the weight alone does not say whether it was a
 * heavy single or a full session.
 */
export const lastPerformed: Record<
  string,
  { date: string; topKg: number; reps: number; sets: number }
> = {
  'ex-bench': { date: '2026-08-19', topKg: 77.5, reps: 8, sets: 4 },
  'ex-incline': { date: '2026-08-19', topKg: 26, reps: 10, sets: 3 },
  'ex-fly': { date: '2026-08-19', topKg: 15, reps: 12, sets: 3 },
  'ex-dips': { date: '2026-08-15', topKg: 10, reps: 8, sets: 3 },
  'ex-ohp': { date: '2026-08-15', topKg: 40, reps: 8, sets: 3 },
  'ex-lateral': { date: '2026-08-12', topKg: 10, reps: 12, sets: 4 },
  'ex-squat': { date: '2026-08-17', topKg: 110, reps: 5, sets: 5 },
  'ex-row': { date: '2026-08-20', topKg: 70, reps: 10, sets: 4 },
  'ex-pullup': { date: '2026-08-20', topKg: 0, reps: 9, sets: 4 },
  'ex-curl': { date: '2026-08-20', topKg: 32.5, reps: 10, sets: 3 },
  'ex-machine-press': { date: '2026-08-14', topKg: 65, reps: 10, sets: 3 },
  'ex-pushup': { date: '2026-08-11', topKg: 0, reps: 22, sets: 3 },
  'ex-cable-row': { date: '2026-08-20', topKg: 68, reps: 10, sets: 4 },
  'ex-tbar': { date: '2026-08-13', topKg: 60, reps: 8, sets: 4 },
  'ex-facepull': { date: '2026-08-18', topKg: 27, reps: 15, sets: 3 },
  'ex-reardelt': { date: '2026-08-18', topKg: 10, reps: 15, sets: 3 },
  'ex-arnold': { date: '2026-08-15', topKg: 20, reps: 10, sets: 3 },
  'ex-preacher': { date: '2026-08-20', topKg: 30, reps: 10, sets: 3 },
  'ex-cable-curl': { date: '2026-08-16', topKg: 25, reps: 12, sets: 3 },
  'ex-overhead-ext': { date: '2026-08-19', topKg: 27.5, reps: 12, sets: 3 },
  'ex-close-grip': { date: '2026-08-12', topKg: 65, reps: 8, sets: 3 },
  'ex-rdl': { date: '2026-08-17', topKg: 100, reps: 8, sets: 4 },
  'ex-legcurl': { date: '2026-08-17', topKg: 50, reps: 12, sets: 3 },
  'ex-legext': { date: '2026-08-17', topKg: 60, reps: 12, sets: 3 },
  'ex-calf': { date: '2026-08-17', topKg: 90, reps: 15, sets: 4 },
  'ex-split-squat': { date: '2026-08-10', topKg: 24, reps: 10, sets: 3 },
  'ex-farmers': { date: '2026-08-13', topKg: 40, reps: 1, sets: 3 },
  'ex-reverse-curl': { date: '2026-08-16', topKg: 22.5, reps: 12, sets: 3 },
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

/**
 * Gym volume per day, in kilograms — the unit sets are logged in.
 * `planned` marks a session that came from a saved template.
 */
export const weekGymVolume = [
  { day: 1, kg: 2400, planned: true },
  { day: 2, kg: 0, planned: false },
  { day: 3, kg: 3100, planned: true },
  { day: 4, kg: 1200, planned: false },
  { day: 5, kg: 3400, planned: true },
  { day: 6, kg: 0, planned: false },
  { day: 7, kg: 2300, planned: true },
];

/** Kilometres per day for the current week. */
export const weekCardioKm = [4.2, 0, 5.1, 3.3, 0, 4.4, 4.2];

export const weekLabel = 'Aug 12 – 18';

/**
 * Last week's totals, so this week has something to be compared against.
 *
 * Sample data until history is persisted — the delta chips need a previous
 * value to mean anything, and inventing one here is more honest than hiding
 * the comparison until the database lands.
 */
export const previousWeek = {
  hours: 106.5,
  gymKg: 10_800,
  cardioKm: 17.4,
};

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
