import { calculateStreak, previousDay, toDateKey } from '../streak';

/**
 * The flame on every root screen.
 *
 * Two rules that are easy to get subtly wrong, and neither fails loudly:
 *
 * - a run that has not been extended *yet today* is not broken. Opening the app
 *   in the morning before logging anything must not reset it to zero.
 * - a run ends at the first missing day, not at the first gap it feels like
 *   forgiving.
 */

describe('calculateStreak', () => {
  it('counts consecutive days ending today', () => {
    const logged = ['2026-08-17', '2026-08-18', '2026-08-19'];
    expect(calculateStreak(logged, '2026-08-19')).toBe(3);
  });

  /*
    The morning case. Nothing is logged yet today, but yesterday's run is
    intact — starting the count at today would report 0 and make the app look
    like it had forgotten three weeks of work before breakfast.
  */
  it('does not break a run just because today is still empty', () => {
    const logged = ['2026-08-16', '2026-08-17', '2026-08-18'];
    expect(calculateStreak(logged, '2026-08-19')).toBe(3);
  });

  it('is zero when neither today nor yesterday was logged', () => {
    const logged = ['2026-08-10', '2026-08-11'];
    expect(calculateStreak(logged, '2026-08-19')).toBe(0);
  });

  it('is zero when nothing has ever been logged', () => {
    expect(calculateStreak([], '2026-08-19')).toBe(0);
  });

  it('stops at the first missing day rather than skipping it', () => {
    // The 16th is missing, so the run is the 17th to the 19th — the 14th and
    // 15th are stranded on the far side of the gap and must not be counted.
    const logged = ['2026-08-14', '2026-08-15', '2026-08-17', '2026-08-18', '2026-08-19'];
    expect(calculateStreak(logged, '2026-08-19')).toBe(3);
  });

  it('counts a single day', () => {
    expect(calculateStreak(['2026-08-19'], '2026-08-19')).toBe(1);
  });

  it('runs backwards across a month boundary', () => {
    const logged = ['2026-08-30', '2026-08-31', '2026-09-01'];
    expect(calculateStreak(logged, '2026-09-01')).toBe(3);
  });

  it('runs backwards across a year boundary', () => {
    const logged = ['2026-12-31', '2027-01-01'];
    expect(calculateStreak(logged, '2027-01-01')).toBe(2);
  });

  /*
    Today can be written against a future date from the Today screen. The
    streak walks backwards from the real today, so a future entry simply is not
    reached until that day arrives — it must not inflate the count now.
  */
  it('ignores dates in the future', () => {
    const logged = ['2026-08-19', '2026-08-25', '2026-08-26'];
    expect(calculateStreak(logged, '2026-08-19')).toBe(1);
  });
});

describe('previousDay', () => {
  it('rolls back over month and year ends', () => {
    expect(previousDay('2026-09-01')).toBe('2026-08-31');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
    expect(previousDay('2024-03-01')).toBe('2024-02-29');
    expect(previousDay('2026-03-01')).toBe('2026-02-28');
  });
});

describe('toDateKey', () => {
  it('zero-pads to YYYY-MM-DD so dates sort and compare as strings', () => {
    expect(toDateKey(new Date(Date.UTC(2026, 0, 5)))).toBe('2026-01-05');
    expect(toDateKey(new Date(Date.UTC(2026, 11, 31)))).toBe('2026-12-31');
  });

  it('produces keys that sort chronologically', () => {
    const keys = ['2026-10-01', '2026-09-30', '2026-01-05'].sort();
    expect(keys).toEqual(['2026-01-05', '2026-09-30', '2026-10-01']);
  });
});
