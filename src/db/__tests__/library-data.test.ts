import { LIBRARY_EXERCISES, LIBRARY_FOODS } from '../library-data';
import { LIBRARY_FIELDS } from '../library-types';
import { nameKey } from '@/lib/library-import';

/**
 * The starting library, as generated from the tables in `db/`.
 *
 * `scripts/make-library.mjs` already refuses a malformed table; this guards
 * the output it wrote, so a hand edit to the generated file — or a generator
 * change — cannot ship a food the app would choke on.
 */

const MEASUREMENT_KINDS = ['weight_reps', 'bodyweight', 'bodyweight_plus'];
/** The groups a fresh install has. An exercise outside them would create one. */
const SEEDED_GROUPS = ['Chest', 'Back', 'Biceps', 'Triceps', 'Shoulders', 'Forearms', 'Legs'];

describe('the starting foods', () => {
  it('has foods in it', () => {
    expect(LIBRARY_FOODS.length).toBeGreaterThan(0);
  });

  it('gives every food a name and a value for every field column', () => {
    for (const food of LIBRARY_FOODS) {
      expect(food[0].trim()).not.toBe('');
      expect(food).toHaveLength(1 + LIBRARY_FIELDS.length);
    }
  });

  it('holds only real, non-negative numbers or no data', () => {
    for (const food of LIBRARY_FOODS) {
      for (const value of food.slice(1)) {
        if (value === null) continue;
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('never lists one name twice', () => {
    const keys = LIBRARY_FOODS.map((food) => nameKey(food[0]));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keeps per-100 g figures inside what 100 g can hold', () => {
    // Protein, carbs and fat are grams in 100 g of food, so none can pass 100.
    // A value above it is a decimal point in the wrong place.
    for (const food of LIBRARY_FOODS) {
      for (const value of [food[2], food[3], food[4]]) {
        if (value !== null) expect(value).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe('the starting exercises', () => {
  it('has exercises in it', () => {
    expect(LIBRARY_EXERCISES.length).toBeGreaterThan(0);
  });

  it('uses only measurement kinds the app ships', () => {
    for (const exercise of LIBRARY_EXERCISES) {
      expect(MEASUREMENT_KINDS).toContain(exercise.kind);
    }
  });

  it('files every exercise under a group a fresh install already has', () => {
    for (const exercise of LIBRARY_EXERCISES) {
      expect(SEEDED_GROUPS).toContain(exercise.group);
    }
  });

  it('never lists one name twice', () => {
    const keys = LIBRARY_EXERCISES.map((exercise) => nameKey(exercise.name));
    expect(new Set(keys).size).toBe(keys.length);
  });
});
