import type { WorkoutSet } from '@/types';

import { topSetKg, volumeKg } from '../volume';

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
  reps,
  weightKg,
});

describe('volumeKg', () => {
  it('multiplies reps by weight and sums the sets', () => {
    expect(volumeKg([set(8, 75), set(8, 75)], 'weight_reps')).toBe(1200);
  });

  /*
    The distinction the whole `MeasurementKind` union exists for. Twenty
    push-ups are real work, but counting them as load would need a bodyweight
    that changes over time — so external load only, consistently, and the label
    says "volume lifted" rather than implying total work done.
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
