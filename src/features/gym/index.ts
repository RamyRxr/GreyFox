import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { parseNumber, topSetKg, volumeKg } from '@/lib';
import type {
  DraftMedia, Exercise, ExerciseHistoryEntry, MeasurementKind, MeasurementOption,
  MuscleGroup, WorkoutEntry, WorkoutSession,
  WorkoutSet, WorkoutTemplate,
} from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

/**
 * When an exercise was last done, and what that session looked like.
 *
 * `topKg` is the heaviest set; `reps` × `sets` is the shape of the work. The
 * weight alone does not say whether it was one heavy single or a full session,
 * which is the difference a card has to show.
 */
export interface LastPerformed {
  date: string;
  topKg: number;
  reps: number;
  sets: number;
}

export function useMuscleGroups(): MuscleGroup[] {
  const groups = useAppData((state) => state.muscleGroups);
  return useMemo(
    () => [...groups].sort((a, b) => a.sortOrder - b.sortOrder),
    [groups],
  );
}

export function useExercises(): Exercise[] {
  const exercises = useAppData((state) => state.exercises);
  return useMemo(() => exercises.filter((item) => !item.archivedAt), [exercises]);
}

export function useExercisesByGroup(groupId: string): Exercise[] {
  const exercises = useAppData((state) => state.exercises);
  return useMemo(
    () =>
      exercises.filter((item) => item.muscleGroupId === groupId && !item.archivedAt),
    [exercises, groupId],
  );
}

/**
 * Exercise counts per muscle group.
 *
 * Derived from the exercise list rather than stored alongside it — an earlier
 * version kept a separate count map, and it immediately disagreed with the
 * list it was supposed to describe.
 */
export function useExerciseCounts(): Record<string, number> {
  const groups = useAppData((state) => state.muscleGroups);
  const exercises = useAppData((state) => state.exercises);
  return useMemo(() => {
    const counts: Record<string, number> = {};
    for (const group of groups) counts[group.id] = 0;
    for (const exercise of exercises) {
      if (exercise.archivedAt) continue;
      counts[exercise.muscleGroupId] = (counts[exercise.muscleGroupId] ?? 0) + 1;
    }
    return counts;
  }, [groups, exercises]);
}

export function useExercise(id: string | undefined): Exercise | undefined {
  const exercises = useAppData((state) => state.exercises);
  return useMemo(() => exercises.find((item) => item.id === id), [exercises, id]);
}

export function useWorkoutTemplates(): WorkoutTemplate[] {
  return useAppData((state) => state.workoutTemplates);
}

export function useWorkout() {
  return useAppData((state) => state.workout);
}

export function useWorkoutEntry(exerciseId: string | undefined): WorkoutEntry | undefined {
  const workout = useAppData((state) => state.workout);
  return useMemo(
    () => workout.entries.find((entry) => entry.exerciseId === exerciseId),
    [workout, exerciseId],
  );
}

/** Finished sessions, newest first. */
export function useWorkoutHistory(): WorkoutSession[] {
  return useAppData((state) => state.workoutHistory);
}

export function useWorkoutSession(date: string | undefined): WorkoutSession | undefined {
  const history = useAppData((state) => state.workoutHistory);
  return useMemo(
    () => history.find((session) => session.date === date),
    [history, date],
  );
}

/**
 * What history says about one template: how often it has been run, and how
 * long it actually takes rather than how long it was planned to.
 *
 * **Matched by name, not by id.** A logged session records `templateName`, so
 * renaming a template orphans its past sessions and the count restarts. That
 * is a real limitation of the current session shape rather than a choice here;
 * fixing it means storing the template id on a session, which is a schema
 * change and belongs with persistence.
 *
 * `avgMinutes` is null until the template has actually been done — averaging
 * an empty list gives NaN, and a stat tile reading "NaN min" is worse than one
 * reading "—".
 */
export function useTemplateHistory(templateName: string | undefined): {
  times: number;
  avgMinutes: number | null;
} {
  const history = useAppData((state) => state.workoutHistory);
  return useMemo(() => {
    if (!templateName) return { times: 0, avgMinutes: null };
    const done = history.filter((session) => session.templateName === templateName);
    if (done.length === 0) return { times: 0, avgMinutes: null };
    const total = done.reduce((sum, session) => sum + session.minutes, 0);
    return { times: done.length, avgMinutes: Math.round(total / done.length) };
  }, [history, templateName]);
}

export function useMeasurementOptions(): MeasurementOption[] {
  return useAppData((state) => state.measurementOptions);
}

export function useAddMeasurementOption() {
  return useAppData((state) => state.addMeasurementOption);
}

