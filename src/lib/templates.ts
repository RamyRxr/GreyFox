/**
 * How much of a template has to survive for the session to count as that
 * template having been done.
 *
 * Starting from a template and then changing your mind about three exercises
 * is a normal thing to do, and it is not the same as doing that template. The
 * line has to go somewhere; four fifths is where it goes.
 */
export const TEMPLATE_CREDIT_RATIO = 0.8;

/**
 * Whether a finished session counts as a run of the template it started from.
 *
 * **Measured against the template, not against the session.** Adding
 * exercises does not dilute the ratio — a push day plus two extra sets of
 * curls is still a push day — but removing them does, because what is being
 * asked is "did you do this template", and a template you have taken a
 * quarter out of is a different session wearing its name.
 *
 * This is what "times done" counts, so getting it wrong is a number that
 * quietly drifts: credit every session and the count measures how often you
 * opened the template, not how often you followed it.
 */
export function templateWasFollowed(
  templateExerciseIds: readonly string[],
  performedExerciseIds: readonly string[],
): boolean {
  // A template with nothing in it cannot be followed or departed from.
  if (templateExerciseIds.length === 0) return false;

  const performed = new Set(performedExerciseIds);
  const kept = templateExerciseIds.filter((id) => performed.has(id)).length;
  return kept / templateExerciseIds.length >= TEMPLATE_CREDIT_RATIO;
}
