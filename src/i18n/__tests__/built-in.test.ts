import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { builtInName, builtInNames, nameToStore, withBuiltInNames } from '../built-in';

/**
 * The names the app writes into the database itself, shown in French.
 *
 * Two silent failures to rule out: a built-in name the seed writes that has
 * no French (an English word on a French screen), and a name the user typed
 * being "translated" because it happens to look like one.
 */

const ROOT = join(__dirname, '..', '..', '..');

describe('builtInName', () => {
  test('translates a built-in name when the app is in French', () => {
    expect(builtInName('fr', 'hourCategory', 'Sleep')).toBe('Sommeil');
    expect(builtInName('fr', 'muscleGroup', 'Full body')).toBe('Corps entier');
    expect(builtInName('fr', 'cardioType', 'Running')).toBe('Course');
  });

  test('leaves every name alone in English', () => {
    expect(builtInName('en', 'hourCategory', 'Sleep')).toBe('Sleep');
  });

  test("never touches a name the user wrote, even one that looks close", () => {
    expect(builtInName('fr', 'hourCategory', 'sleep')).toBe('sleep');
    expect(builtInName('fr', 'muscleGroup', 'Chest day')).toBe('Chest day');
    expect(builtInName('fr', 'hourCategory', 'French')).toBe('French');
  });
});

describe('withBuiltInNames', () => {
  test('renames only built-in rows, and keeps the rest of each row', () => {
    const rows = [{ id: 'a', name: 'Sleep', color: '#fff' }, { id: 'b', name: 'Reading', color: '#000' }];
    const shown = withBuiltInNames('fr', 'hourCategory', rows);
    expect(shown).toEqual([{ id: 'a', name: 'Sommeil', color: '#fff' }, rows[1]]);
    // The original rows are not changed.
    expect(rows[0].name).toBe('Sleep');
  });

  test('hands back the same rows in English', () => {
    const rows = [{ name: 'Sleep' }];
    expect(withBuiltInNames('en', 'hourCategory', rows)).toBe(rows);
  });
});

describe('nameToStore', () => {
  test('a form saved showing the translation unchanged keeps the built-in name', () => {
    // Shown "Sommeil", saved to change only the colour: still "Sleep", so it
    // goes on reading "Sleep" in English.
    expect(nameToStore('hourCategory', 'Sleep', 'Sommeil')).toBe('Sleep');
    expect(nameToStore('cardioType', 'Running', 'Course')).toBe('Running');
    expect(nameToStore('cardioDescription', 'Road or track, flat ground', 'Route ou piste, terrain plat'))
      .toBe('Road or track, flat ground');
  });

  test('an English form saved unchanged keeps the built-in name', () => {
    expect(nameToStore('muscleGroup', 'Chest', 'Chest')).toBe('Chest');
  });

  test('a real rename is written as typed', () => {
    expect(nameToStore('hourCategory', 'Sleep', 'Sieste')).toBe('Sieste');
    expect(nameToStore('hourCategory', 'Reading', 'Lecture')).toBe('Lecture');
  });

  test("a name the user already wrote is never turned back into a built-in one", () => {
    expect(nameToStore('hourCategory', 'Sommeil', 'Sommeil')).toBe('Sommeil');
    expect(nameToStore('hourCategory', 'Sommeil', 'Sleep')).toBe('Sleep');
  });
});

describe('every name the app writes has a French one', () => {
  const seed = readFileSync(join(ROOT, 'src', 'db', 'seed.ts'), 'utf8');
  const generator = readFileSync(join(ROOT, 'scripts', 'make-library.mjs'), 'utf8');

  test.each([
    ['hourCategory', ['Dev', 'Gym', 'Sleep']],
    ['nutritionField', ['Kcal', 'Protein', 'Carbs', 'Fat', 'Fiber', 'Sugar']],
    ['measurementName', ['kg', 'Bodyweight', 'Bodyweight + kg']],
    ['cardioType', ['Walking', 'Running', 'Trail running', 'Cycling']],
  ] as const)('%s', (kind, names) => {
    for (const name of names) {
      expect(builtInNames(kind)).toContain(name);
      expect(seed.includes(`'${name}'`) || generator.includes(`'${name}'`) || name === 'Fiber' || name === 'Sugar').toBe(true);
    }
  });

  test('the eleven muscle groups', () => {
    for (const name of ['Chest', 'Back', 'Biceps', 'Triceps', 'Shoulders', 'Forearms', 'Legs', 'Core', 'Full body', 'Stretching', 'Cardio']) {
      expect(builtInNames('muscleGroup')).toContain(name);
    }
  });

  test('every seeded hint and activity description', () => {
    for (const match of seed.matchAll(/(?:hint|description): '([^']+)'/g)) {
      const text = match[1];
      const kind = seed.includes(`hint: '${text}'`) ? 'measurementHint' : 'cardioDescription';
      expect(builtInNames(kind)).toContain(text);
    }
  });
});