/**
 * Which of the three arithmetics an exercise's measurement follows.
 *
 * Everything that *computes* — volume, whether the weight field means added
 * load — must go through this rather than comparing `measurementKind` to a
 * basis string directly. That comparison was correct only while the three
 * built-in ids happened to equal the three bases; a custom option named
 * "Weighted vest" filed under `bodyweight_plus` would fail it silently and
 * have its added load counted as total load.
 */
export function measurementBasis(
  options: MeasurementOption[],
  measurementKind: string,
): MeasurementKind {
  return options.find((option) => option.id === measurementKind)?.basis ?? 'weight_reps';
}

/** The basis for one exercise, resolved against the current option list. */
export function useMeasurementBasis(measurementKind: string | undefined): MeasurementKind {
  const options = useMeasurementOptions();
  return useMemo(
    () => (measurementKind ? measurementBasis(options, measurementKind) : 'weight_reps'),
    [options, measurementKind],
  );
}

export function useAddMuscleGroup() {
  return useAppData((state) => state.addMuscleGroup);
}

export function useMoveMuscleGroup() {
  return useAppData((state) => state.moveMuscleGroup);
}

/**
 * Actions are stable references — Zustand never replaces them — so selecting
 * them individually is safe. The object wrapper is rebuilt each render, but it
 * is a return value rather than a selector result, so nothing compares it.
 */
export function useUpdateTemplate() {
  return useAppData((state) => state.updateTemplate);
}

export function useTemplateActions() {
  const addTemplate = useAppData((state) => state.addTemplate);
  const renameTemplate = useAppData((state) => state.renameTemplate);
  const deleteTemplate = useAppData((state) => state.deleteTemplate);
  const restoreTemplate = useAppData((state) => state.restoreTemplate);
  const updateTemplate = useAppData((state) => state.updateTemplate);
  const addExerciseToTemplate = useAppData((state) => state.addExerciseToTemplate);
  const removeExerciseFromTemplate = useAppData(
    (state) => state.removeExerciseFromTemplate,
  );
  return {
    addTemplate, renameTemplate, updateTemplate, deleteTemplate, restoreTemplate,
    addExerciseToTemplate, removeExerciseFromTemplate,
  };
}

export function useGymActions() {
  const addExercise = useAppData((state) => state.addExercise);
  const updateExercise = useAppData((state) => state.updateExercise);
  const archiveExercise = useAppData((state) => state.archiveExercise);
  const restoreExercise = useAppData((state) => state.restoreExercise);
  const startWorkoutFromTemplate = useAppData((state) => state.startWorkoutFromTemplate);
  const addExerciseToWorkout = useAppData((state) => state.addExerciseToWorkout);
  const setWorkoutSets = useAppData((state) => state.setWorkoutSets);
  const setWorkoutNote = useAppData((state) => state.setWorkoutNote);
  const toggleWorkoutDone = useAppData((state) => state.toggleWorkoutDone);
  const startWorkoutTimer = useAppData((state) => state.startWorkoutTimer);
  const pauseWorkout = useAppData((state) => state.pauseWorkout);
  const resumeWorkout = useAppData((state) => state.resumeWorkout);
  const finishWorkout = useAppData((state) => state.finishWorkout);
  const clearWorkout = useAppData((state) => state.clearWorkout);
  return {
    addExercise, updateExercise, archiveExercise, restoreExercise,
    startWorkoutFromTemplate, addExerciseToWorkout,
    setWorkoutSets, setWorkoutNote, toggleWorkoutDone,
    startWorkoutTimer, pauseWorkout, resumeWorkout, finishWorkout, clearWorkout,
  };
}

/** Turns half-typed draft sets into numbers, dropping incomplete rows. */
export function toWorkoutSets(entry: WorkoutEntry | undefined): WorkoutSet[] {
  if (!entry) return [];
  return entry.sets.flatMap((draft, index) => {
    const reps = parseNumber(draft.reps);
    const weight = parseNumber(draft.weightKg);
    if (reps === null) return [];
    return [{
      id: `${entry.exerciseId}-${index}`,
      createdAt: '', updatedAt: '', deletedAt: null,
      workoutExerciseId: entry.exerciseId,
      setNumber: index + 1,
      reps,
      weightKg: weight ?? 0,
    }];
  });
}

/** An exercise is finished if it was marked done, or if it carries sets. */
export function isEntryComplete(entry: WorkoutEntry): boolean {
  return entry.done || toWorkoutSets(entry).length > 0;
}

/**
 * A one-line summary of what has been logged for an exercise today.
 *
 * Takes the resolved `basis` rather than the exercise, so a custom
 * measurement option is read the same way a built-in one is. See
 * `measurementBasis`.
 */
