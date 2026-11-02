import { draftsFromSets } from '../session-edit';

/**
 * A finished session's sets, back in the shape the set editor types into.
 * What must not go wrong silently: a drop set split into two sets, parts
 * reordered, or a decimal the editor cannot read back.
 */

describe('draftsFromSets', () => {
  test('one draft set per stored set, in order', () => {
    expect(draftsFromSets([
      { setNumber: 1, reps: 8, weightKg: 60 },
      { setNumber: 2, reps: 6, weightKg: 62.5 },
    ], '.')).toEqual([
      { parts: [{ reps: '8', weightKg: '60' }] },
      { parts: [{ reps: '6', weightKg: '62.5' }] },
    ]);
  });

  test('a drop set stays one set with its parts in order', () => {
    expect(draftsFromSets([
      { setNumber: 1, reps: 8, weightKg: 14 },
      { setNumber: 1, reps: 4, weightKg: 12 },
      { setNumber: 2, reps: 10, weightKg: 10 },
    ], '.')).toEqual([
      { parts: [{ reps: '8', weightKg: '14' }, { reps: '4', weightKg: '12' }] },
      { parts: [{ reps: '10', weightKg: '10' }] },
    ]);
  });

  test('writes decimals with the language’s separator', () => {
    expect(draftsFromSets([{ setNumber: 1, reps: 5, weightKg: 77.5 }], ','))
      .toEqual([{ parts: [{ reps: '5', weightKg: '77,5' }] }]);
  });

  test('a set with no weight leaves the weight box empty, as the logger does', () => {
    expect(draftsFromSets([{ setNumber: 1, reps: 12, weightKg: 0 }], '.'))
      .toEqual([{ parts: [{ reps: '12', weightKg: '' }] }]);
  });

  test('nothing in, nothing out', () => {
    expect(draftsFromSets([], '.')).toEqual([]);
  });
});
