import { food as englishFood } from '@/i18n/en/food';
import { food as frenchFood } from '@/i18n/fr/food';
import type { SavedMeal } from '@/types';

import { describeMealClash, findMealClash, sameMealContents } from '../meals';

const meal = (id: string, name: string, items: [string, number][]): SavedMeal => ({
  id,
  name,
  items: items.map(([foodId, grams]) => ({ foodId, grams })),
});

/**
 * What stops the same meal being saved twice.
 *
 * Wrong in silence either way. Let a duplicate through and every later count
 * of "how often do I eat this" is split across two rows that look identical;
 * refuse too eagerly and a genuinely new meal cannot be saved and the only
 * feedback is a dialog insisting it already exists.
 */
describe('sameMealContents', () => {
  test('matches the same foods at the same weights', () => {
    expect(sameMealContents(
      [{ foodId: 'rice', grams: 100 }, { foodId: 'chicken', grams: 150 }],
      [{ foodId: 'rice', grams: 100 }, { foodId: 'chicken', grams: 150 }],
    )).toBe(true);
  });

  test('ignores the order they were added in', () => {
    expect(sameMealContents(
      [{ foodId: 'rice', grams: 100 }, { foodId: 'chicken', grams: 150 }],
      [{ foodId: 'chicken', grams: 150 }, { foodId: 'rice', grams: 100 }],
    )).toBe(true);
  });

  test('folds a food listed twice into its total', () => {
    expect(sameMealContents(
      [{ foodId: 'rice', grams: 50 }, { foodId: 'rice', grams: 50 }],
      [{ foodId: 'rice', grams: 100 }],
    )).toBe(true);
  });

  test('tolerates float drift from portion arithmetic', () => {
    expect(sameMealContents(
      [{ foodId: 'rice', grams: 0.1 + 0.2 }],
      [{ foodId: 'rice', grams: 0.3 }],
    )).toBe(true);
  });

  test('separates the same foods at different weights', () => {
    expect(sameMealContents(
      [{ foodId: 'rice', grams: 100 }],
      [{ foodId: 'rice', grams: 200 }],
    )).toBe(false);
  });

  test('separates a meal with an extra ingredient', () => {
    expect(sameMealContents(
      [{ foodId: 'rice', grams: 100 }],
      [{ foodId: 'rice', grams: 100 }, { foodId: 'oil', grams: 5 }],
    )).toBe(false);
  });

  test('does not call two empty meals the same meal', () => {
    expect(sameMealContents([], [])).toBe(false);
  });
});

describe('findMealClash', () => {
  const library = [
    meal('m1', 'Chicken and rice', [['rice', 100], ['chicken', 150]]),
    meal('m2', 'Oats', [['oats', 80]]),
  ];

  test('lets a genuinely new meal through', () => {
    expect(findMealClash(library, 'Steak night', [{ foodId: 'steak', grams: 200 }])).toBeNull();
  });

  test('refuses a name already in the library, whatever is in it', () => {
    const clash = findMealClash(library, 'Chicken and rice', [{ foodId: 'steak', grams: 200 }]);
    expect(clash?.reason).toBe('name');
    expect(clash?.existing.id).toBe('m1');
  });

  test('ignores case and surrounding space on the name', () => {
    expect(findMealClash(library, '  chicken AND rice ', [{ foodId: 'x', grams: 1 }])?.reason)
      .toBe('name');
  });

  /*
    The case that actually produced duplicates: a new name over an identical
    plate. Nothing was checking it, so the library filled up with the same
    meal under different names.
  */
  test('refuses the same plate saved under a different name', () => {
    const clash = findMealClash(library, 'Dinner', [
      { foodId: 'chicken', grams: 150 },
      { foodId: 'rice', grams: 100 },
    ]);
    expect(clash?.reason).toBe('contents');
    expect(clash?.existing.id).toBe('m1');
  });

  test('reports the name clash first when a meal collides both ways', () => {
    const clash = findMealClash(library, 'Oats', [{ foodId: 'oats', grams: 80 }]);
    expect(clash?.reason).toBe('name');
  });

  /*
    Editing has to be able to save a meal over itself, or renaming one without
    touching its ingredients would be refused as a duplicate of the very meal
    being renamed.
  */
  test('lets a meal clash with itself while being edited', () => {
    expect(findMealClash(library, 'Oats', [{ foodId: 'oats', grams: 80 }], 'm2')).toBeNull();
  });

  test('still refuses an edited meal that collides with a different one', () => {
    expect(findMealClash(library, 'Chicken and rice', [{ foodId: 'oats', grams: 80 }], 'm2')?.reason)
      .toBe('name');
  });
});

/*
  What a refused save says, in each language.

  The English must read exactly as it always has; the French must name the
  meal it clashed with inside its own sentence, not tacked on in English order.
*/
describe('describeMealClash', () => {
  const existing = meal('m1', 'Chicken and rice', [['rice', 100]]);

  test('a name clash, in English, word for word as before', () => {
    expect(describeMealClash({ reason: 'name', existing }, englishFood.clash)).toBe(
      'You already have a saved meal called "Chicken and rice". Give this one a different name.',
    );
  });

  test('a contents clash, in English, word for word as before', () => {
    expect(describeMealClash({ reason: 'contents', existing }, englishFood.clash)).toBe(
      'This is the same food and the same weights as "Chicken and rice", which is already saved. '
        + 'Use that one instead.',
    );
  });

  test('a name clash, in French, quotes the name with French guillemets', () => {
    expect(describeMealClash({ reason: 'name', existing }, frenchFood.clash)).toBe(
      'Vous avez déjà un repas enregistré nommé « Chicken and rice ». '
        + 'Donnez un autre nom à celui-ci.',
    );
  });

  test('a contents clash, in French', () => {
    expect(describeMealClash({ reason: 'contents', existing }, frenchFood.clash)).toBe(
      'Ce sont les mêmes aliments et les mêmes poids que « Chicken and rice », '
        + 'déjà enregistré. Utilisez plutôt celui-là.',
    );
  });
});