export function summariseEntry(
  entry: WorkoutEntry,
  basis: MeasurementKind,
): string | null {
  const sets = toWorkoutSets(entry);
  if (sets.length === 0) return null;
  const reps = sets.map((set) => set.reps).join('/');
  const heaviest = topSetKg(sets);
  const weight = basis === 'bodyweight'
    ? 'bodyweight'
    : `${basis === 'bodyweight_plus' ? '+' : ''}${heaviest} kg`;
  return `${sets.length} set${sets.length === 1 ? '' : 's'} · ${reps} · ${weight}`;
}

/*
  Gym history does not exist yet, and these say so.

  Until workouts are rows, there is nothing to compute a personal record or a
  last session from. These four hooks used to answer with invented numbers —
  a 140 kg deadlift, a session last Tuesday — and while every domain was mock
  data that was merely a placeholder. It stopped being one the moment hours
  became real: the app then showed genuine data beside fabricated data with
  nothing marking which was which, and the fabricated half was the part that
  claimed to be *your* record.

  Empty is the honest answer, and the screens already render it correctly:
  an exercise you created yourself has never been in these maps either, so
  "no history yet" is a path the UI has always had to handle.

  The constants are module-level so the reference is stable across renders —
  returning a fresh `{}` each time would defeat every `useMemo` downstream.
  They go away when gym moves to SQLite and these become real queries.
*/
const NO_HISTORY: ExerciseHistoryEntry[] = [];
const NO_SUMMARIES: Record<string, string> = {};
const NO_LAST_PERFORMED: Record<string, LastPerformed> = {};
const NO_BEST_WEIGHTS: Record<string, number> = {};

/** Past sessions for one exercise. Empty until workouts are persisted. */
export function useExerciseHistory(_exerciseId: string | undefined): ExerciseHistoryEntry[] {
  return NO_HISTORY;
}

/** The "Last: 3×8 · 40 kg" line under an exercise not yet logged today. */
export function useLastSessionSummary(): Record<string, string> {
  return NO_SUMMARIES;
}

export { volumeKg, topSetKg };

/** When an exercise was last done, and the heaviest set that day. */
export function useLastPerformed(
  _exerciseId: string | undefined,
): LastPerformed | undefined {
  return undefined;
}

/**
 * The same, for every exercise at once.
 *
 * A list of exercise cards each needs this, and `useLastPerformed` is a hook —
 * it cannot be called once per row. Same reasoning as `useBestWeights`.
 */
export function useLastPerformedAll(): Record<string, LastPerformed> {
  return NO_LAST_PERFORMED;
}

/**
 * Volume per muscle group from today's workout.
 *
 * Surfacing it on the group tiles is what turns the Gym tab from a directory
 * into something that shows which groups are being neglected. It covers today
 * only until history is persisted — the label says so rather than implying a
 * week of data that does not exist yet.
 */
export function useVolumeByGroup(): Record<string, number> {
  const workout = useAppData((state) => state.workout);
  const exercises = useAppData((state) => state.exercises);
  const options = useAppData((state) => state.measurementOptions);

  return useMemo(() => {
    const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
    const totals: Record<string, number> = {};
    for (const entry of workout.entries) {
      const exercise = byId.get(entry.exerciseId);
      if (!exercise) continue;
      const kg = volumeKg(
        toWorkoutSets(entry),
        measurementBasis(options, exercise.measurementKind),
      );
      if (kg <= 0) continue;
      totals[exercise.muscleGroupId] = (totals[exercise.muscleGroupId] ?? 0) + kg;
    }
    return totals;
  }, [workout, exercises, options]);
}

/** The heaviest set ever logged for an exercise, or 0 if never done. */
export function useBestWeight(_exerciseId: string | undefined): number {
  return 0;
}

/** Best weights for every exercise, keyed by id. */
export function useBestWeights(): Record<string, number> {
  return NO_BEST_WEIGHTS;
}

/** Photos and clips attached to one exercise. */
export function useExerciseMedia(exerciseId: string | undefined): DraftMedia[] {
  const media = useAppData((state) => state.exerciseMedia);
  return useMemo(
    () => (exerciseId ? media[exerciseId] ?? [] : []),
    [media, exerciseId],
  );
}

export function useMediaActions() {
  const addExerciseMedia = useAppData((state) => state.addExerciseMedia);
  const removeExerciseMedia = useAppData((state) => state.removeExerciseMedia);
  return { addExerciseMedia, removeExerciseMedia };
}

/** Minutes trained on a given day, banked when a session is finished. */
export function useGymMinutes(date: string): number {
  return useAppData((state) => state.gymMinutes[date] ?? 0);
}

/**
 * Every day's minutes, as one map.
 *
 * For the Home tab's period rollups, which walk a range of dates rather than
 * asking about one. Returned raw — see the selector note in `features/hours`.
 */
export function useAllGymMinutes(): Record<string, number> {
  return useAppData((state) => state.gymMinutes);
}
