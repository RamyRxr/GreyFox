import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';

import { db } from './client';
import { newEntity } from './entity';
import { LIBRARY_EXERCISES, LIBRARY_FOODS } from './library-data';
import { LIBRARY_FIELDS, type LibraryExercise } from './library-types';
import { LIBRARY_V1_EXERCISES, LIBRARY_V1_FOOD_NAMES } from './library-v1-names';
import {
  exerciseLinks, exerciseMedia, exercises, foodNutrition, foods, mealItems, muscleGroups,
  nutritionFields, pins, savedMealItems, settings, workoutDraft, workoutExercises,
  workoutTemplateExercises,
} from './schema';
import { libraryMediaName } from '@/lib/library-media';
import {
  nameKey, planLibraryImport, planLibraryRetirement, type LibraryRow,
} from '@/lib/library-import';
import { storeMuscles } from '@/lib/muscles';
import { dataPalette } from '@/theme';

/**
 * The version of the starting library this build ships.
 *
 * A phone whose `settings.library_version` is lower is given the library once,
 * at its next launch. Raise it only to give existing phones something new: the
 * import adds by name, so a raised version adds what a phone does not already
 * have.
 *
 * - **1** (2026-10-04): 1,000 foods from a USDA table, and 50 exercises.
 * - **2** (2026-10-12): 200 foods eaten in Algeria replace the 1,000.
 * - **3** (2026-10-13): 643 exercises, each with its pictures, its muscles and
 *   how to do it, replace the 50. Four groups come with them: Core, Full body,
 *   Stretching and Cardio.
 *
 * Moving a phone on takes back what the earlier version put there and nobody
 * used — see `EARLIER_LIBRARIES`.
 */
export const LIBRARY_VERSION = 3;

/** What one earlier version put on phones, by name. */
interface EarlierLibrary {
  foods: readonly string[];
  exercises: readonly string[];
}

const V1_EXERCISE_NAMES = LIBRARY_V1_EXERCISES.map(([name]) => name);

/**
 * What each earlier version put on phones — what moving a phone on from that
 * version may take back (`planLibraryRetirement`).
 *
 * A phone at version 2 still has the right foods, so only its 50 exercises are
 * candidates. A phone at version 0 never had any of it, so nothing is taken —
 * even a row of its own that shares a name with one of these.
 */
const EARLIER_LIBRARIES: Readonly<Record<number, EarlierLibrary>> = {
  1: { foods: LIBRARY_V1_FOOD_NAMES, exercises: V1_EXERCISE_NAMES },
  2: { foods: [], exercises: V1_EXERCISE_NAMES },
};

/** The library exercise each of the old 50 already is — "Deadlift" is "Barbell Deadlift". */
const LIBRARY_NAME_OF = new Map(
  LIBRARY_V1_EXERCISES.map(([name, libraryName]) => [nameKey(name), libraryName]),
);
const LIBRARY_EXERCISE_BY_NAME = new Map(
  LIBRARY_EXERCISES.map((exercise) => [nameKey(exercise.name), exercise]),
);

/**
 * Rows per insert, and ids per delete. SQLite caps the values one statement
 * may bind, and a whole library's values in one statement would pass it.
 */
const CHUNK = 200;

function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let at = 0; at < rows.length; at += CHUNK) out.push(rows.slice(at, at + CHUNK));
  return out;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Puts the starting library onto this phone, once per version — the foods and
 * exercises `scripts/make-library.mjs` builds from `db/`.
 *
 * Runs on every launch and returns at once if the phone already has this
 * version. A fresh install meets it straight after the first-run seed; a phone
 * that had the app before meets it on the launch after it updates.
 *
 * **It adds by name.** What to add is decided by `planLibraryImport`: a food or
 * exercise the phone already has is left alone, so someone who made their own
 * "Banana" keeps exactly that one. Fiber and Sugar are created if missing and
 * start hidden from Today, so Today keeps its four boxes.
 *
 * **It takes back only what an earlier library put there and nobody used** —
 * the same soft delete as the trash can — and a library exercise that *is*
 * used stays as it is, given the new pictures, muscles and how-to only where it
 * has none (`planLibraryRetirement`, `fillKeptExercises`). Nothing a person has
 * written is changed or removed.
 *
 * One transaction, with the version written inside it, so a launch killed
 * halfway leaves nothing behind and the next one simply tries again.
 *
 * Synchronous on purpose, like the seed: the sync driver's transaction takes a
 * sync callback, and an `async` one would commit before the inserts ran.
 */
