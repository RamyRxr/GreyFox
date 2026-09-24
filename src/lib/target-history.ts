import type { DateKey } from '@/types';

import { todayKey } from './streak';

/**
 * Goals that change over time without rewriting the past.
 *
 * ## Why a goal is a history and not a number
 *
 * A goal used to be one column on the category — `target_hours_per_day` — and
 * saving a new one overwrote it. So lowering Sleep from 8 h to 7 h on the 20th
 * did not just change the 20th onwards: it destroyed the 8, and every day
 * before the 20th was judged against 7 h from then on. No screen could show the
 * old goal because it no longer existed anywhere.
 *
 * A goal is a fact about a day, the same way a logged value is. So it is now
 * stored as a list of changes — "from this date, the goal is X" — and the goal
 * for any day is the most recent change on or before it. Setting a new goal
 * adds a change; it cannot reach backwards.
 *
 * Changes rather than a copy of the goal on every day, because a copy has to
 * be written for days nobody opens, and any day the copy missed would silently
 * have no goal at all.
 *
 * Everything here is pure, because a wrong goal is silent: a bar that reads
 * 6 / 7 instead of 6 / 8 looks exactly as plausible.
 */

/**
 * The start date given to goals that existed before goal history did.
 *
 * Their real history was overwritten in place and cannot be recovered, so the
 * honest statement is "this has been the goal for as long as we know". It sorts
 * before every real date, so it covers every past day and is replaced by the
 * first real change after it. Never shown to anyone.
 */
export const SINCE_ALWAYS: DateKey = '0000-01-01';

/** One change: from `effectiveFrom` onwards, the goal is `value`. */
export interface TargetChange {
  /** The first local calendar day this goal applies to. */
  effectiveFrom: DateKey;
  /** Null means "no goal from this day on" — which is not the same as zero. */
  value: number | null;
}

/** Changes per category or field id. An id with no changes has never had a goal. */
export type TargetHistory = Record<string, TargetChange[]>;

/**
 * The goal in effect on `date`.
 *
 * The latest change on or before the date. Null when there is none, or when
 * the latest one removed the goal.
 *
 * It scans rather than assuming the list is sorted: the lists are a handful of
 * rows, and an ordering assumption is exactly the kind of thing a later query
 * change breaks without anything failing.
 */
export function targetOn(
  changes: readonly TargetChange[] | undefined,
  date: DateKey,
): number | null {
  return latest(changes, (from) => from <= date)?.value ?? null;
}

/**
 * The goal in effect on the day before `date`.
 *
 * What a change starting on `date` would be replacing. When the two are the
 * same, the change says nothing — see `isRedundantChange`.
 */
export function targetBefore(
  changes: readonly TargetChange[] | undefined,
  date: DateKey,
): number | null {
  return latest(changes, (from) => from < date)?.value ?? null;
}

/**
 * Whether setting `value` from `from` would change nothing.
 *
 * True when the goal already in effect just before that day is the same value.
 * The repository removes the change at `from` instead of storing it: typing a
 * goal and then typing the old one back leaves no trace, rather than a row that
 * restates what was already true.
 */
export function isRedundantChange(
  changes: readonly TargetChange[] | undefined,
  from: DateKey,
  value: number | null,
): boolean {
  return targetBefore(changes, from) === value;
}

/**
 * Whether a goal may be changed on `date`.
 *
 * **Past days keep the goal they had.** Today and every later day can be
 * changed; a change applies from that day onward. Values logged on a past day
 * are still editable — it is only the goal that is locked, because the goal is
 * the thing a past day is measured against, and moving it after the fact is
 * rewriting how that day went.
 */
export function canChangeTargetOn(date: DateKey, today: DateKey = todayKey()): boolean {
  return date >= today;
}

/**
 * Every goal that applies across `dates`, added together.
 *
 * A week's goal is seven daily goals added up, and those seven no longer have
 * to be the same number: a goal changed on Wednesday counts the old value for
 * Monday and Tuesday and the new one after. Days with no goal count nothing.
 *
 * Null when no day in the range has a goal, which is different from a goal of
 * zero — the chart draws no line at all rather than a line along the floor.
 */
export function goalOver(
  changes: readonly TargetChange[] | undefined,
  dates: readonly DateKey[],
): number | null {
  let total = 0;
  let any = false;
  for (const date of dates) {
    const goal = targetOn(changes, date);
    if (goal === null) continue;
    total += goal;
    any = true;
  }
  return any ? total : null;
}

/**
 * Whether any change has ever set a goal, as opposed to only removing one.
 *
 * For the "show target on graph" switch: a category whose goal was removed
 * today still has last month's goal to draw on last month's chart.
 */
export function hasEverHadTarget(changes: readonly TargetChange[] | undefined): boolean {
  return (changes ?? []).some((change) => change.value !== null);
}

/** Groups rows from either goal table into a history keyed by owner id. */
export function groupTargetChanges(
  rows: readonly { ownerId: string; effectiveFrom: DateKey; value: number | null }[],
): TargetHistory {
  const history: TargetHistory = {};
  for (const row of rows) {
    (history[row.ownerId] ??= []).push({
      effectiveFrom: row.effectiveFrom,
      value: row.value,
    });
  }
  return history;
}

/** The latest change whose start date passes `include`, or undefined. */
function latest(
  changes: readonly TargetChange[] | undefined,
  include: (effectiveFrom: DateKey) => boolean,
): TargetChange | undefined {
  let found: TargetChange | undefined;
  for (const change of changes ?? []) {
    if (!include(change.effectiveFrom)) continue;
    if (found === undefined || change.effectiveFrom > found.effectiveFrom) found = change;
  }
  return found;
}
