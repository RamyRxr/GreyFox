import { create } from 'zustand';

import {
  cardioSessions as seedSessions,
  cardioTypes as seedCardioTypes,
  exercises as seedExercises,
  hourCategories as seedHourCategories,
  measurementOptions as seedMeasurementOptions,
  muscleGroups as seedMuscleGroups,
  nutritionFields as seedNutritionFields,
  settings as seedSettings,
  todayHours,
  foods as seedFoods,
  savedMeals as seedSavedMeals,
  todayMeals as seedMeals,
  workoutHistory as seedWorkoutHistory,
  todayTodos as seedTodos,
  workoutTemplates as seedTemplates,
} from '@/mocks';
import { todayKey } from '@/lib';
import { categoryColors } from '@/theme';
import type {
  CardioSession, CardioType, DateKey, DraftSet, Exercise, HourCategory,
  DraftMedia, Food, Meal, MealItem, MeasurementKind, MeasurementOption, MuscleGroup,
  NutritionField,
  PinKind, SavedMeal, Settings, TodoItem, TodoQuadrant,
  WorkoutEntry, WorkoutSession,
  WorkoutTemplate,
} from '@/types';

export type { DraftSet, WorkoutEntry };

/**
 * The stand-in for the database.
 *
 * Everything here will move to SQLite. It lives in memory for the UI pass so
 * screens can be genuinely interactive — typing a value, adding a category,
 * removing a field — without waiting for persistence. It resets on restart,
 * which is expected and is the one behaviour that changes when Drizzle lands.
 *
 * Screens must not import this. They call hooks in `src/features/*`, which is
 * the seam that lets this file be swapped for real queries without touching a
 * single screen.
 */
interface AppData {
  hourCategories: HourCategory[];
  /** date -> categoryId -> hours. Absent key means nothing logged. */
  hourEntries: Record<DateKey, Record<string, number>>;

  /** date -> the tasks set for that day. */
  todos: Record<DateKey, TodoItem[]>;

  nutritionFields: NutritionField[];
  /** date -> the meals eaten. Nutrition totals are derived from these. */
  meals: Record<DateKey, Meal[]>;

  /** The ingredient library. Values per 100 g. */
  foods: Food[];

  /** Saved recipes: a name plus foods and weights. No totals stored. */
  savedMeals: SavedMeal[];

  muscleGroups: MuscleGroup[];
  /** How a set can be measured. Seeded with three; the user may add more. */
  measurementOptions: MeasurementOption[];
  exercises: Exercise[];
  workoutTemplates: WorkoutTemplate[];
  /** `startedAt` is set by the Start button and cleared on finish. */
  workout: {
    templateName: string | null;
    entries: WorkoutEntry[];
    startedAt: string | null;
    /** Set while paused; the gap is added to `pausedMs` on resume. */
    pausedAt: string | null;
    /** Total time spent paused, so elapsed excludes it. */
    pausedMs: number;
  };

  /** Finished sessions, newest first. */
  workoutHistory: WorkoutSession[];

  /** exerciseId -> attached photos and clips. */
  exerciseMedia: Record<string, DraftMedia[]>;

  /** date -> minutes trained, accumulated when a session is finished. */
  gymMinutes: Record<DateKey, number>;

  cardioTypes: CardioType[];
  cardioSessions: CardioSession[];

  settings: Settings;

  /**
   * Ids pinned to the top of their list, per kind, in the order pinned.
   *
   * An ordered array rather than a set: pinning four exercises and having them
   * reshuffle themselves on every render would defeat the point of pinning
   * them. Newest pin goes last, so the list stays stable as it grows.
   */
  pinned: Record<PinKind, string[]>;

  togglePin: (kind: PinKind, id: string) => void;

