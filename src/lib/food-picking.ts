/**
 * The order the food picker opens in.
 *
 * With a thousand foods, the one you want is almost never found by scrolling:
 * it is one you pinned, or one you ate yesterday. So those come first, and
 * the library follows in its own order for when you are browsing.
 */

interface MealLike {
  id: string;
  /** The day it was eaten — 'YYYY-MM-DD'. */
  entryDate: string;
  createdAt: string;
}

interface MealItemLike {
  mealId: string;
  foodId: string;
}

/**
 * Foods by when they were last eaten, newest first, each named once.
 *
 * By the day eaten, not the day logged: a meal filled in today for last week
 * was eaten last week, and putting it at the top would rank a food you have
 * not touched in days above this morning's breakfast. Meals on the same day
 * fall back to the order they were logged in.
 */
export function recentFoodIds(
  meals: readonly MealLike[],
  items: readonly MealItemLike[],
  limit: number,
): string[] {
  const newestFirst = [...meals].sort((a, b) =>
    b.entryDate.localeCompare(a.entryDate) || b.createdAt.localeCompare(a.createdAt));
  const itemsByMeal = new Map<string, string[]>();
  for (const item of items) {
    const list = itemsByMeal.get(item.mealId) ?? [];
    list.push(item.foodId);
    itemsByMeal.set(item.mealId, list);
  }

  const out: string[] = [];
  const seen = new Set<string>();
  for (const meal of newestFirst) {
    for (const foodId of itemsByMeal.get(meal.id) ?? []) {
      if (seen.has(foodId)) continue;
      seen.add(foodId);
      out.push(foodId);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

/**
 * Pinned first in the order they were pinned, then recent ones newest first,
 * then everything else in the list's own order. Each item appears once, and
 * an id that is not in the list is skipped.
 */
export function pickingOrder<T extends { id: string }>(
  items: readonly T[],
  pinnedIds: readonly string[],
  recentIds: readonly string[],
): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const out: T[] = [];
  const placed = new Set<string>();
  for (const id of [...pinnedIds, ...recentIds]) {
    const item = byId.get(id);
    if (!item || placed.has(id)) continue;
    placed.add(id);
    out.push(item);
  }
  for (const item of items) {
    if (!placed.has(item.id)) out.push(item);
  }
  return out;
}
