import { and, eq, isNotNull, isNull } from 'drizzle-orm';

import type { DateKey, Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';
import { db } from '../client';
import { newEntity, stamp } from '../entity';
import {
  foodNutrition, foods, mealItems, mealValues, meals, nutritionFields,
  savedMealItems, savedMeals,
} from '../schema';

/**
 * Nutrition, as SQL.
 *
 * Bigger than hours because the domain is: fields, a food library, saved
 * recipes, and the meals actually eaten — eight tables rather than two.
 *
 * ## Why the read helpers return rows and the assembly happens in the hooks
 *
 * `Food`, `SavedMeal` and `Meal` are each stitched from a parent row and its
 * children. `useLiveQuery` takes one query and subscribes to **one** table, so
 * a single joined query would go stale the moment a child table changed
 * without its parent — edit a food's protein and the list would not notice.
 *
 * So each table is queried separately, each hook subscribes to each of them,
 * and the shapes are assembled in JavaScript. The child tables are small (a
 * few rows per parent) and the file is local, so this is cheaper than it
 * sounds and it is *correct*, which the join is not.
 *
 * ## Ordering
 *
 * `foods` and `saved_meals` have no `sort_order` — the in-memory store used
 * array position, which was insertion order. `created_at` is the same order
 * and survives a soft delete, so a restored food comes back where it was
 * rather than at the bottom, which is what the store needed its by-index undo
 * to achieve.
 */

/* ------------------------------------------------------------------ reads */

export function liveFieldsQuery() {
  return db
    .select()
    .from(nutritionFields)
    .where(and(isNull(nutritionFields.deletedAt), isNull(nutritionFields.archivedAt)))
    .orderBy(nutritionFields.sortOrder);
}

export function allFieldsQuery() {
  return db
    .select()
    .from(nutritionFields)
    .where(isNull(nutritionFields.deletedAt))
    .orderBy(nutritionFields.sortOrder);
}

export function archivedFieldsQuery() {
  return db
    .select()
    .from(nutritionFields)
    .where(and(isNull(nutritionFields.deletedAt), isNotNull(nutritionFields.archivedAt)))
    .orderBy(nutritionFields.sortOrder);
}

export function foodsQuery() {
  return db
    .select()
    .from(foods)
    .where(isNull(foods.deletedAt))
    .orderBy(foods.createdAt);
}

export function foodNutritionQuery() {
  return db
    .select({
      foodId: foodNutrition.foodId,
      fieldId: foodNutrition.fieldId,
      per100g: foodNutrition.per100g,
    })
    .from(foodNutrition)
    .where(isNull(foodNutrition.deletedAt));
}

export function savedMealsQuery() {
  return db
    .select()
    .from(savedMeals)
    .where(isNull(savedMeals.deletedAt))
    .orderBy(savedMeals.createdAt);
}

export function savedMealItemsQuery() {
  return db
    .select({
      savedMealId: savedMealItems.savedMealId,
      foodId: savedMealItems.foodId,
      grams: savedMealItems.grams,
      sortOrder: savedMealItems.sortOrder,
    })
    .from(savedMealItems)
    .where(isNull(savedMealItems.deletedAt))
    .orderBy(savedMealItems.sortOrder);
}

export function mealsQuery() {
  return db
    .select()
    .from(meals)
    .where(isNull(meals.deletedAt))
    .orderBy(meals.createdAt);
}

export function mealItemsQuery() {
  return db
    .select({ mealId: mealItems.mealId, foodId: mealItems.foodId, grams: mealItems.grams })
    .from(mealItems)
    .where(isNull(mealItems.deletedAt));
}

export function mealValuesQuery() {
  return db
    .select({ mealId: mealValues.mealId, fieldId: mealValues.fieldId, value: mealValues.value })
    .from(mealValues)
    .where(isNull(mealValues.deletedAt));
}

/* -------------------------------------------------------------- assembly */

type PerFoodRow = { foodId: string; fieldId: string; per100g: number };
type SavedItemRow = { savedMealId: string; foodId: string; grams: number; sortOrder: number };
type MealItemRow = { mealId: string; foodId: string; grams: number };
type MealValueRow = { mealId: string; fieldId: string; value: number };

export function assembleFoods(
  rows: { id: string; name: string; imageUri: string | null; note: string | null }[],
  nutrition: PerFoodRow[],
): Food[] {
  const byFood = new Map<string, Record<string, number>>();
  for (const row of nutrition) {
    const per100g = byFood.get(row.foodId) ?? {};
    per100g[row.fieldId] = row.per100g;
    byFood.set(row.foodId, per100g);
  }
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    imageUri: row.imageUri,
    // `note` is optional on the type and null in the column; an absent note and
    // an empty one are the same thing to every screen that reads it.
    note: row.note ?? undefined,
    per100g: byFood.get(row.id) ?? {},
  }));
}

