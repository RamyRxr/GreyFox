import { parseNumber, topSetKg, volumeKg } from '@/lib';
import type { MeasurementKind, WorkoutEntry, WorkoutSet } from '@/types';

/**
 * What a half-typed entry means, as pure functions.
 *
 * Their own module because both `session` and `history` need them, and
 * having them in `session` made `history` import it while `session` imported
 * `history` back — a require cycle, which Metro allows and which is also how
 * a module ends up reading an export that has not been assigned yet. Nothing
 * here touches a hook or a table, so nothing here can be the far end of one.
 */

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

/* ---------------------------------------------------------------- minutes */

/*
  Re-exported so a caller reading a session's arithmetic finds all of it in
  one place, rather than knowing that two of the functions happen to be pure
  enough to live in `lib`.
*/
export { volumeKg, topSetKg };
