import { bestSet, isBetterSet, isWeightRecord } from '../records';

/**
 * What "best" means — one rule for every screen that shows it.
 *
 * The cases below are the ones where the old rules disagreed: pull-ups, where
 * ranking by load named the day you weighed most, and weighted dips, where
 * ranking by the typed number ignored the body doing most of the lifting.
 */

const at = (reps: number, loadKg: number, label = '') => ({ reps, loadKg, label });

describe('isBetterSet', () => {
  test('bodyweight work ranks by reps, not by what you weighed that day', () => {
    // Twelve pull-ups at 82 kg beat five at 84 kg.
    expect(isBetterSet(at(12, 82), at(5, 84), 'bodyweight')).toBe(true);
    expect(isBetterSet(at(5, 84), at(12, 82), 'bodyweight')).toBe(false);
  });

  test('equal reps of bodyweight work go to the heavier day', () => {
    expect(isBetterSet(at(10, 84), at(10, 80), 'bodyweight')).toBe(true);
  });

  test('a weighted dip ranks by the whole load, body included', () => {
    // +10 kg at 90 kg (100 kg lifted) beats +12 kg at 76 kg (88 kg lifted).
    expect(isBetterSet(at(8, 100), at(8, 88), 'bodyweight_plus')).toBe(true);
  });

  test('plain weight ranks by load, and more reps break a tie', () => {
    expect(isBetterSet(at(5, 100), at(12, 80), 'weight_reps')).toBe(true);
    expect(isBetterSet(at(12, 14), at(1, 14), 'weight_reps')).toBe(true);
  });

  test('a full tie is better neither way', () => {
    expect(isBetterSet(at(8, 60), at(8, 60), 'weight_reps')).toBe(false);
    expect(isBetterSet(at(8, 60), at(8, 60), 'bodyweight')).toBe(false);
  });
});

describe('bestSet', () => {
  test('nothing logged has no best', () => {
    expect(bestSet([], 'weight_reps')).toBeNull();
  });

  test('picks by the rule for the exercise', () => {
    const sets = [at(5, 84, 'heavy day'), at(12, 82, 'most reps')];

    expect(bestSet(sets, 'bodyweight')?.label).toBe('most reps');
    expect(bestSet(sets, 'weight_reps')?.label).toBe('heavy day');
  });

  test('keeps the earlier of two equal sets, so newest first keeps the newest', () => {
    const sets = [at(8, 60, 'this week'), at(8, 60, 'last month')];

    expect(bestSet(sets, 'weight_reps')?.label).toBe('this week');
  });
});

describe('isWeightRecord', () => {
  test('a record beats every load before it', () => {
    expect(isWeightRecord(102.5, [{ weightKg: 100 }, { weightKg: 97.5 }])).toBe(true);
    expect(isWeightRecord(100, [{ weightKg: 100 }])).toBe(false);
  });

  test('nothing is a record at zero', () => {
    expect(isWeightRecord(0, [])).toBe(false);
  });
});
