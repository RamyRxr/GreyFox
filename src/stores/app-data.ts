import { create } from 'zustand';

import {
  cardioSessions as seedSessions,
  cardioTypes as seedCardioTypes,
  exercises as seedExercises,
  hourCategories as seedHourCategories,
  muscleGroups as seedMuscleGroups,
  nutritionFields as seedNutritionFields,
  settings as seedSettings,
  todayHours,
  todayMeals as seedMeals,
  todayTodos as seedTodos,
  todayWorkoutEntries,
  workoutTemplates as seedTemplates,
} from '@/mocks';
import { todayKey } from '@/lib';
import type {
  CardioSession, CardioType, DateKey, DraftSet, Exercise, HourCategory,
  DraftMedia, Meal, MeasurementKind, MuscleGroup, NutritionField, Settings, TodoItem,
  WorkoutEntry,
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

  muscleGroups: MuscleGroup[];
  exercises: Exercise[];
  workoutTemplates: WorkoutTemplate[];
  /** `startedAt` is set by the Start button and cleared on finish. */
  workout: {
    templateName: string | null;
    entries: WorkoutEntry[];
    startedAt: string | null;
  };

  /** exerciseId -> attached photos and clips. */
  exerciseMedia: Record<string, DraftMedia[]>;

  /** date -> minutes trained, accumulated when a session is finished. */
  gymMinutes: Record<DateKey, number>;

  cardioTypes: CardioType[];
  cardioSessions: CardioSession[];

  settings: Settings;

  setHourEntry: (categoryId: string, date: DateKey, hours: number | null) => void;
  addHourCategory: (name: string, color: string) => void;
  archiveHourCategory: (id: string) => void;

  addTodo: (date: DateKey, text: string) => void;
  toggleTodo: (date: DateKey, id: string) => void;
  removeTodo: (date: DateKey, id: string) => void;

  addMeal: (date: DateKey, description: string, values: Record<string, number>) => void;
  updateMeal: (
    date: DateKey, id: string, description: string, values: Record<string, number>,
  ) => void;
  removeMeal: (date: DateKey, id: string) => void;
  addNutritionField: (name: string, unit: string) => void;
  archiveNutritionField: (id: string) => void;

  addExercise: (input: {
    name: string; muscleGroupId: string; equipment: string;
    description: string; measurementKind: MeasurementKind;
  }) => string;

  updateExercise: (id: string, patch: {
    name: string; muscleGroupId: string; equipment: string;
    description: string; measurementKind: MeasurementKind;
  }) => void;
  archiveExercise: (id: string) => void;

  addTemplate: (name: string) => void;
  renameTemplate: (templateId: string, name: string) => void;
  deleteTemplate: (templateId: string) => void;
  addExerciseToTemplate: (templateId: string, exerciseId: string) => void;
  removeExerciseFromTemplate: (templateId: string, exerciseId: string) => void;

  startWorkoutFromTemplate: (templateId: string) => void;
  addExerciseToWorkout: (exerciseId: string) => void;
  setWorkoutSets: (exerciseId: string, sets: DraftSet[]) => void;
  setWorkoutNote: (exerciseId: string, note: string) => void;
  toggleWorkoutDone: (exerciseId: string) => void;
  startWorkoutTimer: () => void;
  finishWorkout: (date: DateKey) => void;
  addExerciseMedia: (exerciseId: string, kind: 'image' | 'video', uri: string) => void;
  removeExerciseMedia: (exerciseId: string, mediaId: string) => void;
  clearWorkout: () => void;

  addCardioType: (input: {
    name: string; description: string;
    weeklyDistanceGoalM: number | null; weeklySessionGoal: number | null;
  }) => void;
  saveCardioSession: (session: CardioSession) => void;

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

  muscleGroups: seedMuscleGroups,
  exercises: seedExercises,
  workoutTemplates: seedTemplates,
  workout: { templateName: 'Push Day', entries: todayWorkoutEntries, startedAt: null },
  exerciseMedia: {},
  gymMinutes: {},

  cardioTypes: seedCardioTypes,
  cardioSessions: seedSessions,

  settings: seedSettings,

  setHourEntry: (categoryId, date, hours) =>
    set((state) => {
      const day = { ...(state.hourEntries[date] ?? {}) };
      // Clearing a field removes the row rather than storing a zero — "did not
      // log" and "logged nothing" are different facts.
      if (hours === null) delete day[categoryId];
      else day[categoryId] = hours;
      return { hourEntries: { ...state.hourEntries, [date]: day } };
    }),

  addHourCategory: (name, color) =>
    set((state) => ({
      hourCategories: [
        ...state.hourCategories,
        {
          ...entity('hc'), name, color, targetHoursPerDay: null,
          showOnGraph: true, sortOrder: state.hourCategories.length, archivedAt: null,
        },
      ],
    })),

  // Archive, never delete: removing a category logged against for months would
  // take those months of history with it.
  archiveHourCategory: (id) =>
    set((state) => ({
      hourCategories: state.hourCategories.map((category) =>
        category.id === id ? { ...category, archivedAt: stamp() } : category,
      ),
    })),

  addTodo: (date, text) =>
    set((state) => ({
      todos: {
        ...state.todos,
        [date]: [...(state.todos[date] ?? []), { id: nextId('todo'), text, done: false }],
      },
    })),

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

  addMeal: (date, description, values) =>
    set((state) => ({
      meals: {
        ...state.meals,
        [date]: [...(state.meals[date] ?? []), { id: nextId('meal'), description, values }],
      },
    })),

  updateMeal: (date, id, description, values) =>
    set((state) => ({
      meals: {
        ...state.meals,
        [date]: (state.meals[date] ?? []).map((meal) =>
          meal.id === id ? { ...meal, description, values } : meal,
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

  addNutritionField: (name, unit) =>
    set((state) => ({
      nutritionFields: [
        ...state.nutritionFields,
        {
          ...entity('nf'), name, unit, dailyTarget: null,
          sortOrder: state.nutritionFields.length, archivedAt: null,
        },
      ],
    })),

  archiveNutritionField: (id) =>
    set((state) => ({
      nutritionFields: state.nutritionFields.map((field) =>
        field.id === id ? { ...field, archivedAt: stamp() } : field,
      ),
    })),

  addExercise: (input) => {
    const exercise: Exercise = {
      ...entity('ex'),
      name: input.name,
      muscleGroupId: input.muscleGroupId,
      description: input.description || null,
      equipment: input.equipment || null,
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

  addTemplate: (name) =>
    set((state) => ({
      workoutTemplates: [
        ...state.workoutTemplates,
        {
          ...entity('wt'), name, sortOrder: state.workoutTemplates.length,
          archivedAt: null, exerciseIds: [],
        },
      ],
    })),

  renameTemplate: (templateId, name) =>
    set((state) => ({
      workoutTemplates: state.workoutTemplates.map((template) =>
        template.id === templateId ? { ...template, name } : template,
      ),
    })),

  deleteTemplate: (templateId) =>
    set((state) => ({
      workoutTemplates: state.workoutTemplates.filter(
        (template) => template.id !== templateId,
      ),
    })),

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
        : { workout: { ...state.workout, startedAt: new Date().toISOString() } },
    ),

  /**
   * Ends the session and banks the time.
   *
   * The elapsed minutes are added to the day rather than replacing it, so two
   * sessions in one day sum instead of the second overwriting the first.
   */
  finishWorkout: (date) =>
    set((state) => {
      const { startedAt } = state.workout;
      const minutes = startedAt
        ? Math.max(1, Math.round((Date.now() - new Date(startedAt).getTime()) / 60000))
        : 0;
      return {
        gymMinutes: minutes
          ? { ...state.gymMinutes, [date]: (state.gymMinutes[date] ?? 0) + minutes }
          : state.gymMinutes,
        workout: { templateName: null, entries: [], startedAt: null },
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
    set({ workout: { templateName: null, entries: [], startedAt: null } }),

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