  setHourEntry: (categoryId: string, date: DateKey, hours: number | null) => void;
  addHourCategory: (name: string, color: string, targetHoursPerDay?: number | null) => void;
  /**
   * Rename, recolour and re-target in one write.
   *
   * One action rather than three because the edit form changes them together,
   * and three writes would put the category through two intermediate states
   * that never existed as far as the user is concerned.
   */
  updateHourCategory: (
    id: string,
    patch: Partial<Pick<HourCategory, 'name' | 'color' | 'targetHoursPerDay'>>,
  ) => void;
  /**
   * Whether the category is drawn on the Home chart.
   *
   * This was local component state, which meant the switch moved and nothing
   * happened — it reset the moment the screen was left. A preference the user
   * sets has to live where preferences live.
   */
  setHourCategoryOnGraph: (id: string, showOnGraph: boolean) => void;
  /** Whether this category's dashed target line is drawn. */
  setHourCategoryTargetOnGraph: (id: string, showTargetOnGraph: boolean) => void;
  /**
   * The two master switches on the Graphs screen.
   *
   * They write every category rather than storing a separate global flag.
   * A global would be a second source of truth for the same question, and the
   * first time it disagreed with the per-category switches the screen would
   * be showing one answer and the chart obeying another.
   */
  setAllHourCategoriesOnGraph: (showOnGraph: boolean) => void;
  setAllHourTargetsOnGraph: (showTargetOnGraph: boolean) => void;
  reorderHourCategories: (categoryIds: string[]) => void;
  archiveHourCategory: (id: string) => void;
  restoreAllHourCategories: () => void;

  addTodo: (date: DateKey, text: string, quadrant?: TodoQuadrant | null) => void;
  toggleTodo: (date: DateKey, id: string) => void;
  removeTodo: (date: DateKey, id: string) => void;
  /**
   * Move a task one place within the list it is shown in.
   *
   * "Within the list it is shown in" is the whole subtlety. In the simple list
   * that is every task; in the matrix it is only that task's own quadrant, and
   * swapping with the neighbouring element of the flat array would jump it
   * into a different box. So the swap is computed against the filtered
   * neighbours and then applied to the flat array by id.
   */
  moveTodo: (date: DateKey, id: string, direction: -1 | 1) => void;
  /** Reorders the whole day to this exact sequence of ids — used by dragging. */
  reorderTodos: (date: DateKey, ids: string[]) => void;

  addFood: (
    name: string, per100g: Record<string, number>, imageUri: string | null, note?: string,
  ) => void;
  updateFood: (
    id: string, name: string, per100g: Record<string, number>,
    imageUri: string | null, note?: string,
  ) => void;
  removeFood: (id: string) => void;
  /**
   * Puts a deleted food back exactly where it was.
   *
   * Deleting is instant and undoable rather than guarded by a confirm dialog:
   * a prompt costs a tap on every deliberate delete to prevent an accidental
   * one, and an undo costs nothing until you need it. Restoring by index
   * matters — the list order is the order things were added, and a restored
   * food reappearing at the bottom would read as a different food.
   */
  restoreFood: (food: Food, index: number) => void;

  addSavedMeal: (name: string, items: MealItem[]) => void;
  updateSavedMeal: (id: string, name: string, items: MealItem[]) => void;
  removeSavedMeal: (id: string) => void;
  /** The same undo, for a recipe. See `restoreFood`. */
  restoreSavedMeal: (meal: SavedMeal, index: number) => void;

  addMeal: (
    date: DateKey, name: string, description: string,
    values: Record<string, number>, items: MealItem[],
  ) => void;
  updateMeal: (
    date: DateKey, id: string, name: string, description: string,
    values: Record<string, number>, items: MealItem[],
  ) => void;
  removeMeal: (date: DateKey, id: string) => void;
  /**
   * Colour and target are optional so Settings can keep adding a bare field.
   * The Today dialog collects all four; an omitted colour cycles the palette.
   */
  addNutritionField: (
    name: string, unit: string, color?: string, dailyTarget?: number | null,
  ) => string;
  /** Partial so a rename from Today does not have to restate unit and target. */
  updateNutritionField: (
    id: string,
    patch: Partial<Pick<NutritionField, 'name' | 'unit' | 'color' | 'dailyTarget'>>,
  ) => void;
  /** Whether the field is drawn on the Home chart. Mirrors hours categories. */
  setNutritionFieldOnGraph: (id: string, showOnGraph: boolean) => void;
  /** Whether this field's dashed target line is drawn. */
  setNutritionFieldTargetOnGraph: (id: string, showTargetOnGraph: boolean) => void;
  /** The master switches. See `setAllHourCategoriesOnGraph`. */
  setAllNutritionFieldsOnGraph: (showOnGraph: boolean) => void;
  setAllNutritionTargetsOnGraph: (showTargetOnGraph: boolean) => void;
  archiveNutritionField: (id: string) => void;
  restoreAllNutritionFields: () => void;

  addExercise: (input: {
    name: string; muscleGroupId: string; equipment: string;
    description: string; links: string[]; measurementKind: string;
  }) => string;

