/** One line of cue text, and what stands before it in the list. */
export interface CuePoint {
  /** The step number the line was written with (`"3"` for `3. Brace…`), or `null` for a plain point. */
  step: string | null;
  text: string;
}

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
 *
 * A line that starts with its own number — `1. Lie on your side` — keeps the
 * number as its marker instead of gaining a dot in front of it as well. Steps
 * are an order, and "• 1." says it twice in two different ways.
 */
export function toPoints(description: string): CuePoint[] {
  return description
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const numbered = line.match(/^(\d{1,2})[.)]\s+(\S.*)$/);
      return numbered ? { step: numbered[1], text: numbered[2] } : { step: null, text: line };
    });
}
