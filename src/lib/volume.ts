import type { MeasurementKind, WorkoutSet } from '@/types';

/**
 * Training volume, in kilograms.
 *
 * `weightKg` means different things depending on how the exercise is measured:
 * the full load for `weight_reps`, and only the *added* plates for
 * `bodyweight_plus`. Bodyweight work therefore contributes nothing.
 *
 * That undercounts, and it is a deliberate choice: the alternative is folding
 * in a body weight that changes over time, which would need versioning to keep
 * history honest. Counting external load only is at least consistent, and the
 * label says "volume lifted" rather than implying total work done.
 */
export function volumeKg(sets: readonly WorkoutSet[], kind: MeasurementKind): number {
  if (kind === 'bodyweight') return 0;
  return sets.reduce((total, set) => total + set.reps * set.weightKg, 0);
}

/** The heaviest single set, used for the "best set" stat and history lines. */
export function topSetKg(sets: readonly WorkoutSet[]): number {
  return sets.reduce((best, set) => Math.max(best, set.weightKg), 0);
}