  updateExercise: (id: string, patch: {
    name: string; muscleGroupId: string; equipment: string;
    description: string; links: string[]; measurementKind: string;
  }) => void;
  archiveExercise: (id: string) => void;
  /**
   * Undo for `archiveExercise`.
   *
   * Archiving also strips the exercise out of every template that held it, so
   * clearing `archivedAt` alone would bring it back missing from the days it
   * belonged to — a silent half-restore that nothing reports. The caller
   * snapshots those template ids before archiving and hands them back here.
   */
  restoreExercise: (id: string, templateIds: string[]) => void;

  /**
   * Creates a template and returns its id.
   *
   * Takes the whole form rather than just a name, so a template created with a
   * description and a rest override keeps them. It used to take a name alone,
   * which meant every other field the form collected was silently dropped on
   * create and only survived a second, separate edit.
   */
  addTemplate: (input: {
    name: string; description: string;
    restSeconds: number | null; plannedMinutes: number | null;
  }) => string;
  renameTemplate: (templateId: string, name: string) => void;
  /**
   * Everything a template carries besides its exercises, in one write.
   *
   * Partial so a rename does not have to restate the plan, and so a screen
   * that only edits the rest override does not need to know the rest exists.
   */
  updateTemplate: (
    templateId: string,
    patch: Partial<Pick<WorkoutTemplate, 'name' | 'description' | 'restSeconds' | 'plannedMinutes'>>,
  ) => void;
  deleteTemplate: (templateId: string) => void;
  /** Undo for `deleteTemplate`. By index, so the list order survives. */
  restoreTemplate: (template: WorkoutTemplate, index: number) => void;
  addExerciseToTemplate: (templateId: string, exerciseId: string) => void;
  removeExerciseFromTemplate: (templateId: string, exerciseId: string) => void;

  startWorkoutFromTemplate: (templateId: string) => void;
  addExerciseToWorkout: (exerciseId: string) => void;
  setWorkoutSets: (exerciseId: string, sets: DraftSet[]) => void;
  setWorkoutNote: (exerciseId: string, note: string) => void;
  toggleWorkoutDone: (exerciseId: string) => void;
  startWorkoutTimer: () => void;
  pauseWorkout: () => void;
  resumeWorkout: () => void;
  finishWorkout: (date: DateKey) => void;
  addMuscleGroup: (name: string) => string;
  /**
   * Adds a way of measuring a set, and returns its id.
   *
   * `basis` is asked for rather than defaulted because it decides the
   * arithmetic: an option filed under `weight_reps` contributes its weight to
   * volume, and one filed under `bodyweight` contributes none. Guessing it
   * would make a chart quietly wrong months later with nothing to point at.
   */
  addMeasurementOption: (
    input: { name: string; hint: string; basis: MeasurementKind },
  ) => string;
  addExerciseMedia: (exerciseId: string, kind: 'image' | 'video', uri: string) => void;
  removeExerciseMedia: (exerciseId: string, mediaId: string) => void;
  clearWorkout: () => void;

  addCardioType: (input: {
    name: string; description: string;
    weeklyDistanceGoalM: number | null; weeklySessionGoal: number | null;
  }) => void;
  saveCardioSession: (session: CardioSession) => void;

  /**
   * Puts the hours slice back exactly as it was.
   *
   * Edit mode on `today` writes straight through — a typed value lands in the
   * store on every keystroke, and archiving a category takes effect at once.
   * That is the right behaviour for a logging app (nothing is ever lost to a
   * forgotten Save), but it leaves no way back from a mistap. Discard restores
   * a snapshot taken when edit mode opened.
   */
  restoreHoursSnapshot: (snapshot: {
    categories: HourCategory[];
    entries: Record<DateKey, Record<string, number>>;
  }) => void;

  /** The same, for the nutrition fields. See `restoreHoursSnapshot`. */
  restoreNutritionSnapshot: (fields: NutritionField[]) => void;

  moveMuscleGroup: (id: string, direction: -1 | 1) => void;
  restoreHourCategory: (id: string) => void;
  restoreNutritionField: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
}

