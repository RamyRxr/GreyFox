import { create } from 'zustand';

import {
  exercises as seedExercises,
  measurementOptions as seedMeasurementOptions,
  muscleGroups as seedMuscleGroups,
  workoutHistory as seedWorkoutHistory,
  workoutTemplates as seedTemplates,
} from '@/mocks';
import type {
  DateKey, DraftSet, Exercise,
  DraftMedia, MeasurementKind, MeasurementOption, MuscleGroup,
  WorkoutEntry, WorkoutSession,
  WorkoutTemplate,
} from '@/types';

export type { DraftSet, WorkoutEntry };

/**
 * What is left of the stand-in for the database.
 *
 * **Hours, nutrition, todos and settings have moved out.** They are rows in
 * SQLite now, read and written through `db/repositories/`, and nothing about
 * them should be added back here — a second copy of a domain is a second answer
 * to every question about it. Gym and cardio still live in memory and still
 * reset on restart, which is the behaviour each loses as it follows.
 *
 * Screens must not import this. They call hooks in `src/features/*`, which is
 * the seam that let hours change underneath without a single screen moving,
 * and will do the same for the rest.
 */
interface AppData {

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

  moveMuscleGroup: (id: string, direction: -1 | 1) => void;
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


export const useAppData = create<AppData>((set, get) => ({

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

}));
