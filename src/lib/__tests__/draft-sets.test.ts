import {
  emptyDraftSet, emptyPart, withNewPart, withNewSet, withoutPart, withoutSet, withPartValue,
  withRepeat,
} from '../draft-sets';
import type { DraftSet } from '@/types';

/**
 * The rules for changing sets while they are typed.
 *
 * What these protect is what a drop set is: one set holding several pieces of
 * work, never two sets. Get that wrong and a five-set session reads as ten,
 * with nothing to say the count is off.
 */

const set = (...parts: [string, string][]): DraftSet => ({
  parts: parts.map(([reps, weightKg]) => ({ reps, weightKg })),
});

describe('empty sets', () => {
  test('a new set is one empty part, never a copy of the last one', () => {
    expect(emptyPart()).toEqual({ reps: '', weightKg: '' });
    expect(emptyDraftSet()).toEqual({ parts: [{ reps: '', weightKg: '' }] });
    expect(withNewSet([set(['8', '60'])])).toEqual([set(['8', '60']), emptyDraftSet()]);
  });
});

describe('drops', () => {
  test('a drop is added inside its set, not as a set of its own', () => {
    const sets = [set(['8', '60']), set(['8', '60'])];

    const result = withNewPart(sets, 0);

    expect(result).toHaveLength(2);
    expect(result[0].parts).toEqual([{ reps: '8', weightKg: '60' }, emptyPart()]);
    expect(result[1]).toBe(sets[1]);
  });

  test('removing a drop keeps the set', () => {
    const sets = [set(['8', '60'], ['4', '40'])];

    expect(withoutPart(sets, 0, 1)).toEqual([set(['8', '60'])]);
  });

  test("removing a set's only part removes the set", () => {
    const sets = [set(['8', '60']), set(['6', '62'])];

    expect(withoutPart(sets, 0, 0)).toEqual([set(['6', '62'])]);
  });

  test('a part of a set that is not there changes nothing', () => {
    const sets = [set(['8', '60'])];

    expect(withoutPart(sets, 5, 0)).toEqual(sets);
  });
});

describe('typing and repeating', () => {
  test('a field takes the text exactly as typed, half-typed decimals included', () => {
    const sets = [set(['8', '60'], ['4', '40'])];

    expect(withPartValue(sets, 0, 1, 'weightKg', '37.')).toEqual([set(['8', '60'], ['4', '37.'])]);
  });

  test('a repeat fills only the first part', () => {
    const sets = [set(['', ''], ['4', '40'])];

    expect(withRepeat(sets, 0, { reps: 8, weightKg: 60 }, false))
      .toEqual([set(['8', '60'], ['4', '40'])]);
  });

  test('a bodyweight repeat leaves the weight empty rather than writing a zero', () => {
    expect(withRepeat([emptyDraftSet()], 0, { reps: 12, weightKg: 0 }, true))
      .toEqual([set(['12', ''])]);
  });

  test('removing a set removes only that set', () => {
    expect(withoutSet([set(['1', '1']), set(['2', '2']), set(['3', '3'])], 1))
      .toEqual([set(['1', '1']), set(['3', '3'])]);
  });
});

describe('the list given is never changed', () => {
  test('every rule returns a new list', () => {
    const sets = [set(['8', '60'])];
    const before = JSON.stringify(sets);

    withNewSet(sets);
    withoutSet(sets, 0);
    withNewPart(sets, 0);
    withoutPart(sets, 0, 0);
    withPartValue(sets, 0, 0, 'reps', '9');
    withRepeat(sets, 0, { reps: 5, weightKg: 70 }, false);

    expect(JSON.stringify(sets)).toBe(before);
  });
});