let idCounter = 0;
/** Stands in for `expo-crypto`'s randomUUID until the database is wired up. */
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${idCounter++}`;

const stamp = () => new Date().toISOString();
const entity = (prefix: string) => ({
  id: nextId(prefix),
  createdAt: stamp(),
  updatedAt: stamp(),
  deletedAt: null,
});

const TODAY = todayKey();

export const useAppData = create<AppData>((set, get) => ({
  hourCategories: seedHourCategories,
  hourEntries: { [TODAY]: { ...todayHours } },

  todos: { [TODAY]: seedTodos },

  nutritionFields: seedNutritionFields,
  meals: { [TODAY]: seedMeals },
  foods: seedFoods,
  savedMeals: seedSavedMeals,

  muscleGroups: seedMuscleGroups,
  measurementOptions: seedMeasurementOptions,
  exercises: seedExercises,
  workoutTemplates: seedTemplates,
  /*
    Today starts empty, always.

    It used to open pre-filled with Push Day, which made the seed look tidy and
    made the app wrong: a workout is something you decide on, and the screen
    that decides it could never be reached because there was already a session
    in progress. An unplanned day is the honest starting state, and the builder
    is what the Today workout screen is *for*.
  */
  workout: {
    templateName: null, entries: [],
    startedAt: null, pausedAt: null, pausedMs: 0,
  },
  workoutHistory: seedWorkoutHistory,
  exerciseMedia: {},
  gymMinutes: {},

  cardioTypes: seedCardioTypes,
  cardioSessions: seedSessions,

  settings: seedSettings,

  pinned: { exercise: [], food: [], savedMeal: [], template: [] },

  togglePin: (kind, id) =>
    set((state) => {
      const current = state.pinned[kind];
      return {
        pinned: {
          ...state.pinned,
          [kind]: current.includes(id)
            ? current.filter((pinnedId) => pinnedId !== id)
            : [...current, id],
        },
      };
    }),

  setHourEntry: (categoryId, date, hours) =>
    set((state) => {
      const day = { ...(state.hourEntries[date] ?? {}) };
      // Clearing a field removes the row rather than storing a zero — "did not
      // log" and "logged nothing" are different facts.
      if (hours === null) delete day[categoryId];
      else day[categoryId] = hours;
      return { hourEntries: { ...state.hourEntries, [date]: day } };
    }),

  addHourCategory: (name, color, targetHoursPerDay = null) =>
    set((state) => ({
      hourCategories: [
        ...state.hourCategories,
        {
          ...entity('hc'), name, color, targetHoursPerDay,
          showOnGraph: true, showTargetOnGraph: true,
          sortOrder: state.hourCategories.length, archivedAt: null,
        },
      ],
    })),

  // Archive, never delete: removing a category logged against for months would
  // take those months of history with it.
  updateHourCategory: (id, patch) =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) =>
        category.id === id ? { ...category, ...patch, updatedAt: stamp() } : category,
      ),
    })),

  setHourCategoryOnGraph: (id, showOnGraph) =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) =>
        category.id === id ? { ...category, showOnGraph, updatedAt: stamp() } : category,
      ),
    })),

  setHourCategoryTargetOnGraph: (id, showTargetOnGraph) =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) =>
        category.id === id
          ? { ...category, showTargetOnGraph, updatedAt: stamp() }
          : category,
      ),
    })),

  setAllHourCategoriesOnGraph: (showOnGraph) =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) => ({
        ...category, showOnGraph, updatedAt: stamp(),
      })),
    })),

  setAllHourTargetsOnGraph: (showTargetOnGraph) =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) => ({
        ...category, showTargetOnGraph, updatedAt: stamp(),
      })),
    })),

  reorderHourCategories: (categoryIds) =>
    set((state) => {
      const idToIndex = new Map(categoryIds.map((id, index) => [id, index]));
      return {
        hourCategories: state.hourCategories
          .map((category) => ({
            ...category,
            sortOrder: idToIndex.get(category.id) ?? category.sortOrder,
            updatedAt: stamp(),
          }))
          .sort((a, b) => a.sortOrder - b.sortOrder),
      };
    }),

  restoreAllHourCategories: () =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) =>
        category.archivedAt ? { ...category, archivedAt: null, updatedAt: stamp() } : category,
      ),
    })),

  archiveHourCategory: (id) =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) =>
        category.id === id ? { ...category, archivedAt: stamp() } : category,
      ),
    })),

  addTodo: (date, text, quadrant = null) =>
    set((state) => ({
      todos: {
        ...state.todos,
        [date]: [
          ...(state.todos[date] ?? []),
          { id: nextId('todo'), text, done: false, quadrant },
        ],
      },
    })),

  moveTodo: (date, id, direction) =>
    set((state) => {
      const list = state.todos[date] ?? [];
      const subject = list.find((todo) => todo.id === id);
      if (!subject) return {};

      // Only the tasks it actually sits beside on screen.
      const siblings = list.filter((todo) => todo.quadrant === subject.quadrant);
      const at = siblings.findIndex((todo) => todo.id === id);
      const swapWith = siblings[at + direction];
      if (!swapWith) return {};

      // Swap the two by id in the flat array, leaving every other task alone.
      const next = list.map((todo) => {
        if (todo.id === subject.id) return swapWith;
        if (todo.id === swapWith.id) return subject;
        return todo;
      });
      return { todos: { ...state.todos, [date]: next } };
    }),

  reorderTodos: (date, ids) =>
    set((state) => {
      const list = state.todos[date] ?? [];
      const byId = new Map(list.map((todo) => [todo.id, todo]));
      const next = ids
        .map((id) => byId.get(id))
        .filter((todo): todo is TodoItem => todo !== undefined);
      // Anything the caller did not mention keeps its place at the end rather
      // than being dropped — a reorder must never be able to lose a task.
      for (const todo of list) if (!ids.includes(todo.id)) next.push(todo);
      return { todos: { ...state.todos, [date]: next } };
    }),

  toggleTodo: (date, id) =>
    set((state) => ({
      todos: {
        ...state.todos,
        [date]: (state.todos[date] ?? []).map((todo) =>
          todo.id === id ? { ...todo, done: !todo.done } : todo,
        ),
      },
    })),

  removeTodo: (date, id) =>
    set((state) => ({
      todos: {
        ...state.todos,
        [date]: (state.todos[date] ?? []).filter((todo) => todo.id !== id),
      },
    })),

  addFood: (name, per100g, imageUri, note) =>
    set((state) => ({
      foods: [...state.foods, { id: nextId('food'), name, per100g, imageUri, note }],
    })),

  updateFood: (id, name, per100g, imageUri, note) =>
    set((state) => ({
      foods: state.foods.map((food) =>
        food.id === id ? { ...food, name, per100g, imageUri, note } : food,
      ),
    })),

  removeFood: (id) =>
    set((state) => ({ foods: state.foods.filter((food) => food.id !== id) })),

  restoreFood: (food, index) =>
    set((state) => {
      const next = [...state.foods];
      next.splice(Math.min(index, next.length), 0, food);
      return { foods: next };
    }),

  /**
   * Saving a recipe stores foods and weights only.
   *
   * Its totals are never written down — they are recomputed from the food
   * library each time it is used, so fixing a food's values fixes every recipe
   * containing it instead of leaving stale numbers nobody can spot.
   */
  addSavedMeal: (name, items) =>
    set((state) => ({
      savedMeals: [...state.savedMeals, { id: nextId('sm'), name, items }],
    })),

  updateSavedMeal: (id, name, items) =>
    set((state) => ({
      savedMeals: state.savedMeals.map((saved) =>
        saved.id === id ? { ...saved, name, items } : saved,
      ),
    })),

  removeSavedMeal: (id) =>
    set((state) => ({ savedMeals: state.savedMeals.filter((saved) => saved.id !== id) })),

  restoreSavedMeal: (meal, index) =>
    set((state) => {
      const next = [...state.savedMeals];
      next.splice(Math.min(index, next.length), 0, meal);
      return { savedMeals: next };
    }),

  /**
   * A logged meal keeps both its computed values and the items behind them.
   *
   * The items are a *copy*, not a reference to a recipe: a day already logged
   * must not change because the recipe was edited afterwards. Keeping them is
   * what lets the meal be reopened as a plate rather than as four numbers.
   */
  addMeal: (date, name, description, values, items) =>
    set((state) => ({
      meals: {
        ...state.meals,
        [date]: [
          ...(state.meals[date] ?? []),
          { id: nextId('meal'), name, description, values, items },
        ],
      },
    })),

  updateMeal: (date, id, name, description, values, items) =>
    set((state) => ({
      meals: {
        ...state.meals,
        [date]: (state.meals[date] ?? []).map((meal) =>
          meal.id === id ? { ...meal, name, description, values, items } : meal,
        ),
      },
    })),

  removeMeal: (date, id) =>
    set((state) => ({
      meals: {
        ...state.meals,
        [date]: (state.meals[date] ?? []).filter((meal) => meal.id !== id),
      },
    })),

  /*
    Returns the new id.

    The food form creates a value mid-edit and has to tick it on for the food
    being typed. Without the id back it could only guess — "the last one in the
    array" — which is wrong the moment anything else writes in between.
  */
  addNutritionField: (name, unit, color, dailyTarget = null) => {
    const field = entity('nf');
    set((state) => ({
      nutritionFields: [
        ...state.nutritionFields,
        {
          ...field,
          name,
          unit,
          color: color ?? categoryColors[state.nutritionFields.length % categoryColors.length],
          showOnGraph: true,
          showTargetOnGraph: true,
          dailyTarget,
          sortOrder: state.nutritionFields.length,
          archivedAt: null,
        },
      ],
    }));
    return field.id;
  },

  setNutritionFieldOnGraph: (id, showOnGraph) =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) =>
        field.id === id ? { ...field, showOnGraph, updatedAt: stamp() } : field,
      ),
    })),

  setNutritionFieldTargetOnGraph: (id, showTargetOnGraph) =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) =>
        field.id === id ? { ...field, showTargetOnGraph, updatedAt: stamp() } : field,
      ),
    })),

  setAllNutritionFieldsOnGraph: (showOnGraph) =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) => ({
        ...field, showOnGraph, updatedAt: stamp(),
      })),
    })),

  setAllNutritionTargetsOnGraph: (showTargetOnGraph) =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) => ({
        ...field, showTargetOnGraph, updatedAt: stamp(),
      })),
    })),

  updateNutritionField: (id, patch) =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) =>
        field.id === id ? { ...field, ...patch, updatedAt: stamp() } : field,
      ),
    })),

  archiveNutritionField: (id) =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) =>
        field.id === id ? { ...field, archivedAt: stamp() } : field,
      ),
    })),

  restoreAllNutritionFields: () =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) =>
        field.archivedAt ? { ...field, archivedAt: null, updatedAt: stamp() } : field,
      ),
    })),

  addExercise: (input) => {
    const exercise: Exercise = {
      ...entity('ex'),
      name: input.name,
      muscleGroupId: input.muscleGroupId,
      description: input.description || null,
      equipment: input.equipment || null,
      // Blank entries are dropped here rather than in the form, so no caller
      // can write an empty link into the list.
      links: input.links.map((link) => link.trim()).filter((link) => link.length > 0),
      measurementKind: input.measurementKind,
      archivedAt: null,
    };
    set((state) => ({ exercises: [...state.exercises, exercise] }));
    return exercise.id;
  },

  updateExercise: (id, patch) =>
    set((state) => ({
      exercises: state.exercises.map((exercise) =>
        exercise.id === id
          ? {
              ...exercise,
              name: patch.name,
              muscleGroupId: patch.muscleGroupId,
              equipment: patch.equipment || null,
              links: patch.links.map((link) => link.trim()).filter((link) => link.length > 0),
              description: patch.description || null,
              measurementKind: patch.measurementKind,
              updatedAt: stamp(),
            }
          : exercise,
      ),
    })),

  // Archive, never delete: an exercise with months of sets behind it would
  // take that history with it.
  archiveExercise: (id) =>
    set((state) => ({
      exercises: state.exercises.map((exercise) =>
        exercise.id === id ? { ...exercise, archivedAt: stamp() } : exercise,
      ),
      workoutTemplates: state.workoutTemplates.map((template) => ({
        ...template,
        exerciseIds: template.exerciseIds.filter((exerciseId) => exerciseId !== id),
      })),
    })),

  restoreExercise: (id, templateIds) =>
    set((state) => ({
      exercises: state.exercises.map((exercise) =>
        exercise.id === id ? { ...exercise, archivedAt: null } : exercise,
      ),
      // Put it back only in the templates it was actually in. Adding it to
      // every template would be a worse outcome than the delete was.
      workoutTemplates: state.workoutTemplates.map((template) =>
        templateIds.includes(template.id) && !template.exerciseIds.includes(id)
          ? { ...template, exerciseIds: [...template.exerciseIds, id] }
          : template,
      ),
    })),

  addTemplate: (input) => {
    const template: WorkoutTemplate = {
      ...entity('wt'),
      name: input.name,
      description: input.description,
      // Null, not the current default: a template with no opinion should
      // follow the setting as it changes, not a copy of what it was today.
      restSeconds: input.restSeconds,
      plannedMinutes: input.plannedMinutes,
      sortOrder: 0,
      archivedAt: null,
      exerciseIds: [],
    };
    set((state) => ({
      workoutTemplates: [
        ...state.workoutTemplates,
        { ...template, sortOrder: state.workoutTemplates.length },
      ],
    }));
    return template.id;
  },

  renameTemplate: (templateId, name) =>
    set((state) => ({
      workoutTemplates: state.workoutTemplates.map((template) =>
        template.id === templateId ? { ...template, name } : template,
      ),
    })),

  updateTemplate: (templateId, patch) =>
    set((state) => ({
      workoutTemplates: state.workoutTemplates.map((template) =>
        template.id === templateId
          ? { ...template, ...patch, updatedAt: stamp() }
          : template,
      ),
    })),

  deleteTemplate: (templateId) =>
    set((state) => ({
      workoutTemplates: state.workoutTemplates.filter(
        (template) => template.id !== templateId,
      ),
    })),

  restoreTemplate: (template, index) =>
    set((state) => {
      const next = [...state.workoutTemplates];
      next.splice(Math.min(index, next.length), 0, template);
      return { workoutTemplates: next };
    }),

  addExerciseToTemplate: (templateId, exerciseId) =>
    set((state) => ({
      workoutTemplates: state.workoutTemplates.map((template) =>
        template.id === templateId && !template.exerciseIds.includes(exerciseId)
          ? { ...template, exerciseIds: [...template.exerciseIds, exerciseId] }
          : template,
      ),
    })),

  removeExerciseFromTemplate: (templateId, exerciseId) =>
    set((state) => ({
      workoutTemplates: state.workoutTemplates.map((template) =>
        template.id === templateId
          ? {
              ...template,
              exerciseIds: template.exerciseIds.filter((id) => id !== exerciseId),
            }
          : template,
      ),
    })),

  startWorkoutFromTemplate: (templateId) =>
    set((state) => {
      const template = state.workoutTemplates.find((item) => item.id === templateId);
      if (!template) return state;
      return {
        workout: {
          templateName: template.name,
          startedAt: state.workout.startedAt,
          pausedAt: state.workout.pausedAt,
          pausedMs: state.workout.pausedMs,
          entries: template.exerciseIds.map((exerciseId) => ({
            exerciseId, sets: [], note: '', done: false,
          })),
        },
      };
    }),

  addExerciseToWorkout: (exerciseId) =>
    set((state) => {
      if (state.workout.entries.some((entry) => entry.exerciseId === exerciseId)) {
        return state;
      }
      return {
        workout: {
          ...state.workout,
          entries: [...state.workout.entries, { exerciseId, sets: [], note: '', done: false }],
        },
      };
    }),

  setWorkoutSets: (exerciseId, sets) =>
    set((state) => ({
      workout: {
        ...state.workout,
        entries: state.workout.entries.map((entry) =>
          entry.exerciseId === exerciseId ? { ...entry, sets } : entry,
        ),
      },
    })),

  setWorkoutNote: (exerciseId, note) =>
    set((state) => ({
      workout: {
        ...state.workout,
        entries: state.workout.entries.map((entry) =>
          entry.exerciseId === exerciseId ? { ...entry, note } : entry,
        ),
      },
    })),

  toggleWorkoutDone: (exerciseId) =>
    set((state) => ({
      workout: {
        ...state.workout,
        entries: state.workout.entries.map((entry) =>
          entry.exerciseId === exerciseId ? { ...entry, done: !entry.done } : entry,
        ),
      },
    })),

  startWorkoutTimer: () =>
    set((state) =>
      state.workout.startedAt
        ? state
        : {
            workout: {
              ...state.workout,
              startedAt: new Date().toISOString(),
              pausedAt: null,
              pausedMs: 0,
            },
          },
    ),

  pauseWorkout: () =>
    set((state) =>
      !state.workout.startedAt || state.workout.pausedAt
        ? state
        : { workout: { ...state.workout, pausedAt: new Date().toISOString() } },
    ),

  /** Banks the paused gap so elapsed time never counts it. */
  resumeWorkout: () =>
    set((state) => {
      const { pausedAt } = state.workout;
      if (!pausedAt) return state;
      return {
        workout: {
          ...state.workout,
          pausedAt: null,
          pausedMs: state.workout.pausedMs + (Date.now() - new Date(pausedAt).getTime()),
        },
      };
    }),

  addMuscleGroup: (name) => {
    const group: MuscleGroup = { ...entity('mg'), name, sortOrder: 0 };
    set((state) => ({
      muscleGroups: [
        ...state.muscleGroups,
        { ...group, sortOrder: state.muscleGroups.length },
      ],
    }));
    return group.id;
  },

  addMeasurementOption: (input) => {
    const option: MeasurementOption = {
      ...entity(nextId('mo')),
      name: input.name,
      hint: input.hint,
      basis: input.basis,
      builtIn: false,
    };
    set((state) => ({ measurementOptions: [...state.measurementOptions, option] }));
    return option.id;
  },

  /**
   * Ends the session and banks the time.
   *
   * The elapsed minutes are added to the day rather than replacing it, so two
   * sessions in one day sum instead of the second overwriting the first.
   */
  finishWorkout: (date) =>
    set((state) => {
      const { startedAt, pausedAt, pausedMs, entries, templateName } = state.workout;
      const stoppedAt = pausedAt ? new Date(pausedAt).getTime() : Date.now();
      const elapsed = startedAt
        ? stoppedAt - new Date(startedAt).getTime() - pausedMs
        : 0;
      const minutes = startedAt ? Math.max(1, Math.round(elapsed / 60000)) : 0;

      const byId = new Map(state.exercises.map((exercise) => [exercise.id, exercise]));
      const logged = entries
        .map((entry) => ({
          exerciseId: entry.exerciseId,
          name: byId.get(entry.exerciseId)?.name ?? 'Exercise',
          note: entry.note,
          sets: entry.sets
            .map((set) => ({ reps: Number(set.reps), weightKg: Number(set.weightKg) }))
            .filter((set) => Number.isFinite(set.reps) && set.reps > 0),
        }))
        .filter((entry) => entry.sets.length > 0);

      // A session with nothing logged is not worth keeping in the history.
      const history = logged.length > 0
        ? [
            { date, templateName, minutes, entries: logged },
            ...state.workoutHistory.filter((session) => session.date !== date),
          ]
        : state.workoutHistory;

      return {
        workoutHistory: history,
        gymMinutes: minutes
          ? { ...state.gymMinutes, [date]: (state.gymMinutes[date] ?? 0) + minutes }
          : state.gymMinutes,
        workout: {
          templateName: null, entries: [], startedAt: null, pausedAt: null, pausedMs: 0,
        },
      };
    }),

  addExerciseMedia: (exerciseId, kind, uri) =>
    set((state) => ({
      exerciseMedia: {
        ...state.exerciseMedia,
        [exerciseId]: [
          ...(state.exerciseMedia[exerciseId] ?? []),
          { id: nextId('media'), kind, uri },
        ],
      },
    })),

  removeExerciseMedia: (exerciseId, mediaId) =>
    set((state) => ({
      exerciseMedia: {
        ...state.exerciseMedia,
        [exerciseId]: (state.exerciseMedia[exerciseId] ?? []).filter(
          (media) => media.id !== mediaId,
        ),
      },
    })),

  clearWorkout: () =>
    set({
      workout: {
        templateName: null, entries: [], startedAt: null, pausedAt: null, pausedMs: 0,
      },
    }),

  addCardioType: (input) =>
    set((state) => ({
      cardioTypes: [
        ...state.cardioTypes,
        {
          ...entity('ct'),
          name: input.name,
          description: input.description || null,
          isDefault: false,
          weeklyDistanceGoalM: input.weeklyDistanceGoalM,
          weeklySessionGoal: input.weeklySessionGoal,
          sortOrder: state.cardioTypes.length,
          archivedAt: null,
        },
      ],
    })),

  saveCardioSession: (session) =>
    set((state) => ({ cardioSessions: [session, ...state.cardioSessions] })),

  /**
   * Moves a muscle group one place up or down.
   *
   * The seven groups are a closed list, but their order is a preference — which
   * is exactly why they live in a table with a `sortOrder` rather than in a
   * hardcoded array that could not hold one.
   */
  moveMuscleGroup: (id, direction) =>
    set((state) => {
      const ordered = [...state.muscleGroups].sort((a, b) => a.sortOrder - b.sortOrder);
      const index = ordered.findIndex((group) => group.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= ordered.length) return state;

      [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
      return {
        muscleGroups: ordered.map((group, position) => ({ ...group, sortOrder: position })),
      };
    }),

  restoreHoursSnapshot: ({ categories, entries }) =>
    set(() => ({ hourCategories: categories, hourEntries: entries })),

  restoreNutritionSnapshot: (fields) => set(() => ({ nutritionFields: fields })),

  restoreHourCategory: (id) =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) =>
        category.id === id ? { ...category, archivedAt: null } : category,
      ),
    })),

  restoreNutritionField: (id) =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) =>
        field.id === id ? { ...field, archivedAt: null } : field,
      ),
    })),

  updateSettings: (patch) =>
    set((state) => ({ settings: { ...state.settings, ...patch } })),
}));
