import { splitParts } from '../split-bar';

/**
 * The 24-hour split bar's widths.
 *
 * The bar is one track with coloured parts laid end to end. Two things made
 * colour able to draw outside it: parts that added up past the track (a day
 * of targets over 24 h), and square outer corners that relied on the track's
 * rounded clip — which Android does not reliably apply to animated children.
 * Both are decided here, as numbers, so neither depends on the renderer.
 */

describe('splitParts', () => {
  it('lays parts end to end as fractions of the total', () => {
    const { parts, full } = splitParts([6, 2, 4], 24);
    expect(parts.map((part) => part.fraction)).toEqual([0.25, 2 / 24, 4 / 24]);
    expect(parts.map((part) => part.index)).toEqual([0, 1, 2]);
    expect(full).toBe(false);
  });

  it('never lets the parts add up past the track', () => {
    // 30 h of targets on a 24 h bar: the last part is cut where the bar ends.
    const { parts, full } = splitParts([10, 10, 10], 24);
    const sum = parts.reduce((total, part) => total + part.fraction, 0);
    expect(sum).toBeCloseTo(1, 10);
    [10 / 24, 10 / 24, 4 / 24].forEach((expected, index) => {
      expect(parts[index].fraction).toBeCloseTo(expected, 10);
    });
    expect(full).toBe(true);
  });

  it('drops a part that no longer fits at all', () => {
    const { parts } = splitParts([20, 10, 5], 24);
    expect(parts.map((part) => part.index)).toEqual([0, 1]);
  });

  it('marks the bar full at exactly the total, so the last part takes the round end', () => {
    expect(splitParts([12, 12], 24).full).toBe(true);
    expect(splitParts([12, 11.99], 24).full).toBe(false);
  });

  it('skips empty, negative and non-numeric parts but keeps their positions', () => {
    const { parts } = splitParts([0, 3, -2, Number.NaN, 5], 24);
    expect(parts.map((part) => part.index)).toEqual([1, 4]);
  });

  it('keeps a sliver a sliver', () => {
    const { parts } = splitParts([23.9, 0.1], 24);
    expect(parts[1].fraction).toBeCloseTo(0.1 / 24, 10);
  });

  it('draws nothing on an empty or zero total', () => {
    expect(splitParts([], 24)).toEqual({ parts: [], full: false });
    expect(splitParts([3, 4], 0)).toEqual({ parts: [], full: false });
    expect(splitParts([3, 4], Number.NaN)).toEqual({ parts: [], full: false });
  });
});