export function assembleSavedMeals(
  rows: { id: string; name: string }[],
  items: SavedItemRow[],
): SavedMeal[] {
  const byMeal = new Map<string, MealItem[]>();
  for (const row of items) {
    const list = byMeal.get(row.savedMealId) ?? [];
    list.push({ foodId: row.foodId, grams: row.grams });
    byMeal.set(row.savedMealId, list);
  }
  return rows.map((row) => ({ id: row.id, name: row.name, items: byMeal.get(row.id) ?? [] }));
}

export function assembleMeals(
  rows: { id: string; entryDate: string; name: string; description: string }[],
  items: MealItemRow[],
  values: MealValueRow[],
): Record<DateKey, Meal[]> {
  const itemsByMeal = new Map<string, MealItem[]>();
  for (const row of items) {
    const list = itemsByMeal.get(row.mealId) ?? [];
    list.push({ foodId: row.foodId, grams: row.grams });
    itemsByMeal.set(row.mealId, list);
  }

  const valuesByMeal = new Map<string, Record<string, number>>();
  for (const row of values) {
    const map = valuesByMeal.get(row.mealId) ?? {};
    map[row.fieldId] = row.value;
    valuesByMeal.set(row.mealId, map);
  }

  const byDate: Record<DateKey, Meal[]> = {};
  for (const row of rows) {
    (byDate[row.entryDate] ??= []).push({
      id: row.id,
      name: row.name,
      description: row.description,
      values: valuesByMeal.get(row.id) ?? {},
      items: itemsByMeal.get(row.id) ?? [],
    });
  }
  return byDate;
}

/* --------------------------------------------------------- field writes */

export function addNutritionField(
  name: string,
  unit: string,
  color: string,
  dailyTarget: number | null = null,
): string {
  const now = stamp();
  const entity = newEntity(now);

  const existing = allFieldsQuery().all();
  const sortOrder = existing.length > 0 ? existing[existing.length - 1].sortOrder + 1 : 0;

  db.insert(nutritionFields)
    .values({
      ...entity,
      name,
      unit,
      color,
      showOnGraph: true,
      showTargetOnGraph: true,
      dailyTarget,
      sortOrder,
      archivedAt: null,
    })
    .run();

  return entity.id;
}

export function updateNutritionField(
  id: string,
  patch: Partial<Pick<NutritionField, 'name' | 'unit' | 'color' | 'dailyTarget'>>,
): void {
  db.update(nutritionFields)
    .set({ ...patch, updatedAt: stamp() })
    .where(eq(nutritionFields.id, id))
    .run();
}

export function setNutritionFieldOnGraph(id: string, showOnGraph: boolean): void {
  db.update(nutritionFields)
    .set({ showOnGraph, updatedAt: stamp() })
    .where(eq(nutritionFields.id, id))
    .run();
}

export function setNutritionFieldTargetOnGraph(id: string, showTargetOnGraph: boolean): void {
  db.update(nutritionFields)
    .set({ showTargetOnGraph, updatedAt: stamp() })
    .where(eq(nutritionFields.id, id))
    .run();
}

/** Master switches. They write every field rather than storing a global flag. */
export function setAllNutritionFieldsOnGraph(showOnGraph: boolean): void {
  db.update(nutritionFields)
    .set({ showOnGraph, updatedAt: stamp() })
    .where(isNull(nutritionFields.deletedAt))
    .run();
}

export function setAllNutritionTargetsOnGraph(showTargetOnGraph: boolean): void {
  db.update(nutritionFields)
    .set({ showTargetOnGraph, updatedAt: stamp() })
    .where(isNull(nutritionFields.deletedAt))
    .run();
}

export function archiveNutritionField(id: string): void {
  const now = stamp();
  db.update(nutritionFields)
    .set({ archivedAt: now, updatedAt: now })
    .where(eq(nutritionFields.id, id))
    .run();
}

export function restoreNutritionField(id: string): void {
  db.update(nutritionFields)
    .set({ archivedAt: null, updatedAt: stamp() })
    .where(eq(nutritionFields.id, id))
    .run();
}

