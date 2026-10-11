import {
  addDays, backupAge, dayOfWeek, daysBetween, formatDayLabel, formatFullDate, formatWeekRange,
  isDateKey, monthName, relativeDay, startOfWeek, weekDates, weekdayInitials,
} from '../dates';

describe('isDateKey', () => {
  test('a real day in YYYY-MM-DD is a date key', () => {
    expect(isDateKey('2026-10-02')).toBe(true);
    expect(isDateKey('2028-02-29')).toBe(true); // a leap day
  });

  test('a day that is on no calendar is not', () => {
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('2027-02-29')).toBe(false); // not a leap year
    expect(isDateKey('2026-13-01')).toBe(false);
  });

  test('anything not written as YYYY-MM-DD is not', () => {
    expect(isDateKey('hello')).toBe(false);
    expect(isDateKey('2026-10-2')).toBe(false);
    expect(isDateKey('2026-10-02T00:00')).toBe(false);
    expect(isDateKey('')).toBe(false);
    expect(isDateKey(undefined)).toBe(false);
    expect(isDateKey(['2026-10-02'])).toBe(false);
  });
});

/**
 * Week and month bucketing.
 *
 * These are the functions `docs/principles.md` calls out as "wrong silently": nothing
 * throws when a week starts on the wrong day, every rollup built on it is just
 * quietly off by one, forever.
 *
 * The expected values here come from the calendar, not from what the code
 * currently returns — 2026-08-16 really is a Sunday and 2024 really has 366
 * days. A test that only records present behaviour cannot catch a regression
 * that changes it.
 */

describe('startOfWeek', () => {
  // 2026-08-19 is a Wednesday.
  it('walks back to Monday when the week starts on Monday', () => {
    expect(startOfWeek('2026-08-19', 1)).toBe('2026-08-17');
  });

  it('walks back to Sunday when the week starts on Sunday', () => {
    expect(startOfWeek('2026-08-19', 0)).toBe('2026-08-16');
  });

  it('leaves a date that is already the first day alone', () => {
    expect(startOfWeek('2026-08-17', 1)).toBe('2026-08-17');
    expect(startOfWeek('2026-08-16', 0)).toBe('2026-08-16');
  });

  /*
    The off-by-one that matters most. On a Sunday the two settings disagree by
    a full six days: Sunday-start says the week begins today, Monday-start says
    it began last Monday. Getting this backwards moves one day's entries into
    the neighbouring week and changes two weekly totals at once.
  */
  it('disagrees by six days on a Sunday, in the right direction', () => {
    expect(startOfWeek('2026-08-16', 0)).toBe('2026-08-16');
    expect(startOfWeek('2026-08-16', 1)).toBe('2026-08-10');
  });
});

describe('weekDates', () => {
  it('returns seven consecutive dates starting at the week start', () => {
    expect(weekDates('2026-08-19', 1)).toEqual([
      '2026-08-17', '2026-08-18', '2026-08-19',
      '2026-08-20', '2026-08-21', '2026-08-22', '2026-08-23',
    ]);
  });

  it('crosses a month boundary without gaps', () => {
    expect(weekDates('2026-09-01', 1)).toEqual([
      '2026-08-31', '2026-09-01', '2026-09-02',
      '2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06',
    ]);
  });
});

describe('addDays', () => {
  it('rolls over the end of a month', () => {
    expect(addDays('2026-08-31', 1)).toBe('2026-09-01');
  });

  it('rolls over the end of a year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('goes backwards across a year boundary', () => {
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('handles the leap day', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
    // 2026 is not a leap year, so February ends a day earlier.
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });
});

describe('dayOfWeek', () => {
  it('reads the calendar, with Sunday as 0', () => {
    expect(dayOfWeek('2026-08-16')).toBe(0);
    expect(dayOfWeek('2026-08-17')).toBe(1);
    expect(dayOfWeek('2026-08-19')).toBe(3);
  });
});

describe('weekdayInitials', () => {
  it('starts at Sunday or Monday to match the setting', () => {
    expect(weekdayInitials(0)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
    expect(weekdayInitials(1)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });
});

describe('daysBetween', () => {
  it('counts forward, backward, and across a leap day', () => {
    expect(daysBetween('2026-08-17', '2026-08-19')).toBe(2);
    expect(daysBetween('2026-08-19', '2026-08-17')).toBe(-2);
    expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2);
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);
  });
});

describe('formatWeekRange', () => {
  it('names the month once when the week stays inside it', () => {
    expect(formatWeekRange(weekDates('2026-08-19', 1))).toBe('Aug 17 – 23');
  });

  it('names both months when the week straddles them', () => {
    expect(formatWeekRange(weekDates('2026-09-01', 1))).toBe('Aug 31 – Sep 6');
  });

  it('returns nothing for no dates rather than a half-built label', () => {
    expect(formatWeekRange([])).toBe('');
  });
});

describe('relativeDay', () => {
  it('names the recent past in words and the rest by date', () => {
    expect(relativeDay('2026-08-19', '2026-08-19')).toBe('today');
    expect(relativeDay('2026-08-18', '2026-08-19')).toBe('yesterday');
    expect(relativeDay('2026-08-16', '2026-08-19')).toBe('3 days ago');
    expect(relativeDay('2026-08-10', '2026-08-19')).toBe('last week');
    expect(relativeDay('2026-07-19', '2026-08-19')).toBe('Jul 19');
  });
});

/**
 * The names a date is read out with. Pinned because they come from lookup
 * tables, and an index off by one reads as the right kind of word — "Mar"
 * for a February day — rather than as an error.
 */
describe('date names', () => {
  it('names the month, short', () => {
    expect(monthName('2026-01-31')).toBe('Jan');
    expect(monthName('2026-12-01')).toBe('Dec');
  });

  it('labels a day compactly, weekday first', () => {
    expect(formatDayLabel('2026-08-19')).toBe('Wed, Aug 19');
    expect(formatDayLabel('2026-03-01')).toBe('Sun, Mar 1');
  });

  it('spells a day out in full', () => {
    expect(formatFullDate('2026-08-14')).toBe('Friday, August 14');
    expect(formatFullDate('2026-02-28')).toBe('Saturday, February 28');
  });
});

/**
 * The "Last backup" row. The timestamps are built from local noon, so the
 * calendar day they fall on is the same in every timezone the suite runs in.
 */
describe('backupAge', () => {
  const noon = (month: number, day: number) => new Date(2026, month - 1, day, 12).toISOString();

  it('says never when there has been no export', () => {
    expect(backupAge(null, '2026-09-26')).toBe('Never');
  });

  it('reads a recent export as a relative day, capitalised', () => {
    expect(backupAge(noon(9, 26), '2026-09-26')).toBe('Today');
    expect(backupAge(noon(9, 25), '2026-09-26')).toBe('Yesterday');
    expect(backupAge(noon(9, 22), '2026-09-26')).toBe('4 days ago');
  });

  it('names the date once it is weeks old', () => {
    expect(backupAge(noon(8, 14), '2026-09-26')).toBe('Aug 14');
  });
});
