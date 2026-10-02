/**
 * What both Today panels say about goals, shared so the two grids word it the
 * same way.
 */

/** Shown in edit mode on a past day, above each grid whose goals it locks. */
export const LOCKED_GOALS_NOTE =
  'A past day keeps the goals it had. What you logged can still be changed — to change a goal, open today or a later day.';

/** A goal as input text. No goal is an empty box, not "0" — they differ. */
export function targetToText(target: number | null): string {
  return target === null ? '' : String(target);
}
