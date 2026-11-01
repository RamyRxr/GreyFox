import { ENGLISH_DATES, FRENCH_DATES } from '@/i18n/dates';

import { daysInMonth, monthCursor, monthDates, periodDates, periodLabel } from '../periods';

/**
 * What a Day / Week / Month / Year view actually spans.
 *
 * A bug shipped from exactly here once: a period goal
 * was computed as `dailyTarget × bucket count`, and a "bucket" is a category in
 * the day view but a month in the year view — so an 8 h/day goal read as 64 h
 * in one place and 96 h in another. It was found by hand, because nothing
 * crashes when a year is treated as twelve days long.
 *
 * The defence is that `periodDates` is the single source of a period's span,
 * and that a year is 365 real dates. That is what these assert.
 */

const MONDAY_START = 1;
const SUNDAY_START = 0;

describe('periodDates — a period is a span of real calendar dates', () => {
  it('a day is one date, offset from today', () => {
    expect(periodDates('day', 0, MONDAY_START, '2026-08-19')).toEqual(['2026-08-19']);
    expect(periodDates('day', -1, MONDAY_START, '2026-08-19')).toEqual(['2026-08-18']);
    expect(periodDates('day', 1, MONDAY_START, '2026-08-19')).toEqual(['2026-08-20']);
  });

  it('a week is seven dates, anchored to the week-start setting', () => {
    expect(periodDates('week', 0, MONDAY_START, '2026-08-19')[0]).toBe('2026-08-17');
    expect(periodDates('week', 0, SUNDAY_START, '2026-08-19')[0]).toBe('2026-08-16');
    expect(periodDates('week', 0, MONDAY_START, '2026-08-19')).toHaveLength(7);
  });

  it('the previous week is the seven dates before it, with no gap or overlap', () => {
    const thisWeek = periodDates('week', 0, MONDAY_START, '2026-08-19');
    const lastWeek = periodDates('week', -1, MONDAY_START, '2026-08-19');
    expect(lastWeek).toHaveLength(7);
    expect(new Set([...thisWeek, ...lastWeek]).size).toBe(14);
    expect(lastWeek[6]).toBe('2026-08-16');
    expect(thisWeek[0]).toBe('2026-08-17');
  });

  it('a month is its real length, including February', () => {
    expect(periodDates('month', 0, MONDAY_START, '2026-08-19')).toHaveLength(31);
    expect(periodDates('month', -6, MONDAY_START, '2026-08-19')).toHaveLength(28);
    expect(periodDates('month', 0, MONDAY_START, '2024-02-10')).toHaveLength(29);
  });

  /*
    The assertion the shipped bug would have failed. A year is 365 dates — not
    12, which is how many *bars* the year chart draws.
  */
  it('a year is 365 dates, and 366 in a leap year', () => {
    expect(periodDates('year', 0, MONDAY_START, '2026-08-19')).toHaveLength(365);
    expect(periodDates('year', 0, MONDAY_START, '2024-08-19')).toHaveLength(366);
  });

  it('a year runs from January 1st to December 31st of that year', () => {
    const dates = periodDates('year', 0, MONDAY_START, '2026-08-19');
    expect(dates[0]).toBe('2026-01-01');
    expect(dates[dates.length - 1]).toBe('2026-12-31');
  });

  it('offsets the year rather than the day within it', () => {
    const last = periodDates('year', -1, MONDAY_START, '2026-08-19');
    expect(last[0]).toBe('2025-01-01');
    expect(last).toHaveLength(365);
  });

  it('never returns a duplicate date within a period', () => {
    for (const period of ['week', 'month', 'year'] as const) {
      const dates = periodDates(period, 0, MONDAY_START, '2026-08-19');
      expect(new Set(dates).size).toBe(dates.length);
    }
  });
});

describe('daysInMonth', () => {
  it('knows the short months and the leap years', () => {
    expect(daysInMonth(2026, 1)).toBe(31);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
    // 2000 is a leap year, 1900 is not — the rule most implementations miss.
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(1900, 2)).toBe(28);
  });
});

describe('monthCursor', () => {
  it('steps months, rolling over the year in both directions', () => {
    expect(monthCursor(0, '2026-08-19')).toEqual({ year: 2026, month: 8 });
    expect(monthCursor(1, '2026-12-01')).toEqual({ year: 2027, month: 1 });
    expect(monthCursor(-1, '2026-01-15')).toEqual({ year: 2025, month: 12 });
    expect(monthCursor(-12, '2026-08-19')).toEqual({ year: 2025, month: 8 });
  });
});

describe('monthDates', () => {
  it('lists every day of the month, zero-padded and in order', () => {
    const feb = monthDates(2024, 2);
    expect(feb).toHaveLength(29);
    expect(feb[0]).toBe('2024-02-01');
    expect(feb[8]).toBe('2024-02-09');
    expect(feb[28]).toBe('2024-02-29');
  });
});

describe('periodLabel', () => {
  it('labels each period the way its heading reads', () => {
    expect(periodLabel('day', ['2026-08-14'])).toBe('Aug 14');
    expect(periodLabel('week', periodDates('week', 0, MONDAY_START, '2026-08-19')))
      .toBe('Aug 17 – 23');
    expect(periodLabel('month', monthDates(2026, 8))).toBe('August 2026');
    expect(periodLabel('year', periodDates('year', 0, MONDAY_START, '2026-08-19')))
      .toBe('2026');
  });

  it('returns nothing for an empty period rather than a broken label', () => {
    expect(periodLabel('week', [])).toBe('');
  });

  it('writes each heading in the language it is given', () => {
    expect(periodLabel('day', ['2026-08-14'], FRENCH_DATES)).toBe('14 août');
    expect(periodLabel('week', periodDates('week', 0, MONDAY_START, '2026-08-19'), FRENCH_DATES))
      .toBe('17 – 23 août');
    expect(periodLabel('month', monthDates(2026, 8), FRENCH_DATES)).toBe('août 2026');
    expect(periodLabel('year', periodDates('year', 0, MONDAY_START, '2026-08-19'), FRENCH_DATES))
      .toBe('2026');
  });

  it('is English when given the English words, the same as given none', () => {
    const week = periodDates('week', 0, MONDAY_START, '2026-08-19');
    expect(periodLabel('day', ['2026-08-14'], ENGLISH_DATES)).toBe('Aug 14');
    expect(periodLabel('week', week, ENGLISH_DATES)).toBe(periodLabel('week', week));
    expect(periodLabel('month', monthDates(2026, 8), ENGLISH_DATES)).toBe('August 2026');
  });
});
