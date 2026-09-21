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
 * **That guess used to move, and it was the bug behind "my past days show
 * the new weight".** With exactly one weigh-in on record, the earliest
 * reading *is* the one being edited, so every date before it inherited
 * whatever was typed last: change 82 to 81 today and last Tuesday's session
 * silently rescored itself. The guess is now anchored to the earliest
 * reading's own date — before that date there is no answer, and `weightAt`
 * is the function that says so. Callers that must have a number for
 * arithmetic still get the old behaviour here; callers that are *showing* a
 * weight to a human use `weightAt` and show nothing when it is null.
 *
 * Returns 0 when there are no weigh-ins at all, which is what makes
 * bodyweight volume behave exactly as it did before any of this existed.
 */
export function weightOn(log: readonly BodyWeightLog[], date: string): number {
  return weightAt(log, date) ?? log[0]?.kg ?? 0;
}

/**
 * What you weighed on a day, or **null when the log cannot say**.
 *
 * The honest version of `weightOn`, and the one every display uses. A date
 * before your first weigh-in has no weight — the app did not know you yet —
 * and printing the earliest reading there states a measurement that was
 * never taken, on a screen whose whole job is to report what was.
 *
 * `weightOn` keeps the guess because volume has to be a number and zero is
 * worse. A card has no such obligation: it can say nothing.
 */
export function weightAt(log: readonly BodyWeightLog[], date: string): number | null {
  let onOrBefore: number | null = null;
  for (const entry of log) {
    // The log arrives oldest first — see `bodyWeightsQuery`.
    if (entry.entryDate > date) break;
    onOrBefore = entry.kg;
  }
  return onOrBefore;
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
  return sets.reduce((total, set) => total + set.reps * loadKg(set, kind, bodyweightKg), 0);
}

/**
 * What one set actually moved, in kilograms.
 *
 * **The number stored is not always the number lifted**, and every screen that
 * printed `weightKg` straight out got that wrong for two of the three
 * measurement kinds. A pull-up stores zero — there is no weight to type — so
 * the session log read `12 × 0`, which says the set moved nothing. A weighted
 * dip stores only the belt, so it read `8 × 20` for a set that moved you plus
 * twenty.
 *
 * Extracted from `volumeKg`, which has always done this correctly inside
 * itself. That was the whole problem: the rule existed, in one place, where
 * only the arithmetic could reach it — so the totals were right and every
 * figure a human actually read was wrong.
 */
export function loadKg(
  set: SetLoad,
  kind: MeasurementKind,
  bodyweightKg: number = 0,
): number {
  if (kind === 'bodyweight') return bodyweightKg;
  if (kind === 'bodyweight_plus') return bodyweightKg + set.weightKg;
  return set.weightKg;
}

/** The heaviest single set, used for the "best set" stat and history lines. */
export function topSetKg(sets: readonly SetLoad[]): number {
  return sets.reduce((best, set) => Math.max(best, set.weightKg), 0);
}
