/**
 * What the starting library adds to a phone — and, when a new library replaces
 * an old one, what it takes back — decided before anything is written.
 *
 * The library — two hundred foods and fifty exercises — goes onto fresh
 * installs and, once per version, onto phones that already have the app. On those it has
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

/** A food on the phone, as `planLibraryRetirement` needs to see it. */
export interface PhoneFood {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  imageUri: string | null;
}

/**
 * How far apart one import's foods can be. It writes them in one transaction,
 * a millisecond apart, so even a thousand of them span about a second.
 */
const IMPORT_SPAN_MS = 5_000;

/**
 * The foods an earlier library put on this phone that the person never made
 * their own — the ones a new library takes back. Ids, in no order.
 *
 * A food is taken back only when **all** of these hold:
 *
 * - **The earlier library shipped its name** (`previousNames`).
 * - **The library's import wrote it, not the person.** The import writes every
 *   food within a few seconds, so a food with a library name made at any other
 *   time — someone's own "Banana" from before the library — is theirs.
 * - **It was never touched since**: `updated_at` is still `created_at`, and it
 *   has no photo.
 * - **Nothing keeps it** (`keepIds`): not logged in a meal, not in a saved
 *   meal, not pinned. Taking back a food someone ate would break their history.
 *
 * Wrong in the other direction is silent too — a hundred foods nobody wanted,
 * still in the picker — but it costs nothing; wrong in this direction deletes
 * something a person chose. So every doubt keeps the food.
 */
export function planLibraryRetirement({ previousNames, foods, keepIds }: {
  previousNames: readonly string[];
  foods: readonly PhoneFood[];
  keepIds: ReadonlySet<string>;
}): string[] {
  const shipped = new Set(previousNames.map(nameKey));
  const candidates = foods.filter((food) => shipped.has(nameKey(food.name)));
  const window = importWindow(candidates.map((food) => Date.parse(food.createdAt)));
  if (!window) return [];

  return candidates
    .filter((food) => {
      const at = Date.parse(food.createdAt);
      return at >= window.from && at <= window.to
        && food.updatedAt === food.createdAt
        && food.imageUri === null
        && !keepIds.has(food.id);
    })
    .map((food) => food.id);
}

/** The `IMPORT_SPAN_MS` stretch holding the most of `times`: where the import wrote. */
function importWindow(times: readonly number[]): { from: number; to: number } | null {
  const sorted = times.filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length === 0) return null;

  let from = sorted[0];
  let most = 0;
  let start = 0;
  for (let end = 0; end < sorted.length; end += 1) {
    while (sorted[end] - sorted[start] > IMPORT_SPAN_MS) start += 1;
    if (end - start + 1 > most) {
      most = end - start + 1;
      from = sorted[start];
    }
  }
  return { from, to: from + IMPORT_SPAN_MS };
}
