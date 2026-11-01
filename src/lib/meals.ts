import type { MealItem, SavedMeal } from '@/types';

/** Why a meal cannot be saved: something already in the library matches it. */
export type MealClash =
  | { reason: 'name'; existing: SavedMeal }
  | { reason: 'contents'; existing: SavedMeal };

/**
 * Whether two ingredient lists describe the same meal.
 *
 * **Order does not matter and duplicates are folded.** Rice then chicken is
 * the same plate as chicken then rice, and a recipe listing rice twice at 50g
 * is the same plate as one listing it once at 100g — so both sides are
 * reduced to a total per food before being compared. Comparing the arrays
 * as written would let either of those through as "different".
 *
 * Weights are compared to the nearest tenth of a gram. They are `REAL`
 * columns and arrive from arithmetic on portion sizes, so two plates that are
 * the same meal can differ in the fifteenth decimal place; a strict equality
 * check would call those distinct and let the duplicate through.
 */
export function sameMealContents(a: readonly MealItem[], b: readonly MealItem[]): boolean {
  const total = (items: readonly MealItem[]) => {
    const out = new Map<string, number>();
    for (const item of items) out.set(item.foodId, (out.get(item.foodId) ?? 0) + item.grams);
    return out;
  };

  const left = total(a);
  const right = total(b);
  if (left.size !== right.size) return false;
  if (left.size === 0) return false; // Two empty meals are not "the same meal".

  for (const [foodId, grams] of left) {
    const other = right.get(foodId);
    if (other === undefined) return false;
    if (Math.round(grams * 10) !== Math.round(other * 10)) return false;
  }
  return true;
}

/**
 * The saved meal that stops this one being saved, or null if there is none.
 *
 * Two different rules, because a library can be spoiled two different ways.
 * **A name that is already taken** makes the list unreadable — two rows
 * saying "Chicken and rice" and no way to tell which is which. **Contents
 * that already exist** make it dishonest: whatever the second one is called,
 * it is the same plate, and saving it means every future count of "how often
 * do I eat this" is split across two rows.
 *
 * Names are matched case-insensitively and trimmed, because "Chicken Rice"
 * and "chicken rice " are the same name to everyone except a database.
 *
 * `ignoreId` is for editing: a meal is allowed to clash with itself, or
 * renaming one without touching its ingredients would be refused as a
 * duplicate of the thing being renamed.
 */
export function findMealClash(
  saved: readonly SavedMeal[],
  name: string,
  items: readonly MealItem[],
  ignoreId?: string,
): MealClash | null {
  const wanted = name.trim().toLowerCase();

  for (const meal of saved) {
    if (meal.id === ignoreId) continue;
    if (meal.name.trim().toLowerCase() === wanted) return { reason: 'name', existing: meal };
  }

  for (const meal of saved) {
    if (meal.id === ignoreId) continue;
    if (sameMealContents(meal.items, items)) return { reason: 'contents', existing: meal };
  }

  return null;
}

/**
 * The two sentences a refusal can be, in one language — `food.clash` in the
 * app's dictionary. Each takes the clashing meal's name, so every language
 * puts it where its own sentence needs it.
 */
export interface MealClashWords {
  nameTaken: (name: string) => string;
  sameContents: (name: string) => string;
}

/**
 * What to tell someone whose meal was refused.
 *
 * The words are passed in rather than written here, so this stays pure and
 * speaks whichever language the screen does — the screen hands it
 * `useStrings().food.clash`.
 */
export function describeMealClash(clash: MealClash, words: MealClashWords): string {
  return clash.reason === 'name'
    ? words.nameTaken(clash.existing.name)
    : words.sameContents(clash.existing.name);
}
