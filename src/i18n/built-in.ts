import type { Language } from '@/types';

/**
 * The names the app wrote into the database itself, in the app's language.
 *
 * A fresh install creates "Dev", "Sleep", "Protein", "Chest", "Running"… as
 * ordinary rows, so they can be renamed, reordered and archived like anything
 * the user made. Rows hold one name, in English. So the translation happens
 * where they are read: **a row whose name is still exactly the built-in
 * English one is shown in the app's language; anything the user typed or
 * renamed is shown as they wrote it.** Nothing in the database changes, so
 * switching language back and forth is safe, and a backup stays the same.
 *
 * Exact match on purpose: "chest" or "Chest day" are someone's own names.
 */
export type BuiltInKind =
  | 'hourCategory'
  | 'nutritionField'
  | 'muscleGroup'
  | 'measurementName'
  | 'measurementHint'
  | 'cardioType'
  | 'cardioDescription';

const FRENCH: Record<BuiltInKind, Record<string, string>> = {
  hourCategory: {
    Dev: 'Dev',
    Gym: 'Muscu',
    Sleep: 'Sommeil',
  },
  nutritionField: {
    Kcal: 'Kcal',
    Protein: 'Protéines',
    Carbs: 'Glucides',
    Fat: 'Lipides',
    Fiber: 'Fibres',
    Sugar: 'Sucres',
  },
  muscleGroup: {
    Chest: 'Pectoraux',
    Back: 'Dos',
    Biceps: 'Biceps',
    Triceps: 'Triceps',
    Shoulders: 'Épaules',
    Forearms: 'Avant-bras',
    Legs: 'Jambes',
    Core: 'Abdos',
    'Full body': 'Corps entier',
    Stretching: 'Étirements',
    Cardio: 'Cardio',
  },
  measurementName: {
    kg: 'kg',
    Bodyweight: 'Poids du corps',
    'Bodyweight + kg': 'Poids du corps + kg',
  },
  measurementHint: {
    'Barbell, dumbbell, machine': 'Barre, haltère, machine',
    'Push-ups, pull-ups': 'Pompes, tractions',
    'Weighted dips or pull-ups': 'Dips ou tractions lestés',
  },
  cardioType: {
    Walking: 'Marche',
    Running: 'Course',
    'Trail running': 'Trail',
    Cycling: 'Vélo',
  },
  cardioDescription: {
    'Easy pace on flat ground': 'Allure tranquille, terrain plat',
    'Road or track, flat ground': 'Route ou piste, terrain plat',
    'Rough ground: forest, rocks, sand, hills': 'Terrain accidenté : forêt, rochers, sable, collines',
    'Bike rides, road or path': 'Sorties à vélo, route ou chemin',
  },
};

/** A stored name, in the app's language if it is still a built-in one. */
export function builtInName(language: Language, kind: BuiltInKind, name: string): string {
  if (language === 'en') return name;
  return FRENCH[kind][name] ?? name;
}

/** Rows with their `name` shown in the app's language — see `builtInName`. */
export function withBuiltInNames<T extends { name: string }>(
  language: Language,
  kind: BuiltInKind,
  rows: readonly T[],
): T[] {
  if (language === 'en') return rows as T[];
  return rows.map((row) => {
    const name = builtInName(language, kind, row.name);
    return name === row.name ? row : { ...row, name };
  });
}

/**
 * The name to write when a form saves a row it showed through `builtInName`.
 *
 * The form showed "Sommeil" for a stored "Sleep". Saved untouched — to change
 * only the colour — it must keep "Sleep": writing "Sommeil" would turn the row
 * into one the user named, and it would read "Sommeil" in English as well.
 * Anything actually typed is written as typed. The repositories call this, so
 * no screen has to remember to.
 */
export function nameToStore(kind: BuiltInKind, stored: string, typed: string): string {
  return FRENCH[kind][stored] === typed ? stored : typed;
}

/** Every built-in English name of a kind — for tests and for checking coverage. */
export function builtInNames(kind: BuiltInKind): string[] {
  return Object.keys(FRENCH[kind]);
}
