/**
 * What the starting library adds to a phone, decided before anything is
 * written.
 *
 * The library — a thousand foods and fifty exercises — goes onto fresh
 * installs and, once, onto phones that already have the app. On those it has
 * to sit beside whatever the person already made: a food they called
 * "Banana" must not gain a second "Banana", and an exercise they deleted
 * must not be the reason a group they deleted comes back.
 *
 * So the decision is a pure function of names, tested on its own, and the
 * database code only carries it out. A wrong answer here is silent — two
 * bananas in a picker report nothing — which is exactly the kind of rule that
 * belongs somewhere it can be tested.
 *
 * Everything is matched by name, ignoring case and spacing, because names are
 * all a person's own rows and the library's rows have in common.
 */

/** A name as it is compared: trimmed, single-spaced, lower-case. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export interface ExistingLibrary {
  /** The phone's foods. Deleted ones excluded — the name is free again. */
  foodNames: readonly string[];
  /** The phone's exercises, archived ones included — archiving is a choice to keep. */
  exerciseNames: readonly string[];
  /** The phone's nutrition fields, archived ones included. */
  fieldNames: readonly string[];
  /** The phone's muscle groups. */
  groupNames: readonly string[];
}

export interface LibraryPlan {
  /** Positions in the library's food list to add, in library order. */
  foodIndexes: number[];
  /** Positions in the library's exercise list to add, in library order. */
  exerciseIndexes: number[];
  /** Fields to create, by the library's spelling, in library order. */
  fields: string[];
  /** Muscle groups to create, in the order the exercises first need them. */
  groups: string[];
}

/** The positions of `names` not already in `taken`, first of any repeat only. */
function newOnes(names: readonly string[], taken: readonly string[]): number[] {
  const seen = new Set(taken.map(nameKey));
  const out: number[] = [];
  names.forEach((name, index) => {
    const key = nameKey(name);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(index);
  });
  return out;
}

export function planLibraryImport({
  foodNames, exercises, fieldNames, existing,
}: {
  foodNames: readonly string[];
  exercises: readonly { name: string; group: string }[];
  fieldNames: readonly string[];
  existing: ExistingLibrary;
}): LibraryPlan {
  const exerciseIndexes = newOnes(exercises.map((exercise) => exercise.name), existing.exerciseNames);

  /*
    Groups come from the exercises being *added*, not from the whole library.
    One that is skipped because the phone already has it must not be the
    reason a group appears that nothing then goes into.
  */
  const neededGroups = exerciseIndexes.map((index) => exercises[index].group);
  const groupIndexes = newOnes(neededGroups, existing.groupNames);

  return {
    foodIndexes: newOnes(foodNames, existing.foodNames),
    exerciseIndexes,
    fields: newOnes(fieldNames, existing.fieldNames).map((index) => fieldNames[index]),
    groups: groupIndexes.map((index) => neededGroups[index]),
  };
}
