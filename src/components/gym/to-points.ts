/**
 * Cue text, split into the points it was written as.
 *
 * The description was rendered as a paragraph, so four separate instructions
 * — each typed on its own line — arrived as a wall of prose you have to
 * parse mid-set. Splitting on the newlines the user already pressed needs no
 * new syntax and no editor: write a line, get a point.
 *
 * Blank lines are dropped rather than becoming empty bullets. Pressing
 * return twice is how people space prose, not how they mean to add a point.
 */
export function toPoints(description: string): string[] {
  return description
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
