import { parseNumber } from './format';
import type { MealItem } from '@/types';

/**
 * A meal's foods while it is being composed — the pure half of the portion
 * editor, so it can be tested without loading a screen.
 */

/**
 * A portion while it is being typed.
 *
 * `grams` is a string, not a number, because a half-typed value is not one:
 * "" and "12." both have to survive a render, and coercing early makes the
 * cursor jump and the field fight the user.
 */
export interface Portion {
  foodId: string;
  grams: string;
}

/** The weight a new portion starts at — the basis the values are stored on. */
const DEFAULT_GRAMS = 100;

export const toPortions = (items: MealItem[]): Portion[] =>
  items.map((item) => ({ foodId: item.foodId, grams: String(item.grams) }));

/**
 * The portions after choosing foods in the picker.
 *
 * A food still chosen keeps the weight already typed for it — reopening the
 * picker to add a side must not reset the rice back to 100 g. A food newly
 * chosen starts at 100 g, after the ones already there; one no longer chosen
 * is dropped.
 */
export const choosePortions = (portions: Portion[], chosenIds: readonly string[]): Portion[] => [
  ...portions.filter((portion) => chosenIds.includes(portion.foodId)),
  ...chosenIds
    .filter((id) => !portions.some((portion) => portion.foodId === id))
    .map((foodId) => ({ foodId, grams: String(DEFAULT_GRAMS) })),
];

/** The portions that have a usable weight, as meal items. A half-typed weight is left out. */
export const toItems = (portions: Portion[]): MealItem[] =>
  portions
    .map((portion) => ({ foodId: portion.foodId, grams: parseNumber(portion.grams) }))
    .filter((item): item is MealItem => item.grams !== null);