export function runLibraryImport(): void {
  const [row] = db
    .select({ id: settings.id, version: settings.libraryVersion })
    .from(settings)
    .where(isNotNull(settings.seededAt))
    .limit(1)
    .all();

  // No settings row means the seed has not run, and it always runs first.
  if (!row || row.version >= LIBRARY_VERSION) return;
  const earlier = EARLIER_LIBRARIES[row.version] ?? { foods: [], exercises: [] };

  const fieldRows = db
    .select({ id: nutritionFields.id, name: nutritionFields.name, sortOrder: nutritionFields.sortOrder })
    .from(nutritionFields)
    .where(isNull(nutritionFields.deletedAt))
    .all();
  const groupRows = db
    .select({ id: muscleGroups.id, name: muscleGroups.name, sortOrder: muscleGroups.sortOrder })
    .from(muscleGroups)
    .where(isNull(muscleGroups.deletedAt))
    .all();
  const oldFoods = planOldFoods(earlier.foods);
  const oldExercises = planOldExercises(earlier.exercises);

  const plan = planLibraryImport({
    foodNames: LIBRARY_FOODS.map((food) => food[0]),
    exercises: LIBRARY_EXERCISES,
    fieldNames: LIBRARY_FIELDS.map((field) => field.name),
    existing: {
      foodNames: oldFoods.names,
      exerciseNames: oldExercises.names,
      fieldNames: fieldRows.map((field) => field.name),
      groupNames: groupRows.map((group) => group.name),
    },
  });

  /*
    One moment for the import, with each row a millisecond after the one
    before it.

    Foods and exercises are read back ordered by `created_at`, and hundreds
    of rows sharing one timestamp come back in whatever order SQLite's sort
    leaves ties in. A millisecond apart, they come back in the order the
    library lists them.
  */
  const base = Date.now();
  const at = (offset: number) => new Date(base + offset).toISOString();
  const now = at(0);

  db.transaction((tx) => {
    retire(tx, oldFoods.retire, oldExercises.retire, now);
    const columnFieldIds = writeFields(tx, fieldRows, plan.fields, now);
    writeFoods(tx, plan.foodIndexes, columnFieldIds, at);
    const groupIdByName = writeGroups(tx, groupRows, plan.groups, now);
    writeExercises(tx, plan.exerciseIndexes, groupIdByName, at);
    fillKeptExercises(tx, oldExercises.kept, now);

    tx.update(settings)
      .set({ libraryVersion: LIBRARY_VERSION, updatedAt: now })
      .where(isNotNull(settings.seededAt))
      .run();
  });
}

/* ------------------------------------------------------- the old library */

/**
 * The old library foods to take back, and the food names the phone keeps.
 *
 * What keeps one: being in any meal or saved meal — deleted ones too, since
 * their Undo or a restored backup could bring them back — or being pinned.
 */
function planOldFoods(previousNames: readonly string[]): { retire: string[]; names: string[] } {
  const rows = db
    .select({
      id: foods.id, name: foods.name, createdAt: foods.createdAt,
      updatedAt: foods.updatedAt, imageUri: foods.imageUri,
    })
    .from(foods)
    .where(isNull(foods.deletedAt))
    .all();
  const keepIds = new Set([
    ...db.select({ id: mealItems.foodId }).from(mealItems).all().map((item) => item.id),
    ...db.select({ id: savedMealItems.foodId }).from(savedMealItems).all().map((item) => item.id),
    ...pinnedIds('food'),
  ]);
  const { retire } = planLibraryRetirement({
    previousNames,
    rows: rows.map((food): LibraryRow => ({ ...food, personal: food.imageUri !== null })),
    keepIds,
  });
  const retiring = new Set(retire);
  // A food being taken back no longer holds its name: the new library may add it fresh.
  return { retire, names: rows.filter((food) => !retiring.has(food.id)).map((food) => food.name) };
}

/**
 * The old library exercises to take back, the ones kept, and the exercise names
 * the phone holds — counting a kept "Deadlift" as also holding "Barbell
 * Deadlift", so the library does not add the same exercise a second time.
 *
 * What keeps one: being in any workout or template — deleted ones too — or in
 * the workout in progress, or pinned. Photos, clips or links make it personal.
 */
