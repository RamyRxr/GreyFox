import type { WorkoutSet } from '@/types';

import { loadKg, topSetKg, volumeKg, weightOn } from '../volume';

/**
 * Training volume.
 *
 * `weightKg` means different things depending on how the exercise is measured:
 * the whole load for `weight_reps`, only the *added* plates for
 * `bodyweight_plus`, and nothing at all for `bodyweight`. Mixing them is
 * silent — the weekly total is simply larger than it should be, and it looks
 * like progress.
 */

const set = (reps: number, weightKg: number): WorkoutSet => ({
  id: `s${reps}-${weightKg}`,
  createdAt: '2026-08-19T00:00:00.000Z',
  updatedAt: '2026-08-19T00:00:00.000Z',
  deletedAt: null,
  workoutExerciseId: 'we1',
  setNumber: 1,
  partNumber: 1,
  reps,
  weightKg,
});

describe('volumeKg', () => {
  it('multiplies reps by weight and sums the sets', () => {
    expect(volumeKg([set(8, 75), set(8, 75)], 'weight_reps')).toBe(1200);
  });

  /*
    The distinction the whole `MeasurementKind` union exists for.

    With no body weight passed there is nothing to count twenty push-ups
    against, so they score zero — the behaviour from before weigh-ins existed,
    kept as the default precisely so a caller with nothing to pass cannot
    silently start inventing load. The cases with a weight are below.
  */
  it('counts nothing for bodyweight work, whatever is in weightKg', () => {
    expect(volumeKg([set(20, 0)], 'bodyweight')).toBe(0);
    expect(volumeKg([set(20, 80)], 'bodyweight')).toBe(0);
  });

  it('counts only the added plates for weighted bodyweight work', () => {
    // 3 × 8 dips with +10 kg on the belt is 240, not bodyweight plus 240.
    expect(volumeKg([set(8, 10), set(8, 10), set(8, 10)], 'bodyweight_plus')).toBe(240);
  });

  it('is zero for no sets', () => {
    expect(volumeKg([], 'weight_reps')).toBe(0);
  });

  it('ignores a zero-weight set without discarding the rest', () => {
    expect(volumeKg([set(10, 0), set(5, 20)], 'weight_reps')).toBe(100);
  });
});

describe('topSetKg', () => {
  it('finds the heaviest set regardless of order', () => {
    expect(topSetKg([set(8, 75), set(6, 77.5), set(8, 70)])).toBe(77.5);
    expect(topSetKg([set(6, 77.5), set(8, 75)])).toBe(77.5);
  });

  it('is zero for no sets, so a never-performed exercise reads as no record', () => {
    expect(topSetKg([])).toBe(0);
  });
});

/**
 * Body weight, and the volume that depends on it.
 *
 * This is the arithmetic that is wrong in silence. A session scored against
 * the wrong day's weight still produces a plausible number, and the only
 * symptom is a chart whose past quietly changes every time somebody steps on
 * the scales.
 */
describe('weightOn', () => {
  const log = [
    { entryDate: '2026-01-10', kg: 80 },
    { entryDate: '2026-02-10', kg: 82 },
    { entryDate: '2026-03-10', kg: 79 },
  ];

  test('uses the weigh-in from that exact day when there is one', () => {
    expect(weightOn(log, '2026-02-10')).toBe(82);
  });

  test('uses the most recent weigh-in before the day, not the latest overall', () => {
    expect(weightOn(log, '2026-02-20')).toBe(82);
  });

  test('does not let a later weigh-in rewrite an earlier session', () => {
    expect(weightOn(log, '2026-01-15')).toBe(80);
  });

  test('falls back to the first weigh-in for a session older than any of them', () => {
    expect(weightOn(log, '2025-12-01')).toBe(80);
  });

  test('is zero with no weigh-ins, so bodyweight volume stays as it was', () => {
    expect(weightOn([], '2026-02-10')).toBe(0);
  });
});

describe('volumeKg with a body weight', () => {
  const sets = [set(10, 0), set(8, 0)];

  test('counts bodyweight reps against the body weight given', () => {
    expect(volumeKg(sets, 'bodyweight', 80)).toBe(18 * 80);
  });

  test('adds the body weight to the plates for weighted bodyweight work', () => {
    expect(volumeKg([set(5, 20)], 'bodyweight_plus', 80)).toBe(5 * 100);
  });

  test('leaves barbell work alone whatever the body weight is', () => {
    expect(volumeKg([set(5, 100)], 'weight_reps', 80)).toBe(500);
  });

  test('reproduces the old zero for bodyweight when nothing has been weighed', () => {
    expect(volumeKg(sets, 'bodyweight')).toBe(0);
  });
});

/**
 * `loadKg` — what one set actually moved.
 *
 * Tested directly, and not only through `volumeKg`, because this is the
 * function behind every figure a *person* reads: the set row in a session log,
 * the best set on a library card, the top-set line, the personal best. The
 * totals were right for a long time while all of those printed the stored
 * number instead — a pull-up stores zero, so the log read `12 × 0`, which says
 * the set moved nothing.
 *
 * Silent in the worst way: `12 × 0` is a plausible-looking row, and the volume
 * beside it was correct, so nothing disagreed with anything.
 */
describe('loadKg', () => {
  test('is the stored number for barbell work', () => {
    expect(loadKg(set(8, 75), 'weight_reps', 82)).toBe(75);
  });

  test('is you, for bodyweight work — this is the `12 × 0` fix', () => {
    expect(loadKg(set(12, 0), 'bodyweight', 82)).toBe(82);
  });

  test('is you plus the belt, for weighted bodyweight work', () => {
    expect(loadKg(set(8, 20), 'bodyweight_plus', 82)).toBe(102);
  });

  test('falls back to zero when no body weight has ever been recorded', () => {
    // Matches `weightOn`'s answer for an empty log, so the two agree.
    expect(loadKg(set(12, 0), 'bodyweight')).toBe(0);
    expect(loadKg(set(8, 20), 'bodyweight_plus')).toBe(20);
  });

  test('agrees with volumeKg, which is the same rule summed', () => {
    const sets = [set(12, 0), set(10, 0)];
    const byHand = sets.reduce(
      (total, one) => total + one.reps * loadKg(one, 'bodyweight', 82),
      0,
    );

    expect(volumeKg(sets, 'bodyweight', 82)).toBe(byHand);
    expect(byHand).toBe(22 * 82);
  });
});
