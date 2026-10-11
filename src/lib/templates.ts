import type { Exercise, WorkoutTemplate } from '@/types';

/**
 * How much of a template has to survive for the session to count as that
 * template having been done.
 *
 * Starting from a template and then changing your mind about three exercises
 * is a normal thing to do, and it is not the same as doing that template. The
 * line has to go somewhere; four fifths is where it goes.
 */
const TEMPLATE_CREDIT_RATIO = 0.8;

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

/**
 * What saving the template form changes in a template's exercises: the ones
 * no longer chosen come out, the newly chosen go in after the ones that stay.
 *
 * **The form owns the whole list**, so saving makes the stored list match it.
 * Appending the new ones and nothing else made removing an exercise in the
 * form do nothing at all, and saving without the stored list as the starting
 * point emptied the form and then ignored what was chosen in it.
 */
export function templateExerciseChanges(
  stored: readonly string[],
  chosen: readonly string[],
): { remove: string[]; add: string[] } {
  const keep = new Set(chosen);
  const have = new Set(stored);
  return {
    remove: stored.filter((id) => !keep.has(id)),
    add: [...keep].filter((id) => !have.has(id)),
  };
}

/**
 * What a template is found by in a search: its name, its description, and
 * the names of the exercises in it — you remember the one with the deadlifts
 * before you remember what you called it. An exercise no longer in the
 * library adds nothing.
 */
export function templateSearchText(
  template: Pick<WorkoutTemplate, 'name' | 'description' | 'exerciseIds'>,
  exercisesById: ReadonlyMap<string, Pick<Exercise, 'name'>>,
): string {
  return [
    template.name,
    template.description,
    ...template.exerciseIds.map((id) => exercisesById.get(id)?.name ?? ''),
  ].join(' ');
}