function planOldExercises(previousNames: readonly string[]): {
  retire: string[]; kept: { id: string; name: string }[]; names: string[];
} {
  const rows = db
    .select({
      id: exercises.id, name: exercises.name,
      createdAt: exercises.createdAt, updatedAt: exercises.updatedAt,
    })
    .from(exercises)
    .where(isNull(exercises.deletedAt))
    .all();
  const withMedia = new Set([
    ...db.select({ id: exerciseMedia.exerciseId }).from(exerciseMedia)
      .where(isNull(exerciseMedia.deletedAt)).all().map((media) => media.id),
    ...db.select({ id: exerciseLinks.exerciseId }).from(exerciseLinks)
      .where(isNull(exerciseLinks.deletedAt)).all().map((link) => link.id),
  ]);
  // The workout in progress is stored as one JSON document; an id inside it is a use.
  const draft = db.select({ state: workoutDraft.state }).from(workoutDraft).all()
    .map((parked) => parked.state).join('\n');
  const keepIds = new Set([
    ...db.select({ id: workoutExercises.exerciseId }).from(workoutExercises).all().map((used) => used.id),
    ...db.select({ id: workoutTemplateExercises.exerciseId }).from(workoutTemplateExercises).all()
      .map((planned) => planned.id),
    ...pinnedIds('exercise'),
    ...rows.filter((exercise) => draft.includes(exercise.id)).map((exercise) => exercise.id),
  ]);

  const { retire, kept } = planLibraryRetirement({
    previousNames,
    rows: rows.map((exercise): LibraryRow => ({ ...exercise, personal: withMedia.has(exercise.id) })),
    keepIds,
  });
  const retiring = new Set(retire);
  const keptIds = new Set(kept);
  const live = rows.filter((exercise) => !retiring.has(exercise.id));
  const keptRows = live.filter((exercise) => keptIds.has(exercise.id));
  return {
    retire,
    kept: keptRows,
    names: [
      ...live.map((exercise) => exercise.name),
      ...keptRows.flatMap((exercise) => LIBRARY_NAME_OF.get(nameKey(exercise.name)) ?? []),
    ],
  };
}

function pinnedIds(kind: 'food' | 'exercise'): string[] {
  return db
    .select({ id: pins.itemId })
    .from(pins)
    .where(and(eq(pins.kind, kind), isNull(pins.deletedAt)))
    .all()
    .map((pin) => pin.id);
}

/** Takes back the old library rows — the same soft delete as the trash can. */
function retire(tx: Tx, foodIds: readonly string[], exerciseIds: readonly string[], now: string): void {
  for (const part of chunks(foodIds)) {
    tx.update(foods).set({ deletedAt: now, updatedAt: now }).where(inArray(foods.id, part)).run();
    tx.update(foodNutrition)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(inArray(foodNutrition.foodId, part), isNull(foodNutrition.deletedAt)))
      .run();
  }
  // A taken-back exercise had no media, links or uses — that is what let it go.
  for (const part of chunks(exerciseIds)) {
    tx.update(exercises).set({ deletedAt: now, updatedAt: now }).where(inArray(exercises.id, part)).run();
  }
}

/**
 * A kept old library exercise, given what the library knows about it where it
 * has nothing of its own: the pictures if it has no media at all, the how-to
 * if its description is empty, the equipment if blank, and its muscles. Its
 * name, group and measurement stay exactly as the person has them.
 */
function fillKeptExercises(tx: Tx, kept: readonly { id: string; name: string }[], now: string): void {
  for (const exercise of kept) {
    const libraryName = LIBRARY_NAME_OF.get(nameKey(exercise.name));
    const source = libraryName ? LIBRARY_EXERCISE_BY_NAME.get(nameKey(libraryName)) : undefined;
    if (!source) continue;

    const [current] = tx
      .select({ description: exercises.description, equipment: exercises.equipment })
      .from(exercises)
      .where(eq(exercises.id, exercise.id))
      .all();
    tx.update(exercises)
      .set({
        description: current?.description ? current.description : source.description,
        equipment: current?.equipment ? current.equipment : source.equipment,
        primaryMuscles: storeMuscles(source.primary),
        secondaryMuscles: storeMuscles(source.secondary),
        updatedAt: now,
      })
      .where(eq(exercises.id, exercise.id))
      .run();

    const hasMedia = tx
      .select({ id: exerciseMedia.id })
      .from(exerciseMedia)
      .where(and(eq(exerciseMedia.exerciseId, exercise.id), isNull(exerciseMedia.deletedAt)))
      .limit(1)
      .all().length > 0;
    if (!hasMedia) {
      for (const part of chunks(mediaRows(exercise.id, source, now))) {
        tx.insert(exerciseMedia).values(part).run();
      }
    }
  }
}

