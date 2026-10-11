import { isNotNull, isNull } from 'drizzle-orm';

import { db } from './client';
import { newEntity } from './entity';
import { LIBRARY_EXERCISES, LIBRARY_FOODS } from './library-data';
import { LIBRARY_FIELDS } from './library-types';
import {
  exercises, foodNutrition, foods, muscleGroups, nutritionFields, settings,
} from './schema';
import { nameKey, planLibraryImport } from '@/lib/library-import';
import { dataPalette } from '@/theme';

/**
 * The version of the starting library this build ships.
 *
 * A phone whose `settings.library_version` is lower is given the library once,
 * at its next launch. Raise it only to give existing phones something new: the
 * import adds by name, so a raised version adds what a phone does not already
 * have and touches nothing it does.
 */
export const LIBRARY_VERSION = 1;

/**
 * Rows per insert. SQLite caps the values one statement may bind, and a
 * thousand foods' values in one statement would pass it.
 */
const CHUNK = 200;

function chunks<T>(rows: T[]): T[][] {
  const out: T[][] = [];
  for (let at = 0; at < rows.length; at += CHUNK) out.push(rows.slice(at, at + CHUNK));
  return out;
}

/**
 * Puts the starting library onto this phone, once — the foods and exercises
 * built from the tables in `db/` by `scripts/make-library.mjs`.
 *
 * Runs on every launch and returns at once if the phone already has this
 * version. A fresh install meets it straight after the first-run seed; a phone
 * that had the app before meets it on the launch after it updates.
 *
 * **It only adds.** What to add is decided by `planLibraryImport`, by name:
 * a food or exercise the phone already has is left alone, so someone who made
 * their own "Banana" keeps exactly that one, and nothing a person has written
 * is ever changed or removed. Fiber and Sugar are created if missing and start
 * hidden from Today, so Today keeps its four boxes.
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
  const foodNames = db
    .select({ name: foods.name })
    .from(foods)
    .where(isNull(foods.deletedAt))
    .all()
    .map((food) => food.name);
  const exerciseNames = db
    .select({ name: exercises.name })
    .from(exercises)
    .where(isNull(exercises.deletedAt))
    .all()
    .map((exercise) => exercise.name);

  const plan = planLibraryImport({
    foodNames: LIBRARY_FOODS.map((food) => food[0]),
    exercises: LIBRARY_EXERCISES,
    fieldNames: LIBRARY_FIELDS.map((field) => field.name),
    existing: {
      foodNames,
      exerciseNames,
      fieldNames: fieldRows.map((field) => field.name),
      groupNames: groupRows.map((group) => group.name),
    },
  });

  /*
    One moment for the import, with each row a millisecond after the one
    before it.

    Foods and exercises are read back ordered by `created_at`, and a thousand
    rows sharing one timestamp come back in whatever order SQLite's sort
    leaves ties in. A millisecond apart, they come back in the order the
    library file lists them.
  */
  const base = Date.now();
  const at = (offset: number) => new Date(base + offset).toISOString();
  const now = at(0);

  db.transaction((tx) => {
    /* ------------------------------------------------------------ fields */
    const fieldIdByName = new Map(fieldRows.map((field) => [nameKey(field.name), field.id]));
    let nextFieldOrder = Math.max(-1, ...fieldRows.map((field) => field.sortOrder)) + 1;
    for (const name of plan.fields) {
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
    const columnFieldIds = LIBRARY_FIELDS.map((field) => fieldIdByName.get(nameKey(field.name)));

    /* ------------------------------------------------------------- foods */
    const foodRows = plan.foodIndexes.map((index, order) => ({
      ...newEntity(at(order)),
      name: LIBRARY_FOODS[index][0],
      imageUri: null,
      note: null,
    }));
    const valueRows = plan.foodIndexes.flatMap((index, order) => {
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

    /* --------------------------------------------------------- exercises */
    const groupIdByName = new Map(groupRows.map((group) => [nameKey(group.name), group.id]));
    let nextGroupOrder = Math.max(-1, ...groupRows.map((group) => group.sortOrder)) + 1;
    for (const name of plan.groups) {
      const entity = newEntity(now);
      tx.insert(muscleGroups).values({ ...entity, name, sortOrder: nextGroupOrder++ }).run();
      groupIdByName.set(nameKey(name), entity.id);
    }

    const exerciseRows = plan.exerciseIndexes.map((index, order) => {
      const exercise = LIBRARY_EXERCISES[index];
      return {
        ...newEntity(at(order)),
        name: exercise.name,
        muscleGroupId: groupIdByName.get(nameKey(exercise.group))!,
        description: null,
        equipment: exercise.equipment,
        measurementKind: exercise.kind,
        archivedAt: null,
      };
    });
    for (const part of chunks(exerciseRows)) tx.insert(exercises).values(part).run();

    tx.update(settings)
      .set({ libraryVersion: LIBRARY_VERSION, updatedAt: now })
      .where(isNotNull(settings.seededAt))
      .run();
  });
}
