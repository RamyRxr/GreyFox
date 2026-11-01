/**
 * What both Today panels say about goals, shared so the two grids word it the
 * same way.
 */

/** A goal as input text. No goal is an empty box, not "0" — they differ. */
export function targetToText(target: number | null): string {
  return target === null ? '' : String(target);
}
