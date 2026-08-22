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
  todayNutrition,
  todayWorkoutEntries,
  workoutTemplates as seedTemplates,
} from '@/mocks';
import { todayKey } from '@/lib';
import type {
  CardioSession, CardioType, DateKey, DraftSet, Exercise, HourCategory,
  MeasurementKind, MuscleGroup, NutritionField, Settings, WorkoutEntry,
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

  nutritionFields: NutritionField[];
  nutritionEntries: Record<DateKey, Record<string, number>>;

  muscleGroups: MuscleGroup[];
  exercises: Exercise[];
  workoutTemplates: WorkoutTemplate[];
  workout: { templateName: string | null; entries: WorkoutEntry[] };

  cardioTypes: CardioType[];
  cardioSessions: CardioSession[];

  settings: Settings;

  setHourEntry: (categoryId: string, date: DateKey, hours: number | null) => void;
  addHourCategory: (name: string, color: string) => void;
  archiveHourCategory: (id: string) => void;

  setNutritionEntry: (fieldId: string, date: DateKey, value: number | null) => void;
  addNutritionField: (name: string, unit: string) => void;
  archiveNutritionField: (id: string) => void;

  addExercise: (input: {
    name: string; muscleGroupId: string; equipment: string;
    description: string; measurementKind: MeasurementKind;
  }) => string;

  startWorkoutFromTemplate: (templateId: string) => void;
  addExerciseToWorkout: (exerciseId: string) => void;
  setWorkoutSets: (exerciseId: string, sets: DraftSet[]) => void;
  setWorkoutNote: (exerciseId: string, note: string) => void;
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

  nutritionFields: seedNutritionFields,
  nutritionEntries: { [TODAY]: { ...todayNutrition } },

  muscleGroups: seedMuscleGroups,
  exercises: seedExercises,
  workoutTemplates: seedTemplates,
  workout: { templateName: 'Push Day', entries: todayWorkoutEntries },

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

  setNutritionEntry: (fieldId, date, value) =>
    set((state) => {
      const day = { ...(state.nutritionEntries[date] ?? {}) };
      if (value === null) delete day[fieldId];
      else day[fieldId] = value;
      return { nutritionEntries: { ...state.nutritionEntries, [date]: day } };
    }),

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

  startWorkoutFromTemplate: (templateId) =>
    set((state) => {
      const template = state.workoutTemplates.find((item) => item.id === templateId);
      if (!template) return state;
      return {
        workout: {
          templateName: template.name,
          entries: template.exerciseIds.map((exerciseId) => ({
            exerciseId, sets: [], note: '',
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
          entries: [...state.workout.entries, { exerciseId, sets: [], note: '' }],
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

  clearWorkout: () => set({ workout: { templateName: null, entries: [] } }),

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

/** Every date on which anything at all was logged. Feeds the streak. */
export function useLoggedDates(): string[] {
  const hourEntries = useAppData((state) => state.hourEntries);
  const nutritionEntries = useAppData((state) => state.nutritionEntries);
  const sessions = useAppData((state) => state.cardioSessions);

  const dates = new Set<string>();
  for (const [date, day] of Object.entries(hourEntries)) {
    if (Object.keys(day).length > 0) dates.add(date);
  }
  for (const [date, day] of Object.entries(nutritionEntries)) {
    if (Object.keys(day).length > 0) dates.add(date);
  }
  for (const session of sessions) dates.add(session.sessionDate);
  return [...dates];
}