/* ------------------------------------------------------------ the new one */

/** Creates the fields the library needs; returns each value column's field id. */
function writeFields(
  tx: Tx,
  fieldRows: readonly { id: string; name: string; sortOrder: number }[],
  names: readonly string[],
  now: string,
): (string | undefined)[] {
  const fieldIdByName = new Map(fieldRows.map((field) => [nameKey(field.name), field.id]));
  let nextFieldOrder = Math.max(-1, ...fieldRows.map((field) => field.sortOrder)) + 1;
  for (const name of names) {
    const spec = LIBRARY_FIELDS.find((field) => field.name === name)!;
    const entity = newEntity(now);
    tx.insert(nutritionFields).values({
      ...entity,
      name: spec.name,
      unit: spec.unit,
      color: dataPalette[spec.paletteIndex],
      // A value nobody asked to see is not drawn anywhere until they do.
      showOnGraph: spec.showOnToday,
      showTargetOnGraph: spec.showOnToday,
      showOnToday: spec.showOnToday,
      sortOrder: nextFieldOrder++,
      archivedAt: null,
    }).run();
    fieldIdByName.set(nameKey(spec.name), entity.id);
  }
  return LIBRARY_FIELDS.map((field) => fieldIdByName.get(nameKey(field.name)));
}

function writeFoods(
  tx: Tx,
  indexes: readonly number[],
  columnFieldIds: readonly (string | undefined)[],
  at: (offset: number) => string,
): void {
  const now = at(0);
  const foodRows = indexes.map((index, order) => ({
    ...newEntity(at(order)),
    name: LIBRARY_FOODS[index][0],
    imageUri: null,
    note: null,
  }));
  const valueRows = indexes.flatMap((index, order) => {
    const [, ...values] = LIBRARY_FOODS[index];
    return LIBRARY_FIELDS.flatMap((_, column) => {
      const value = values[column];
      const fieldId = columnFieldIds[column];
      // No data is no row: a missing value and a measured 0 are different facts.
      if (value === null || fieldId === undefined) return [];
      return [{ ...newEntity(now), foodId: foodRows[order].id, fieldId, per100g: value }];
    });
  });
  for (const part of chunks(foodRows)) tx.insert(foods).values(part).run();
  for (const part of chunks(valueRows)) tx.insert(foodNutrition).values(part).run();
}

/** Creates the groups the new exercises need; returns every group's id by name. */
function writeGroups(
  tx: Tx,
  groupRows: readonly { id: string; name: string; sortOrder: number }[],
  names: readonly string[],
  now: string,
): Map<string, string> {
  const groupIdByName = new Map(groupRows.map((group) => [nameKey(group.name), group.id]));
  let nextGroupOrder = Math.max(-1, ...groupRows.map((group) => group.sortOrder)) + 1;
  for (const name of names) {
    const entity = newEntity(now);
    tx.insert(muscleGroups).values({ ...entity, name, sortOrder: nextGroupOrder++ }).run();
    groupIdByName.set(nameKey(name), entity.id);
  }
  return groupIdByName;
}

function writeExercises(
  tx: Tx,
  indexes: readonly number[],
  groupIdByName: ReadonlyMap<string, string>,
  at: (offset: number) => string,
): void {
  const now = at(0);
  const rows = indexes.map((index, order) => {
    const exercise = LIBRARY_EXERCISES[index];
    return {
      ...newEntity(at(order)),
      name: exercise.name,
      muscleGroupId: groupIdByName.get(nameKey(exercise.group))!,
      description: exercise.description || null,
      equipment: exercise.equipment,
      measurementKind: exercise.kind,
      archivedAt: null,
      primaryMuscles: storeMuscles(exercise.primary),
      secondaryMuscles: storeMuscles(exercise.secondary),
    };
  });
  const media = indexes.flatMap((index, order) => mediaRows(rows[order].id, LIBRARY_EXERCISES[index], now));
  for (const part of chunks(rows)) tx.insert(exercises).values(part).run();
  for (const part of chunks(media)) tx.insert(exerciseMedia).values(part).run();
}

/**
 * An exercise's pictures, as media rows that point at the pictures inside the
 * app (`library:` names) rather than files copied onto the phone.
 */
function mediaRows(exerciseId: string, exercise: LibraryExercise, now: string) {
  return exercise.images.map((key, sortOrder) => ({
    ...newEntity(now),
    exerciseId,
    kind: 'image',
    filename: libraryMediaName(key),
    sortOrder,
  }));
}
