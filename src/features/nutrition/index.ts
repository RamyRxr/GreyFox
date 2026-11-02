import { useCallback, useContext, useEffect, useMemo } from 'react';
import { Alert } from 'react-native';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as foodImages from '@/db/repositories/food-images';
import * as nutrition from '@/db/repositories/nutrition';
import { useStrings } from '@/i18n';
import { withBuiltInNames } from '@/i18n/built-in';
import { currentStrings } from '@/i18n/current';
import {
  findMealClash, groupTargetChanges, planImage, recentFoodIds, round1, todayKey, type MealClash,
  type TargetHistory,
} from '@/lib';
import { categoryColors } from '@/theme';
import type { DateKey, Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';
import { FoodsContext } from './foods-provider';

export { FoodsProvider } from './foods-provider';

/**
 * The nutrition domain, as screens see it.
 *
 * Reads SQLite through `useLiveQuery` — see the note on `useRows` in
 * `db/live.ts` for the three ways that hook is silent when it goes wrong.
 *
 * ## Why several hooks subscribe to more than one table
 *
 * A `Food` is a row in `foods` plus its rows in `food_nutrition`; a `Meal` is a
 * row in `meals` plus its items and its values. `useLiveQuery` listens to one
 * table only, so each of those gets its own subscription and the shape is
 * assembled here. Editing a food's protein therefore refreshes the list, which
 * a single joined query would not do.
 */

/* ----------------------------------------------------------------- fields */

/**
 * Fields as shown: a built-in one still named "Protein" reads "Protéines" in
 * French, one the user named reads as written. See `withBuiltInNames`.
 */
function useShown(rows: NutritionField[]): NutritionField[] {
  const { language } = useStrings();
  return useMemo(() => withBuiltInNames(language, 'nutritionField', rows), [language, rows]);
}

/** Live fields, in sort order. Archived ones are hidden from entry screens. */
export function useNutritionFields(): NutritionField[] {
  return useShown(useRows(nutrition.liveFieldsQuery()));
}

/** Every field including archived — for Settings and for historical charts. */
function useAllNutritionFields(): NutritionField[] {
  return useShown(useRows(nutrition.allFieldsQuery()));
}

export function useArchivedNutritionFields(): NutritionField[] {
  return useShown(useRows(nutrition.archivedFieldsQuery()));
}

/* ------------------------------------------------------------------ foods */

/**
 * The saved food library, with each food's per-100 g values attached.
 *
 * Read from `FoodsProvider`, which loads it once for the whole app — see the
 * note there for why this no longer runs its own queries.
 */
export function useFoods(): Food[] {
  const foods = useContext(FoodsContext);
  if (foods === null) {
    // i18n-ignore — a wiring mistake for the developer, never shown to anyone using the app.
    throw new Error('useFoods needs a FoodsProvider above it — it is mounted in app/_layout.tsx.');
  }
  return foods;
}

/** How many recently eaten foods the picker lifts to the top, after the pinned ones. */
const RECENT_FOODS = 12;

/**
 * The foods eaten most recently, newest first, by id — see `recentFoodIds`.
 *
 * Read from the meals and their items rather than from `useAllMeals`, which
 * also totals every meal: the picker needs which foods, not what they came to.
 */
export function useRecentFoodIds(limit: number = RECENT_FOODS): string[] {
  const meals = useRows(nutrition.mealsQuery());
  const items = useRows(nutrition.mealItemsQuery());
  return useMemo(() => recentFoodIds(meals, items, limit), [meals, items, limit]);
}

/**
 * The photo a food form ends up with, as the name the database keeps.
 *
 * The form holds a URI: the stored copy's, one just picked, or none. A picked
 * one is copied in here, before the row is written. If that copy fails the
 * food is still saved — with `fallback`, its previous photo — and you are
 * told, rather than losing everything typed into the form over a photo.
 */
function keepImage(uri: string | null, fallback: string | null): string | null {
  const plan = planImage(uri, foodImages.foodImageFolderUri());
  if (plan.kind === 'none') return null;
  if (plan.kind === 'stored') return plan.name;
  try {
    return foodImages.storeFoodImage(plan.source);
  } catch (cause) {
    // Read now, not at import: the language is whatever the app speaks at this moment.
    const words = currentStrings().food.photo;
    Alert.alert(
      words.notSaved,
      `${fallback ? words.keptPrevious : words.savedWithout} `
        + (cause instanceof Error ? cause.message : String(cause)),
    );
    return fallback;
  }
}

function addFood(
  name: string, per100g: Record<string, number>, imageUri: string | null, note?: string,
): string {
  return nutrition.addFood(name, per100g, keepImage(imageUri, null), note);
}

function updateFood(
  id: string, name: string, per100g: Record<string, number>, imageUri: string | null, note?: string,
): void {
  nutrition.updateFood(id, name, per100g, keepImage(imageUri, foodImages.foodImageName(id)), note);
}

export function useFoodActions() {
  return useMemo(
    () => ({
      addFood,
      updateFood: guard(updateFood),
      removeFood: guard(nutrition.removeFood),
      restoreFood: guard(nutrition.restoreFood),
    }),
    [],
  );
}

/* ------------------------------------------------------------ saved meals */

/** The saved recipes: a name, and the foods and weights that make each up. */
export function useSavedMeals(): SavedMeal[] {
  const rows = useRows(nutrition.savedMealsQuery());
  const items = useRows(nutrition.savedMealItemsQuery());
  return useMemo(() => nutrition.assembleSavedMeals(rows, items), [rows, items]);
}

export function useSavedMealActions() {
  const saved = useSavedMeals();

  return useMemo(
    () => ({
      /**
       * Saves a recipe, unless the library already has it.
       *
       * **The check is here, not in the form.** Nothing was checking at all,
       * so pressing Save twice — or saving the same plate under a second
       * name — quietly produced two library rows that are the same meal, and
       * every later reading of "how often do I eat this" was split between
       * them. Enforcing it at the seam means every surface that can save a
       * recipe is covered, including ones not written yet.
       *
       * **It returns the clash rather than announcing it.** It used to fire
       * an `Alert` from here, which decided the presentation as well as the
       * rule — so the form could not show the collision where it happened,
       * on the name field, and no test could assert a refusal without
       * mocking a native dialog. `guard` alerts for a reason that does not
       * apply here: it fires on failures nobody can act on, and a duplicate
       * meal is entirely actionable.
       *
       * Null means it was written. See `findMealClash`.
       */
      addSavedMeal: (name: string, items: MealItem[]): MealClash | null => {
        const clash = findMealClash(saved, name, items);
        if (clash) return clash;
        nutrition.addSavedMeal(name, items);
        return null;
      },
      updateSavedMeal: (id: string, name: string, items: MealItem[]): MealClash | null => {
        // `id` is ignored by the clash check, so renaming a meal without
        // touching its ingredients is not refused as a duplicate of itself.
        const clash = findMealClash(saved, name, items, id);
        if (clash) return clash;
        guard(nutrition.updateSavedMeal)(id, name, items);
        return null;
      },
      removeSavedMeal: guard(nutrition.removeSavedMeal),
      restoreSavedMeal: guard(nutrition.restoreSavedMeal),
    }),
    [saved],
  );
}

/* ------------------------------------------------------------------ meals */

/**
 * Every logged day's meals: date -> meals.
 *
 * The raw map, for the Home tab's period rollups — the same reasoning as
 * `useAllHourEntries`. A period decides for itself which dates it covers, so
 * filtering here would mean rebuilding it on every render.
 */
export function useAllMeals(): Record<DateKey, Meal[]> {
  const rows = useRows(nutrition.mealsQuery());
  const items = useRows(nutrition.mealItemsQuery());
  const foods = useFoods();

  return useMemo(() => {
    const byDate = nutrition.assembleMeals(rows, items);
    // Built once for every meal below, rather than once per meal.
    const byId = foodsById(foods);
    const out: Record<DateKey, Meal[]> = {};
    for (const [date, meals] of Object.entries(byDate)) {
      // Totals are computed here, never stored. Correcting a food's values
      // corrects every meal that contains it — which is the whole reason a
      // meal keeps its items rather than its numbers.
      out[date] = meals.map((meal) => ({
        ...meal,
        values: totalsForItems(meal.items, byId),
      }));
    }
    return out;
  }, [rows, items, foods]);
}

/**
 * Every value logged with no meal behind it: date -> field -> value.
 *
 * The other half of every day's total, for the screens that read many days
 * at once — Graphs and the CSV export. Read per day, Today uses
 * `useNutritionTotals`, which adds the same two halves.
 */
export function useAllNutritionEntries(): Record<DateKey, Record<string, number>> {
  const rows = useRows(nutrition.allEntriesQuery());
  return useMemo(() => {
    const byDate: Record<DateKey, Record<string, number>> = {};
    for (const row of rows) (byDate[row.entryDate] ??= {})[row.fieldId] = row.value;
    return byDate;
  }, [rows]);
}

/** Values logged straight against a day, with no meal behind them. */
function useNutritionEntries(date: DateKey = todayKey()): Record<string, number> {
  const rows = useRows(nutrition.entriesForDateQuery(date), [date]);
  return useMemo(() => {
    const byField: Record<string, number> = {};
    for (const row of rows) byField[row.fieldId] = row.value;
    return byField;
  }, [rows]);
}

export function useMeals(date: DateKey = todayKey()): Meal[] {
  const byDate = useAllMeals();
  return useMemo(() => byDate[date] ?? [], [byDate, date]);
}

/**
 * The day's totals: its meals **plus** anything logged on its own.
 *
 * Both halves are what `docs/data-model.md` always described — "a day's totals
 * are the sum of its meals plus these". The second half went unused for months
 * while "Add a value" faked a meal with no food in it instead.
 *
 * Derived rather than stored, for the usual reason: a stored total goes stale
 * the first time a meal is corrected, and nothing reports it.
 */
export function useNutritionTotals(date: DateKey = todayKey()): Record<string, number> {
  const meals = useMeals(date);
  const direct = useNutritionEntries(date);

  return useMemo(() => {
    const totals: Record<string, number> = { ...direct };
    for (const meal of meals) {
      for (const [fieldId, value] of Object.entries(meal.values)) {
        totals[fieldId] = (totals[fieldId] ?? 0) + value;
      }
    }
    return totals;
  }, [meals, direct]);
}

export function useMealActions() {
  return useMemo(
    () => ({
      addMeal: nutrition.addMeal,
      updateMeal: guard(nutrition.updateMeal),
      removeMeal: guard(nutrition.removeMeal),
    }),
    [],
  );
}

/* ---------------------------------------------------------- field writes */

/**
 * Adds a field and returns its id.
 *
 * The id comes back because the food form creates a field mid-edit and has to
 * tick it on for the food being typed. Without it the form could only guess —
 * "the last one in the list" — which is wrong the moment anything else writes
 * in between.
 *
 * Colour is optional because one caller adds a bare field: an omitted colour
 * cycles the palette by position, which is what the in-memory store did.
 */
export function useAddNutritionField() {
  const fields = useAllNutritionFields();
  return useCallback(
    (name: string, unit: string, color?: string, target: number | null = null) =>
      nutrition.addNutritionField(
        name,
        unit,
        color ?? categoryColors[fields.length % categoryColors.length],
        target,
      ),
    [fields.length],
  );
}

export function useUpdateNutritionField() {
  return guard(nutrition.updateNutritionField);
}

/**
 * Every field's goal history. Read one day's with
 * `targetOn(history[fieldId], date)` — see `useHourTargets`.
 */
export function useNutritionTargets(): TargetHistory {
  const data = useRows(nutrition.fieldTargetsQuery());
  return useMemo(
    () => groupTargetChanges(data.map((row) => ({ ...row, ownerId: row.fieldId }))),
    [data],
  );
}

/** Sets a goal from a day onward. Refuses a past day — see `setNutritionTarget`. */
export function useSetNutritionTarget() {
  return guard(nutrition.setNutritionTarget);
}

export function useSetNutritionFieldOnGraph() {
  return guard(nutrition.setNutritionFieldOnGraph);
}

/** Shows or hides a value's cell on the Today panel. See the repository note. */
export function useSetNutritionFieldOnToday() {
  return guard(nutrition.setNutritionFieldOnToday);
}

export function useSetNutritionFieldTargetOnGraph() {
  return guard(nutrition.setNutritionFieldTargetOnGraph);
}

export function useSetAllNutritionFieldsOnGraph() {
  return guard(nutrition.setAllNutritionFieldsOnGraph);
}

export function useSetAllNutritionTargetsOnGraph() {
  return guard(nutrition.setAllNutritionTargetsOnGraph);
}

export function useArchiveNutritionField() {
  return guard(nutrition.archiveNutritionField);
}

export function useRestoreAllNutritionFields() {
  return guard(nutrition.restoreAllNutritionFields);
}

export function useRestoreNutritionField() {
  return guard(nutrition.restoreNutritionField);
}

/** Reads the fields, for the Discard that edit mode on Today needs. */
export function useReadNutritionSnapshot() {
  return nutrition.readNutritionSnapshot;
}

export function useRestoreNutritionSnapshot() {
  return guard(nutrition.restoreNutritionSnapshot);
}

/* ------------------------------------------------------------ arithmetic */

/**
 * Scales a food's per-100 g values to an actual portion.
 *
 * The whole point of storing per 100 g: one saved entry serves every portion,
 * and the arithmetic happens here once rather than in the user's head daily.
 * Only the fields the food actually carries are scaled, so a food with no fat
 * figure contributes nothing to fat rather than contributing a zero.
 */
function scaleFood(food: Food, grams: number): Record<string, number> {
  const factor = grams / 100;
  const out: Record<string, number> = {};
  for (const [fieldId, per100] of Object.entries(food.per100g)) {
    out[fieldId] = round1(per100 * factor);
  }
  return out;
}

/** The library keyed by id — see `totalsForItems`. */
function foodsById(foods: readonly Food[]): Map<string, Food> {
  return new Map(foods.map((food) => [food.id, food]));
}

/**
 * What a list of foods-and-weights adds up to.
 *
 * This is the one place the sum is computed — the meals sheet, the recipe
 * editor and the saved-meal list all call it. Three copies of this loop is
 * three places for the totals to disagree with each other.
 *
 * An item whose food has since been deleted is skipped rather than counted as
 * zero, which keeps a missing ingredient visible instead of silently shrinking
 * the meal.
 *
 * **Foods are looked up by id, not searched for.** This found each item's food
 * by scanning the library, which was nothing at twenty foods and is a
 * thousand comparisons per item at a thousand — times every item of every
 * meal ever logged, each time the meals were totalled. Pass a `Map` when
 * totalling many meals against one library, so it is built once; a list is
 * turned into one here.
 */
export function totalsForItems(
  items: readonly MealItem[],
  foods: readonly Food[] | ReadonlyMap<string, Food>,
): Record<string, number> {
  const byId = foods instanceof Map ? foods : foodsById(foods as readonly Food[]);
  const totals: Record<string, number> = {};
  for (const item of items) {
    const food = byId.get(item.foodId);
    if (!food) continue;
    for (const [fieldId, value] of Object.entries(scaleFood(food, item.grams))) {
      totals[fieldId] = round1((totals[fieldId] ?? 0) + value);
    }
  }
  return totals;
}

/**
 * Food photos saved before the app kept its own copy, copied in now — while
 * the picker's temporary files they point at may still be there.
 *
 * After the gate rather than in it, the same as cardio recovery: a photo that
 * cannot be copied is not a reason to keep anyone out of their data. Said,
 * though, not swallowed.
 */
export function useFoodImageAdoption(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    try {
      foodImages.adoptLegacyFoodImages();
    } catch (error) {
      Alert.alert(
        currentStrings().food.photo.notMoved,
        error instanceof Error ? error.message : String(error),
      );
    }
  }, [ready]);
}
