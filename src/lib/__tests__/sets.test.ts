import { countSets, groupSets, hasDropSet, setAxisTicks } from '../sets';

/**
 * Grouping rows back into sets.
 *
 * This is the silent kind of wrong. Nothing throws when a three-set session is
 * counted as five — the number is simply larger than it should be, on a screen
 * whose whole job is to report it, and it looks like you trained more than you
 * did. Every one of these is a count that used to be `parts.length`.
 */

const part = (setNumber: number, reps: number, weightKg: number) =>
  ({ setNumber, reps, weightKg });

describe('groupSets', () => {
  it('puts the parts of one set together', () => {
    const groups = groupSets([part(1, 8, 14), part(1, 4, 12), part(2, 8, 14)]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveLength(2);
    expect(groups[1]).toHaveLength(1);
  });

  it('keeps each set in the order its parts were performed', () => {
    const groups = groupSets([part(1, 8, 14), part(1, 4, 12)]);

    expect(groups[0].map((item) => item.weightKg)).toEqual([14, 12]);
  });

  it('keeps sets in first-seen order', () => {
    const groups = groupSets([part(3, 5, 40), part(1, 8, 60)]);

    expect(groups.map((group) => group[0].setNumber)).toEqual([3, 1]);
  });

  it('does not split a set whose parts arrive apart', () => {
    // Nothing should produce this, but a Map keyed on the number survives it
    // where comparing each row to the previous one would have made three sets.
    const groups = groupSets([part(1, 8, 14), part(2, 8, 14), part(1, 4, 12)]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveLength(2);
  });

  it('tolerates a gap where a blank set was dropped', () => {
    expect(groupSets([part(1, 8, 60), part(3, 6, 60)])).toHaveLength(2);
  });

  it('is empty for no rows', () => {
    expect(groupSets([])).toEqual([]);
  });
});

describe('countSets', () => {
  it('counts a plain session as one set per row', () => {
    expect(countSets([part(1, 8, 60), part(2, 8, 60), part(3, 6, 60)])).toBe(3);
  });

  it('counts a dropped set once, however many weights it held', () => {
    // 8x14 straight into 4x12, then two straight sets. Three sets, four rows.
    const rows = [part(1, 8, 14), part(1, 4, 12), part(2, 8, 14), part(3, 8, 14)];

    expect(rows).toHaveLength(4);
    expect(countSets(rows)).toBe(3);
  });

  it('counts nothing as nothing', () => {
    expect(countSets([])).toBe(0);
  });
});

describe('hasDropSet', () => {
  it('is false when every set held one weight', () => {
    expect(hasDropSet([part(1, 8, 60), part(2, 8, 60)])).toBe(false);
  });

  it('is true as soon as one set held two', () => {
    expect(hasDropSet([part(1, 8, 60), part(1, 4, 50), part(2, 8, 60)])).toBe(true);
  });
});

describe('setAxisTicks', () => {
  /*
    The regression this exists for: the old axis padded the best set, snapped
    that, then cut it into thirds. Every figure below except the top one was
    arbitrary, and the comment beside the code promised otherwise.
  */
  it('lands every label on a multiple of one step', () => {
    for (const best of [3, 8, 12, 40, 77.5, 100, 137, 250]) {
      const ticks = setAxisTicks(best);
      const step = ticks[0] / (ticks.length - 1);

      ticks.forEach((tick, index) => {
        expect(tick).toBeCloseTo(step * (ticks.length - 1 - index), 6);
      });
    }
  });

  it('gives 2/4/6/8 for a best of 8', () => {
    expect(setAxisTicks(8)).toEqual([8, 6, 4, 2, 0]);
  });

  it('gives 20/40/60/80 for a best of 77.5 — the figures the old comment claimed', () => {
    expect(setAxisTicks(77.5)).toEqual([80, 60, 40, 20, 0]);
  });

  it('never tops out below the heaviest set', () => {
    for (const best of [1, 7, 21, 63, 99, 201, 499]) {
      expect(setAxisTicks(best)[0]).toBeGreaterThanOrEqual(best);
    }
  });

  it('ends at zero and starts at the ceiling', () => {
    const ticks = setAxisTicks(137);

    expect(ticks[ticks.length - 1]).toBe(0);
    expect(ticks[0]).toBeGreaterThan(0);
  });

  it('still draws a scale when nothing has been logged', () => {
    expect(setAxisTicks(0)).toEqual([8, 6, 4, 2, 0]);
  });
});
