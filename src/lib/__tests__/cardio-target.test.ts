import {
  targetColumns, targetFromColumns, targetProgress, type CardioTarget,
} from '../cardio-target';

/**
 * Targets: what the live window counts down, and what the summary reports.
 *
 * A target is stored as three nullable columns and handled as one union, so
 * a session can never be read back with two targets at once.
 */

const at = (distanceM: number, seconds: number, kcal: number) => ({ distanceM, seconds, kcal });

describe('targetProgress', () => {
  const fiveKm: CardioTarget = { kind: 'distance', metres: 5000 };

  it('counts down in the target’s own unit', () => {
    const progress = targetProgress(fiveKm, at(1800, 700, 120));
    expect(progress).toEqual({ fraction: 0.36, remaining: 3200, reached: false, over: 0 });
  });

  it('never overflows the bar, and says by how much it was passed', () => {
    const progress = targetProgress(fiveKm, at(5400, 1900, 400));
    expect(progress?.fraction).toBe(1);
    expect(progress?.reached).toBe(true);
    expect(progress?.remaining).toBe(0);
    expect(progress?.over).toBe(400);
  });

  it('is reached exactly at the target, not one step after it', () => {
    expect(targetProgress(fiveKm, at(5000, 1800, 380))?.reached).toBe(true);
  });

  it('reads a duration target against moving time', () => {
    const progress = targetProgress({ kind: 'duration', seconds: 1800 }, at(0, 450, 0));
    expect(progress?.fraction).toBe(0.25);
    expect(progress?.remaining).toBe(1350);
  });

  it('reads a calorie target against calories', () => {
    const progress = targetProgress({ kind: 'calories', kcal: 300 }, at(0, 0, 75));
    expect(progress?.remaining).toBe(225);
  });

  it('has nothing to report without a target', () => {
    expect(targetProgress({ kind: 'none' }, at(1000, 100, 10))).toBeNull();
  });

  it('never divides by zero', () => {
    const progress = targetProgress({ kind: 'distance', metres: 0 }, at(10, 10, 1));
    expect(progress).toBeNull();
  });
});

describe('target columns', () => {
  it('writes exactly one column per target', () => {
    expect(targetColumns({ kind: 'distance', metres: 5000 })).toEqual({
      targetDistanceM: 5000, targetDurationSeconds: null, targetCalories: null,
    });
    expect(targetColumns({ kind: 'none' })).toEqual({
      targetDistanceM: null, targetDurationSeconds: null, targetCalories: null,
    });
  });

  it('stores whole seconds and whole kcal, the columns’ own types', () => {
    expect(targetColumns({ kind: 'duration', seconds: 1799.6 }).targetDurationSeconds).toBe(1800);
    expect(targetColumns({ kind: 'calories', kcal: 250.4 }).targetCalories).toBe(250);
  });

  it('reads back what it wrote', () => {
    const targets: CardioTarget[] = [
      { kind: 'none' },
      { kind: 'distance', metres: 4200 },
      { kind: 'duration', seconds: 3600 },
      { kind: 'calories', kcal: 300 },
    ];
    for (const target of targets) {
      expect(targetFromColumns(targetColumns(target))).toEqual(target);
    }
  });

  it('reads a zero or missing column as no target', () => {
    expect(targetFromColumns({
      targetDistanceM: 0, targetDurationSeconds: null, targetCalories: null,
    })).toEqual({ kind: 'none' });
  });
});
