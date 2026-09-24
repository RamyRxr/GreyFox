import type { DateKey } from '@/types';

import { targetOn, type TargetHistory } from './target-history';

/**
 * The daily target budget.
 *
 * Targets are hours per day, and a day has 24 of them. That ceiling is not a
 * nicety — a set of targets adding up to 30 is not ambitious, it is arithmetic
 * that cannot be satisfied, and a progress bar built on it can never fill. The
 * limit is enforced where targets are edited so it is impossible to save an
 * impossible day.
 *
 * Pure functions, deliberately: this is the kind of arithmetic that is wrong
 * silently, so it belongs somewhere it can be reasoned about and tested rather
 * than inline in a form handler.
 */

export const HOURS_IN_DAY = 24;

/**
 * One category's goal on one day — just enough to do the sums.
 *
 * Not a category: a category no longer carries a goal, because its goal
 * depends on which day you ask about. See `targetsOn` for how a day's list is
 * built, and `lib/target-history.ts` for why.
 */
export interface Targeted {
  id: string;
  hours: number | null;
}

/**
 * What one category is about to become, while a form is open.
 *
 * The category being edited has to be excluded from the running total and its
 * *draft* value counted instead, or the editor would double-count the value it
 * is in the middle of changing.
 */
export interface TargetDraft {
  id: string;
  hours: number | null;
}

/** Hours already spoken for, counting the draft in place of its saved value. */
export function totalTargetHours(
  categories: Targeted[],
  draft?: TargetDraft,
): number {
  const saved = categories.reduce((sum, category) => {
    if (draft && category.id === draft.id) return sum;
    return sum + (category.hours ?? 0);
  }, 0);
  return saved + (draft?.hours ?? 0);
}

/** Hours left in the day. Never negative — see `fitsInDay` for the check. */
export function freeTargetHours(
  categories: Targeted[],
  draft?: TargetDraft,
): number {
  return Math.max(0, HOURS_IN_DAY - totalTargetHours(categories, draft));
}

/**
 * Whether a draft target still fits.
 *
 * Separate from `freeTargetHours` because that one clamps at zero, so it
 * cannot tell "exactly full" from "eight hours over" — and those need
 * different answers when deciding whether to allow a save.
 */
export function fitsInDay(categories: Targeted[], draft: TargetDraft): boolean {
  return totalTargetHours(categories, draft) <= HOURS_IN_DAY;
}

/** The most this category could be set to without breaking the day. */
export function maxTargetFor(categories: Targeted[], id: string): number {
  return Math.max(0, HOURS_IN_DAY - totalTargetHours(categories, { id, hours: 0 }));
}

/* --------------------------------------------------------- over time */

/**
 * A goal change on its way in: this category, this many hours, from this day.
 */
export interface DatedTargetDraft {
  id: string;
  from: DateKey;
  hours: number | null;
}

/** Every category's goal on one date, in the shape the single-day checks take. */
export function targetsOn(
  categoryIds: readonly string[],
  history: TargetHistory,
  date: DateKey,
): Targeted[] {
  return categoryIds.map((id) => ({ id, hours: targetOn(history[id], date) }));
}

/**
 * The days a change from `from` could break the budget on.
 *
 * A change covers `from` up to this category's own next change, if one is
 * scheduled — a later change keeps its own value. Across that span the other
 * categories' goals only move where one of *their* changes starts, and goals
 * are constant in between, so checking those start days (and `from` itself)
 * checks every day in the span.
 *
 * Checking only the day being edited is the bug this exists to prevent. Set
 * Dev to 10 h from October 1, then raise Sleep to 16 h from today: today fits,
 * October 1 does not, and nothing would have said so until that morning.
 */
function daysToCheck(
  categoryIds: readonly string[],
  history: TargetHistory,
  id: string,
  from: DateKey,
): DateKey[] {
  const until = (history[id] ?? [])
    .map((change) => change.effectiveFrom)
    .filter((start) => start > from)
    .sort()[0];

  const days = new Set<DateKey>([from]);
  for (const other of categoryIds) {
    if (other === id) continue;
    for (const change of history[other] ?? []) {
      const start = change.effectiveFrom;
      if (start > from && (until === undefined || start < until)) days.add(start);
    }
  }
  return [...days].sort();
}

/**
 * Whether a goal change fits the day on every day it covers.
 *
 * `categoryIds` is the categories competing for the day — the live ones. An
 * archived category is not on Today and is not aiming at anything.
 */
export function fitsFrom(
  categoryIds: readonly string[],
  history: TargetHistory,
  draft: DatedTargetDraft,
): boolean {
  return daysToCheck(categoryIds, history, draft.id, draft.from).every((date) =>
    fitsInDay(targetsOn(categoryIds, history, date), { id: draft.id, hours: draft.hours }),
  );
}

/**
 * The most this category could be set to from `from` without breaking any
 * day the change covers. The tightest day decides.
 */
export function maxTargetFrom(
  categoryIds: readonly string[],
  history: TargetHistory,
  id: string,
  from: DateKey,
): number {
  return Math.min(
    ...daysToCheck(categoryIds, history, id, from).map((date) =>
      maxTargetFor(targetsOn(categoryIds, history, date), id),
    ),
  );
}

/**
 * An id no category has — a UUID is never empty. Stands in for a category
 * that does not exist yet, so the checks above can ask about it.
 */
const NEW_CATEGORY = '';

/**
 * The most a category created now could aim at.
 *
 * A new category's goal starts today (see `addHourCategory`), whichever day
 * the screen was showing when it was added, and it has no later change of its
 * own — so it covers today and every day after, including any day another
 * category's scheduled change starts. The tightest of those decides.
 *
 * This is the check the add dialog was missing entirely: it saved whatever
 * was typed, so a new category could take the day past 24 hours and every
 * bar after it could never fill.
 */
export function maxTargetForNew(
  categoryIds: readonly string[],
  history: TargetHistory,
  today: DateKey,
): number {
  return maxTargetFrom(categoryIds, history, NEW_CATEGORY, today);
}
