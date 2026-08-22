/**
 * Comparisons against a previous value.
 *
 * The app collects a lot of "versus last time" information — heavier sets,
 * longer runs, more hours — and before this it appeared only as hand-written
 * copy in a couple of places. One shape, computed once, is what lets the same
 * chip appear on Today, the stats screens and the set logger without each of
 * them inventing its own wording.
 */

export type DeltaDirection = 'up' | 'down' | 'flat';

export interface Delta {
  direction: DeltaDirection;
  /** Absolute change, already signed away — the direction carries the sign. */
  amount: number;
  /** Percentage change, or null when the previous value was zero. */
  percent: number | null;
}

export function delta(current: number, previous: number): Delta {
  const amount = current - previous;
  const direction: DeltaDirection = amount > 0 ? 'up' : amount < 0 ? 'down' : 'flat';
  return {
    direction,
    amount: Math.abs(amount),
    percent: previous === 0 ? null : (amount / previous) * 100,
  };
}

/**
 * Whether an increase is a good thing.
 *
 * More hours slept is good; more time to run the same 5 km is not. Rendering
 * green for "up" everywhere would praise a slower run, so every delta has to
 * say which way is better.
 */
export type Polarity = 'higher-is-better' | 'lower-is-better' | 'neutral';

export function isImprovement(direction: DeltaDirection, polarity: Polarity): boolean | null {
  if (direction === 'flat' || polarity === 'neutral') return null;
  return polarity === 'higher-is-better' ? direction === 'up' : direction === 'down';
}
