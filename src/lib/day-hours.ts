import { HOURS_IN_DAY } from './targets';

/**
 * The day's logged hours, and whether a typed value still fits in 24 of them.
 *
 * `targets.ts` holds the same ceiling for *goals*. This is the ceiling for what
 * was actually done: hours logged against a day that add up to 26 are not a
 * busy day, they are a typing mistake, and every rollup built on that day —
 * the week's average, the month's total — inherits it silently.
 *
 * Pure, so it can be tested; the Today panel decides what to show when a value
 * is refused.
 */

/**
 * Decimal places a day's total is compared at.
 *
 * Hours are typed to a quarter or a tenth, but they are summed in binary
 * floating point, where 7.3 + 8.4 + 8.3 can come out a hair above 24. Rounding
 * the total first keeps a day that is exactly full from being refused by a
 * representation error nobody typed.
 */
const TOTAL_PRECISION = 6;

function roundTotal(value: number): number {
  const scale = 10 ** TOTAL_PRECISION;
  return Math.round(value * scale) / scale;
}

/**
 * The day's total if this category held `hours` instead of what it holds now.
 *
 * `entries` is every entry on the day, keyed by category — archived categories
 * included, because those hours still happened and still count in the
 * history. A cleared value counts as nothing.
 */
export function dayHoursWith(
  entries: Record<string, number>,
  categoryId: string,
  hours: number | null,
): number {
  let others = 0;
  for (const [id, logged] of Object.entries(entries)) {
    if (id !== categoryId) others += logged;
  }
  return roundTotal(others + (hours ?? 0));
}

/**
 * Whether typing `hours` for this category leaves the day within 24 hours.
 *
 * **A change that does not add time is always accepted** — clearing a value,
 * or lowering one. A day already saved over 24 (before this rule existed, or
 * restored from an old backup) has to be correctable one number at a time;
 * refusing every edit until the total was legal would lock the very days the
 * rule is about.
 */
export function entryFitsDay(
  entries: Record<string, number>,
  categoryId: string,
  hours: number | null,
): boolean {
  if (hours === null || hours <= (entries[categoryId] ?? 0)) return true;
  return dayHoursWith(entries, categoryId, hours) <= HOURS_IN_DAY;
}
