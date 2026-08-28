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

/** Just enough of a category to do the sums. */
interface Targeted {
  id: string;
  targetHoursPerDay: number | null;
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
    return sum + (category.targetHoursPerDay ?? 0);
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
