import type { Strings } from '@/i18n';
import { en } from '@/i18n/en';
import { groupSets, parseNumber, topSetKg, volumeKg } from '@/lib';
import type { MeasurementKind, WorkoutEntry, WorkoutSet } from '@/types';

/** What `summariseEntry` needs from a language: the line's words and its weights. */
export type EntrySummaryWords = Pick<Strings, 'workout' | 'format'>;

/**
 * What a half-typed entry means, as pure functions.
 *
 * Their own module because both `session` and `history` need them, and
 * having them in `session` made `history` import it while `session` imported
 * `history` back — a require cycle, which Metro allows and which is also how
 * a module ends up reading an export that has not been assigned yet. Nothing
 * here touches a hook or a table, so nothing here can be the far end of one.
 */

/**
 * Turns half-typed draft sets into numbers, dropping incomplete parts.
 *
 * **Set numbers are dense, part numbers are per set.** A set whose parts are
 * all blank contributes nothing and does not consume a number, so typing into
 * set three while sets one and two are still empty logs it as set one — which
 * is what it is. Within a set the same rule applies to parts, so a drop row
 * added and then left blank does not leave a hole in the middle of the set.
 *
 * A part with reps but no weight is kept at zero, because that is a real
 * bodyweight set; a part with no reps is not a piece of work at all.
 */
export function toWorkoutSets(entry: WorkoutEntry | undefined): WorkoutSet[] {
  if (!entry) return [];

  const out: WorkoutSet[] = [];
  let setNumber = 0;

  for (const draft of entry.sets) {
    let partNumber = 0;
    for (const part of draft.parts) {
      const reps = parseNumber(part.reps);
      if (reps === null) continue;
      const weight = parseNumber(part.weightKg);

      // Only claim a set number once this set is known to hold real work.
      if (partNumber === 0) setNumber += 1;
      partNumber += 1;

      out.push({
        id: `${entry.exerciseId}-${setNumber}-${partNumber}`,
        createdAt: '', updatedAt: '', deletedAt: null,
        workoutExerciseId: entry.exerciseId,
        setNumber,
        partNumber,
        reps,
        weightKg: weight ?? 0,
      });
    }
  }

  return out;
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
 *
 * Takes the words too — a screen passes its `useStrings()` — so it stays a
 * pure function and says "2 séries · 8+4/10 · 14,5 kg" in French. English
 * when none are given.
 */
export function summariseEntry(
  entry: WorkoutEntry,
  basis: MeasurementKind,
  words: EntrySummaryWords = en,
): string | null {
  const parts = toWorkoutSets(entry);
  if (parts.length === 0) return null;

  /*
    Sets separated by `/`, drops within a set joined by `+`. So `8+4/10/10`
    is three sets, the first of them dropped — which the old `8/4/10/10`
    could not say, because it read as four sets.
  */
  const sets = groupSets(parts);
  const reps = sets.map((set) => set.map((part) => part.reps).join('+')).join('/');
  const heaviest = topSetKg(parts);
  const weight = basis === 'bodyweight'
    ? words.workout.bodyweight
    : `${basis === 'bodyweight_plus' ? '+' : ''}${words.format.kg(heaviest)}`;
  return words.workout.entrySummary(sets.length, reps, weight);
}

/* ---------------------------------------------------------------- minutes */

/*
  Re-exported so the workout screen reads a session's volume from the same
  place as the rest of its arithmetic.
*/
export { volumeKg };
