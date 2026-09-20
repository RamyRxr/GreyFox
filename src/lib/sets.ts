/**
 * Turning a flat list of set rows back into sets.
 *
 * A set is `(setNumber)` under one exercise, and it may hold more than one
 * row: dropping the weight without racking the bar — `8 × 14 kg` straight into
 * `4 × 12 kg` — is one set containing two pieces of work. See `WorkoutSet`.
 *
 * **Almost nothing needs this.** Volume, top set, total reps and personal
 * records all read the flat list and stay correct without knowing a set was
 * split, because they sum or maximise over pieces of work and that is exactly
 * what the rows are. The two things that genuinely differ are *counting sets*
 * and *drawing one*, and those are the two functions here.
 *
 * Kept in `lib` rather than in the gym feature because the repository writes
 * through it and a feature module importing into the repository is how the
 * last round of require cycles started.
 */

/** The only field grouping needs. Rows and drafts both satisfy it. */
export interface PartOfSet {
  setNumber: number;
}

/**
 * The rows of one exercise, split into sets.
 *
 * Keyed on `setNumber` in first-seen order rather than by comparing each row
 * to the previous one, so a list that arrives out of order, or with a gap
 * where a blank set was dropped, still groups correctly instead of splitting
 * one set into two.
 */
export function groupSets<T extends PartOfSet>(parts: readonly T[]): T[][] {
  const bySet = new Map<number, T[]>();
  for (const part of parts) {
    const group = bySet.get(part.setNumber);
    if (group) group.push(part);
    else bySet.set(part.setNumber, [part]);
  }
  return [...bySet.values()];
}

/**
 * How many sets a flat list of rows represents.
 *
 * `parts.length` is the number this replaces everywhere it meant "sets", and
 * it was right only while every set had exactly one part. A three-set session
 * with two drops in it counts three here and counted five before.
 */
export function countSets(parts: readonly PartOfSet[]): number {
  return groupSets(parts).length;
}

/** Whether any set in the list was split — i.e. whether to say "drop" at all. */
export function hasDropSet(parts: readonly PartOfSet[]): boolean {
  return groupSets(parts).some((group) => group.length > 1);
}

/* ------------------------------------------------------ the set chart's axis */

/**
 * The y-axis of the set chart: every label a whole multiple of one step.
 *
 * **This used to be wrong, quietly.** The old version padded the heaviest set
 * by 10%, snapped *that* to a ladder, then cut the result into thirds — so a
 * best of 80 kg produced the labels 80 / 53 / 27 / 0, beside a comment
 * promising 20/40/60/80. Three arbitrary numbers are not a scale: the whole
 * reason to draw grid lines is so a bar can be read against them.
 *
 * Choosing the **step** first and multiplying up is what makes the labels land
 * where they claim. Four intervals rather than three, because a best of 8
 * then gives 2/4/6/8 instead of a scale that has to reach 10 to stay round.
 *
 * No headroom is added for the label above the tallest bar. That room is paid
 * for in pixels by the chart, and padding the scale as well is exactly what
 * pushed the figures off the ladder.
 *
 * Returned top-first, which is the order they are drawn in.
 */
export function setAxisTicks(best: number, lines: number = 5): number[] {
  const segments = Math.max(1, lines - 1);
  const step = best > 0 ? niceStep(best / segments) : 2;
  return Array.from({ length: lines }, (_, index) => step * (segments - index));
}

/**
 * The smallest number on the 1-2-2.5-5 decade ladder that is at least `rough`.
 *
 * Not the same ladder as `niceCeiling` in `trend-chart`, despite the family
 * resemblance. That one divides an axis of hours; this one is kilograms, and
 * these are the numbers plates come in.
 */
function niceStep(rough: number): number {
  const decade = 10 ** Math.floor(Math.log10(rough));
  for (const factor of [1, 2, 2.5, 5]) {
    if (factor * decade >= rough) return factor * decade;
  }
  return 10 * decade;
}
