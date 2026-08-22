import { useAppData } from '@/stores/app-data';
import { exerciseHistory, lastSessionSummary } from '@/mocks';
import { parseNumber, topSetKg, volumeKg } from '@/lib';
import type {
  Exercise, ExerciseHistoryEntry, MuscleGroup, WorkoutEntry, WorkoutSet,
  WorkoutTemplate,
} from '@/types';

export function useMuscleGroups(): MuscleGroup[] {
  return useAppData((state) =>
    [...state.muscleGroups].sort((a, b) => a.sortOrder - b.sortOrder),
  );
}

export function useExercises(): Exercise[] {
  return useAppData((state) => state.exercises.filter((item) => !item.archivedAt));
}

export function useExercisesByGroup(groupId: string): Exercise[] {
  return useAppData((state) =>
    state.exercises.filter((item) => item.muscleGroupId === groupId && !item.archivedAt),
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
  return useAppData((state) => {
    const counts: Record<string, number> = {};
    for (const group of state.muscleGroups) counts[group.id] = 0;
    for (const exercise of state.exercises) {
      if (exercise.archivedAt) continue;
      counts[exercise.muscleGroupId] = (counts[exercise.muscleGroupId] ?? 0) + 1;
    }
    return counts;
  });
}

export function useExercise(id: string | undefined): Exercise | undefined {
  return useAppData((state) => state.exercises.find((item) => item.id === id));
}

export function useWorkoutTemplates(): WorkoutTemplate[] {
  return useAppData((state) => state.workoutTemplates);
}

export function useWorkout() {
  return useAppData((state) => state.workout);
}

export function useWorkoutEntry(exerciseId: string | undefined): WorkoutEntry | undefined {
  return useAppData((state) =>
    state.workout.entries.find((entry) => entry.exerciseId === exerciseId),
  );
}

export function useMoveMuscleGroup() {
  return useAppData((state) => state.moveMuscleGroup);
}

export function useGymActions() {
  const addExercise = useAppData((state) => state.addExercise);
  const startWorkoutFromTemplate = useAppData((state) => state.startWorkoutFromTemplate);
  const addExerciseToWorkout = useAppData((state) => state.addExerciseToWorkout);
  const setWorkoutSets = useAppData((state) => state.setWorkoutSets);
  const setWorkoutNote = useAppData((state) => state.setWorkoutNote);
  const clearWorkout = useAppData((state) => state.clearWorkout);
  return {
    addExercise, startWorkoutFromTemplate, addExerciseToWorkout,
    setWorkoutSets, setWorkoutNote, clearWorkout,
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

/** A one-line summary of what has been logged for an exercise today. */
export function summariseEntry(entry: WorkoutEntry, exercise: Exercise | undefined): string | null {
  const sets = toWorkoutSets(entry);
  if (sets.length === 0) return null;
  const reps = sets.map((set) => set.reps).join('/');
  const heaviest = topSetKg(sets);
  const kind = exercise?.measurementKind ?? 'weight_reps';
  const weight = kind === 'bodyweight'
    ? 'bodyweight'
    : `${kind === 'bodyweight_plus' ? '+' : ''}${heaviest} kg`;
  return `${sets.length} set${sets.length === 1 ? '' : 's'} · ${reps} · ${weight}`;
}

export { volumeKg, topSetKg };

/**
 * Past sessions for one exercise.
 *
 * Still sample data: real history needs persistence, and only today's workout
 * is live. Behind a hook so `exercise-detail` does not import `@/mocks`, and so
 * the swap to a Drizzle query touches this file alone.
 */
export function useExerciseHistory(exerciseId: string | undefined): ExerciseHistoryEntry[] {
  return exerciseId ? exerciseHistory : [];
}

/** The "Last: 3×8 · 40 kg" line under an exercise not yet logged today. */
export function useLastSessionSummary(): Record<string, string> {
  return lastSessionSummary;
}
