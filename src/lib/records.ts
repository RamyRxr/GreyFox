import type { MeasurementKind } from '@/types';

/**
 * Personal records.
 *
 * A PR is derived by comparing against everything that came before it, never
 * stored — a stored "best" would go stale the first time an old set was
 * corrected downward, and nothing would notice.
 */

/** A set as "best" compares it: the reps done, and the load they were done at. */
export interface RankedSet {
  reps: number;
  /**
   * The load actually lifted: body weight included where the exercise
   * carries it, resolved against the weight on the set's own day. See `loadKg`.
   */
  loadKg: number;
}

/**
 * Whether `a` is a better set than `b` — the one rule every "best" in the app
 * follows: the flame on a library card, "Best ever" in the set logger, and the
 * badge in an exercise's history.
 *
 * - **Bodyweight: more reps.** The load is the body you carry, the same for
 *   every set of the day, so ranking by it named the day you weighed most as
 *   your best set of pull-ups — five reps at 84 kg over twelve at 82.
 * - **Everything else: the heavier load**, body weight included on a weighted
 *   dip, then more reps — 14 kg for twelve is a better set than 14 kg for one.
 *
 * A full tie is not "better" either way, so a caller walking sets newest
 * first keeps the most recent of two equal sets.
 *
 * There used to be three rules. The library ranked every exercise by load;
 * the set logger ranked by what was typed, ignoring body weight; the
 * exercise sheet took the heaviest load. For pull-ups and weighted dips they
 * named different sessions as the same best.
 */
export function isBetterSet(a: RankedSet, b: RankedSet, basis: MeasurementKind): boolean {
  const [first, second] = basis === 'bodyweight'
    ? [a.reps - b.reps, a.loadKg - b.loadKg]
    : [a.loadKg - b.loadKg, a.reps - b.reps];
  return first > 0 || (first === 0 && second > 0);
}

/** The best of `sets` by `isBetterSet`, or `null` when there are none. Earlier wins a tie. */
export function bestSet<T extends RankedSet>(
  sets: readonly T[],
  basis: MeasurementKind,
): T | null {
  let best: T | null = null;
  for (const set of sets) {
    if (best === null || isBetterSet(set, best, basis)) best = set;
  }
  return best;
}

/**
 * True when `weightKg` beats every set in `history`.
 *
 * Pass loads, not stored numbers, on both sides — see `RankedSet` — so a
 * weighted dip is a record when it is the heaviest thing actually lifted,
 * not merely the heaviest belt.
 */
export function isWeightRecord(
  weightKg: number,
  history: readonly { weightKg: number }[],
): boolean {
  if (weightKg <= 0) return false;
  return history.every((set) => set.weightKg < weightKg);
}
