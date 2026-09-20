import type { MeasurementKind } from '@/types';

/**
 * The two numbers a set is worth anything by.
 *
 * Narrower than `WorkoutSet` on purpose. The arithmetic never reads an id or
 * a timestamp, and asking for a whole row meant a caller holding a finished
 * session's sets — which carry only these two — had to cast to get in.
 */
export interface SetLoad {
  reps: number;
  weightKg: number;
}

/** One weigh-in. The shape `bodyWeightsQuery` returns, oldest first. */
export interface BodyWeightLog {
  entryDate: string;
  kg: number;
}

/**
 * What you weighed on a given day, as far as the log knows.
 *
 * The most recent weigh-in **on or before** that date — not the latest one
 * overall, which is the whole reason the weights are dated. Scoring a session
 * from March against today's reading would rewrite its volume every time you
 * step on the scales, and a chart whose past moves is worse than no chart.
 *
 * A session older than the first weigh-in is scored against that first
 * reading. It is a guess, but it is the only one available and it beats
 * zero — starting to record your weight today should not retroactively make
 * every push-up you have ever logged worth nothing.
 *
 * Returns 0 when there are no weigh-ins at all, which is what makes
 * bodyweight volume behave exactly as it did before any of this existed.
 */
export function weightOn(log: readonly BodyWeightLog[], date: string): number {
  if (log.length === 0) return 0;

  let onOrBefore: number | null = null;
  for (const entry of log) {
    if (entry.entryDate > date) break;
    onOrBefore = entry.kg;
  }

  return onOrBefore ?? log[0].kg;
}

/**
 * Training volume, in kilograms.
 *
 * `weightKg` means different things depending on how the exercise is
 * measured, so the arithmetic does too:
 *
 * - `weight_reps` — the number logged is the whole load. `reps x weight`.
 * - `bodyweight` — nothing is logged but reps, and the load is you.
 * - `bodyweight_plus` — the number is what was *added*, so the load is you
 *   plus it.
 *
 * **This used to count bodyweight work as zero**, on the argument that
 * folding in a weight which changes over time needs versioning to keep
 * history honest. The argument was right and the conclusion is now out of
 * date: the weights *are* versioned — one row per day, and `weightOn` reads
 * the one in force on the session's own date — so the objection is paid for
 * and the undercount is not.
 *
 * `bodyweightKg` defaults to zero, which reproduces the old behaviour exactly
 * for any caller that has nothing to pass: a body weight nobody has recorded
 * cannot be guessed at, and counting it as zero at least keeps the number
 * consistent with itself.
 */
export function volumeKg(
  sets: readonly SetLoad[],
  kind: MeasurementKind,
  bodyweightKg: number = 0,
): number {
  const loadOf = (set: SetLoad) => {
    if (kind === 'bodyweight') return bodyweightKg;
    if (kind === 'bodyweight_plus') return bodyweightKg + set.weightKg;
    return set.weightKg;
  };
  return sets.reduce((total, set) => total + set.reps * loadOf(set), 0);
}

/** The heaviest single set, used for the "best set" stat and history lines. */
export function topSetKg(sets: readonly SetLoad[]): number {
  return sets.reduce((best, set) => Math.max(best, set.weightKg), 0);
}