export function restoreAllNutritionFields(): void {
  db.update(nutritionFields)
    .set({ archivedAt: null, updatedAt: stamp() })
    .where(and(isNull(nutritionFields.deletedAt), isNotNull(nutritionFields.archivedAt)))
    .run();
}

/* ---------------------------------------------------------- food writes */

/**
 * Replaces a food's per-100 g rows with exactly the set given.
 *
 * Children are soft-deleted and re-inserted rather than diffed. Tombstones
 * therefore accumulate one generation per edit, which is acceptable here —
 * a food's values are corrected occasionally, not typed daily — and it keeps
 * the write obviously correct rather than clever.
 */
function writeFoodNutrition(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  foodId: string,
  per100g: Record<string, number>,
  now: string,
): void {
  tx.update(foodNutrition)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(foodNutrition.foodId, foodId), isNull(foodNutrition.deletedAt)))
    .run();

  const rows = Object.entries(per100g).map(([fieldId, value]) => ({
    ...newEntity(now),
    foodId,
    fieldId,
    per100g: value,
  }));
  if (rows.length > 0) tx.insert(foodNutrition).values(rows).run();
}

export function addFood(
  name: string,
  per100g: Record<string, number>,
  imageUri: string | null,
  note?: string,
): string {
  const now = stamp();
  const entity = newEntity(now);
  db.transaction((tx) => {
    tx.insert(foods).values({ ...entity, name, imageUri, note: note ?? null }).run();
    writeFoodNutrition(tx, entity.id, per100g, now);
  });
  return entity.id;
}

export function updateFood(
  id: string,
  name: string,
  per100g: Record<string, number>,
  imageUri: string | null,
  note?: string,
): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(foods)
      .set({ name, imageUri, note: note ?? null, updatedAt: now })
      .where(eq(foods.id, id))
      .run();
    writeFoodNutrition(tx, id, per100g, now);
  });
}

/**
 * Soft-deletes a food. Its values go with it, and both come back together.
 *
 * Deleting is instant and undoable rather than guarded by a confirm dialog: a
 * prompt costs a tap on every deliberate delete to prevent an accidental one,
 * and an undo costs nothing until you need it.
 */
export function removeFood(id: string): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(foods).set({ deletedAt: now, updatedAt: now }).where(eq(foods.id, id)).run();
    tx.update(foodNutrition)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(foodNutrition.foodId, id), isNull(foodNutrition.deletedAt)))
      .run();
  });
}

/**
 * Undo for `removeFood`.
 *
 * Takes an id rather than the food and its old array index, which is what the
 * in-memory version needed to put it back in place. Rows have no array
 * position: the list is ordered by `created_at`, so clearing the tombstone
 * returns it to exactly where it was.
 *
 * The `deleted_at` stamp written by `removeFood` is what identifies the rows to
 * revive, so an unrelated older tombstone is not resurrected alongside them.
 */
export function restoreFood(id: string): void {
  const now = stamp();
  const food = db
    .select({ deletedAt: foods.deletedAt })
    .from(foods)
    .where(eq(foods.id, id))
    .limit(1)
    .all();
  if (food.length === 0 || food[0].deletedAt === null) return;
  const deletedAt = food[0].deletedAt;

  db.transaction((tx) => {
    tx.update(foods).set({ deletedAt: null, updatedAt: now }).where(eq(foods.id, id)).run();
    tx.update(foodNutrition)
      .set({ deletedAt: null, updatedAt: now })
      .where(and(eq(foodNutrition.foodId, id), eq(foodNutrition.deletedAt, deletedAt)))
      .run();
  });
}

/* ---------------------------------------------------- saved meal writes */

function writeSavedMealItems(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  savedMealId: string,
  items: MealItem[],
  now: string,
): void {
  tx.update(savedMealItems)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(savedMealItems.savedMealId, savedMealId), isNull(savedMealItems.deletedAt)))
    .run();

  const rows = items.map((item, index) => ({
    ...newEntity(now),
    savedMealId,
    foodId: item.foodId,
    grams: item.grams,
    sortOrder: index,
  }));
  if (rows.length > 0) tx.insert(savedMealItems).values(rows).run();
}

/**
 * A recipe is foods and weights. Its totals are never written down — they are
 * recomputed from the food library each time it is used, so fixing a food's
 * values fixes every recipe containing it.
 */
export function addSavedMeal(name: string, items: MealItem[]): string {
  const now = stamp();
  const entity = newEntity(now);
  db.transaction((tx) => {
    tx.insert(savedMeals).values({ ...entity, name }).run();
    writeSavedMealItems(tx, entity.id, items, now);
  });
  return entity.id;
}

