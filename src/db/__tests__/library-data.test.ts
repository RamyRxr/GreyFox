import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { LIBRARY_EXERCISES, LIBRARY_FOODS } from '../library-data';
import { LIBRARY_FIELDS } from '../library-types';
import { LIBRARY_V1_EXERCISES } from '../library-v1-names';
import { nameKey } from '@/lib/library-import';
import { MUSCLES } from '@/lib/muscles';

/**
 * The starting library, as generated from the tables in `db/`.
 *
 * `scripts/make-library.mjs` already refuses a malformed table; this guards
 * the output it wrote, so a hand edit to the generated file — or a generator
 * change — cannot ship a food the app would choke on.
 */

const MEASUREMENT_KINDS = ['weight_reps', 'bodyweight', 'bodyweight_plus'];
/** The groups a fresh install has, then the four the library adds. Any other would be a typo. */
const GROUPS = [
  'Chest', 'Back', 'Biceps', 'Triceps', 'Shoulders', 'Forearms', 'Legs',
  'Core', 'Full body', 'Stretching', 'Cardio',
];
const ROOT = join(__dirname, '..', '..', '..');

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

  it('files every exercise under a group the app knows', () => {
    for (const exercise of LIBRARY_EXERCISES) {
      expect(GROUPS).toContain(exercise.group);
    }
  });

  it('never lists one name twice', () => {
    const keys = LIBRARY_EXERCISES.map((exercise) => nameKey(exercise.name));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('gives every exercise how to do it, and at least one main muscle', () => {
    for (const exercise of LIBRARY_EXERCISES) {
      expect(exercise.description.trim()).not.toBe('');
      expect(exercise.primary.length).toBeGreaterThan(0);
    }
  });

  it('only names muscles the body map knows where to put', () => {
    for (const exercise of LIBRARY_EXERCISES) {
      for (const slug of [...exercise.primary, ...exercise.secondary]) {
        expect(MUSCLES[slug]).toBeDefined();
      }
    }
  });

  it('opens every exercise on a picture of the movement, then its main muscles', () => {
    for (const exercise of LIBRARY_EXERCISES) {
      expect(exercise.images[0]).toMatch(/^flat\//);
      expect(exercise.images.filter((key) => key.startsWith('flat/')).length).toBeLessThanOrEqual(2);
      expect(exercise.images.filter((key) => key.startsWith('muscles/')).length)
        .toBeLessThanOrEqual(exercise.primary.length);
    }
  });

  it('points every picture at a file that ships, and bundles exactly those', () => {
    const used = new Set(LIBRARY_EXERCISES.flatMap((exercise) => exercise.images));
    for (const key of used) {
      expect(existsSync(join(ROOT, 'db', 'exercises-dataset', 'images', `${key}.webp`))).toBe(true);
    }
    // Read as text: requiring a thousand pictures is not what a test is for.
    const bundled = readFileSync(join(ROOT, 'src', 'db', 'library-images.ts'), 'utf8');
    const keys = [...bundled.matchAll(/^ {2}"([^"]+)": require\(/gm)].map((match) => match[1]);
    expect(new Set(keys)).toEqual(used);
  });

  it('lists exactly those pictures for the Android build to copy in', () => {
    // The APK holds what this list names, and the app looks pictures up in it:
    // a key missing here is a placeholder on every Android phone, and nothing fails.
    const used = new Set(LIBRARY_EXERCISES.flatMap((exercise) => exercise.images));
    const listed: string[] = JSON.parse(
      readFileSync(join(ROOT, 'src', 'db', 'library-image-keys.json'), 'utf8'),
    );
    expect(new Set(listed)).toEqual(used);
    expect(listed.length).toBe(used.size);
  });
});

describe('the old 50 exercises', () => {
  it('each name an exercise the library still ships', () => {
    const names = new Set(LIBRARY_EXERCISES.map((exercise) => nameKey(exercise.name)));
    for (const [, libraryName] of LIBRARY_V1_EXERCISES) {
      expect(names.has(nameKey(libraryName))).toBe(true);
    }
  });
});
