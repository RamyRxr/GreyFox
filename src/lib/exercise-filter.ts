/**
 * Narrowing an exercise list to one muscle group.
 *
 * Pure, so the picker's two rules are written once and tested: which groups
 * are worth offering, and what a choice that no longer exists falls back to.
 */

/** What "no group chosen" is called, as a key beside the group ids. */
export const ALL_GROUPS = 'all';

interface Grouped {
  muscleGroupId: string;
}

interface Group {
  id: string;
  name: string;
}

/**
 * The groups that have something in `exercises`, in the groups' own order.
 *
 * **Only groups with something to show.** Offering a group that would empty
 * the list is offering a dead end — and in the workout picker every exercise
 * already in today's session is left out, so a group can run dry as the day
 * fills up. The order is the one the user arranged in Gym settings, not
 * alphabetical, because that is the order they look for things in.
 */
export function groupsWithExercises<G extends Group>(groups: readonly G[], exercises: readonly Grouped[]): G[] {
  const present = new Set(exercises.map((exercise) => exercise.muscleGroupId));
  return groups.filter((group) => present.has(group.id));
}

/**
 * The choice actually in force.
 *
 * A group can stop being offered while it is still the one chosen — its last
 * exercise archived, or the group deleted, from inside the same window. A
 * stale choice would filter to nothing and still read as a group on the
 * button; falling back to all keeps what is shown and what is said in step.
 */
export function effectiveGroup(chosen: string, offered: readonly Group[]): string {
  return chosen !== ALL_GROUPS && offered.some((group) => group.id === chosen) ? chosen : ALL_GROUPS;
}

/** The exercises in one group, or all of them, keeping their order. */
export function filterByGroup<E extends Grouped>(exercises: readonly E[], group: string): E[] {
  return group === ALL_GROUPS
    ? [...exercises]
    : exercises.filter((exercise) => exercise.muscleGroupId === group);
}