export function updateSavedMeal(id: string, name: string, items: MealItem[]): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(savedMeals).set({ name, updatedAt: now }).where(eq(savedMeals.id, id)).run();
    writeSavedMealItems(tx, id, items, now);
  });
}

export function removeSavedMeal(id: string): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(savedMeals)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(savedMeals.id, id))
      .run();
    tx.update(savedMealItems)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(savedMealItems.savedMealId, id), isNull(savedMealItems.deletedAt)))
      .run();
  });
}

/** The same undo as `restoreFood`, for a recipe. */
export function restoreSavedMeal(id: string): void {
  const now = stamp();
  const meal = db
    .select({ deletedAt: savedMeals.deletedAt })
    .from(savedMeals)
    .where(eq(savedMeals.id, id))
    .limit(1)
    .all();
  if (meal.length === 0 || meal[0].deletedAt === null) return;
  const deletedAt = meal[0].deletedAt;

  db.transaction((tx) => {
    tx.update(savedMeals)
      .set({ deletedAt: null, updatedAt: now })
      .where(eq(savedMeals.id, id))
      .run();
    tx.update(savedMealItems)
      .set({ deletedAt: null, updatedAt: now })
      .where(and(eq(savedMealItems.savedMealId, id), eq(savedMealItems.deletedAt, deletedAt)))
      .run();
  });
}

/* ---------------------------------------------------------- meal writes */

function writeMealChildren(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  mealId: string,
  values: Record<string, number>,
  items: MealItem[],
  now: string,
): void {
  tx.update(mealValues)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(mealValues.mealId, mealId), isNull(mealValues.deletedAt)))
    .run();
  tx.update(mealItems)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(mealItems.mealId, mealId), isNull(mealItems.deletedAt)))
    .run();

  const valueRows = Object.entries(values).map(([fieldId, value]) => ({
    ...newEntity(now),
    mealId,
    fieldId,
    value,
  }));
  if (valueRows.length > 0) tx.insert(mealValues).values(valueRows).run();

  const itemRows = items.map((item) => ({
    ...newEntity(now),
    mealId,
    foodId: item.foodId,
    grams: item.grams,
  }));
  if (itemRows.length > 0) tx.insert(mealItems).values(itemRows).run();
}

/**
 * Logs a meal: what it was called, what was in it, and what it came to.
 *
 * The values are stored rather than derived — see the note on `meal_values` in
 * the schema. A meal eaten out has values and no items at all, and a figure
 * corrected by hand must survive.
 *
 * The items are a *copy* of whatever recipe they came from, not a reference to
 * it: a day already logged must not change because the recipe was edited
 * afterwards.
 */
export function addMeal(
  date: DateKey,
  name: string,
  description: string,
  values: Record<string, number>,
  items: MealItem[],
): string {
  const now = stamp();
  const entity = newEntity(now);
  db.transaction((tx) => {
    tx.insert(meals).values({ ...entity, entryDate: date, name, description }).run();
    writeMealChildren(tx, entity.id, values, items, now);
  });
  return entity.id;
}

export function updateMeal(
  id: string,
  name: string,
  description: string,
  values: Record<string, number>,
  items: MealItem[],
): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(meals).set({ name, description, updatedAt: now }).where(eq(meals.id, id)).run();
    writeMealChildren(tx, id, values, items, now);
  });
}

export function removeMeal(id: string): void {
  const now = stamp();
  db.transaction((tx) => {
    tx.update(meals).set({ deletedAt: now, updatedAt: now }).where(eq(meals.id, id)).run();
    tx.update(mealValues)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(mealValues.mealId, id), isNull(mealValues.deletedAt)))
      .run();
    tx.update(mealItems)
      .set({ deletedAt: now, updatedAt: now })
      .where(and(eq(mealItems.mealId, id), isNull(mealItems.deletedAt)))
      .run();
  });
}

/* -------------------------------------------------------------- snapshot */

/**
 * The fields, for the Discard that edit mode on Today needs.
 *
 * Only the fields — edit mode on the nutrition panel changes names, units,
 * colours, targets and archive state, and never touches a logged meal.
 */
export function readNutritionSnapshot(): NutritionField[] {
  return allFieldsQuery().all();
}

export function restoreNutritionSnapshot(fields: NutritionField[]): void {
  db.transaction((tx) => {
    tx.delete(nutritionFields).run();
    if (fields.length > 0) tx.insert(nutritionFields).values(fields).run();
  });
}
