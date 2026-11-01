import { ENGLISH_DATES, FRENCH_DATES } from '../dates';

/**
 * Dates in French. Wrong silently in the worst way: a date that reads fine
 * and names the wrong day. 2026-10-28 is a Wednesday.
 */

const fr = FRENCH_DATES;

describe('French dates', () => {
  test('a list row puts the day before the month, in lower case', () => {
    expect(fr.dayLabel('2026-10-28')).toBe('mer. 28 oct.');
    expect(fr.dayLabel('2026-08-19')).toBe('mer. 19 août');
  });

  test('the date stepper spells it out', () => {
    expect(fr.fullDate('2026-10-28')).toBe('mercredi 28 octobre');
  });

  test('the first of the month is "1er"', () => {
    expect(fr.dayLabel('2026-11-01')).toBe('dim. 1er nov.');
    expect(fr.fullDate('2026-11-01')).toBe('dimanche 1er novembre');
  });

  test('a week inside one month names the month once, at the end', () => {
    expect(fr.weekRange(['2026-10-12', '2026-10-13', '2026-10-18'])).toBe('12 – 18 oct.');
  });

  test('a week across two months names both', () => {
    expect(fr.weekRange(['2026-08-31', '2026-09-06'])).toBe('31 août – 6 sept.');
  });

  test('the week strip letters follow the start of the week', () => {
    expect(fr.weekdayInitials(1)).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
    expect(fr.weekdayInitials(0)).toEqual(['D', 'L', 'M', 'M', 'J', 'V', 'S']);
  });

  test('says how long ago in words', () => {
    const today = '2026-10-28';
    expect(fr.relativeDay('2026-10-28', today)).toBe("aujourd'hui");
    expect(fr.relativeDay('2026-10-27', today)).toBe('hier');
    expect(fr.relativeDay('2026-10-25', today)).toBe('il y a 3 jours');
    expect(fr.relativeDay('2026-10-19', today)).toBe('la semaine dernière');
    expect(fr.relativeDay('2026-10-01', today)).toBe('1er oct.');
  });

  test("a backup's age starts with a capital, and Never is Jamais", () => {
    expect(fr.backupAge(null)).toBe('Jamais');
    expect(fr.backupAge(new Date(2026, 9, 28, 10).toISOString(), '2026-10-28')).toBe("Aujourd'hui");
    expect(fr.backupAge(new Date(2026, 9, 25, 10).toISOString(), '2026-10-28')).toBe('Il y a 3 jours');
  });

  test('month names', () => {
    expect(fr.monthShort('2026-02-10')).toBe('févr.');
    expect(fr.monthLong('2026-02-10')).toBe('février');
  });

  test('a day heading puts the day first, and the first is "1er"', () => {
    expect(fr.dayMonth('2026-08-14')).toBe('14 août');
    expect(fr.dayMonth('2026-11-01')).toBe('1er nov.');
  });

  test('a month heading is lower case, with its year', () => {
    expect(fr.monthYear('2026-08-01')).toBe('août 2026');
    expect(fr.monthYear('2027-01-31')).toBe('janvier 2027');
  });

  test('the year chart has twelve letters, from janvier', () => {
    expect(fr.monthInitials()).toEqual(['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']);
  });
});

describe('English dates are what the app always wrote', () => {
  const en = ENGLISH_DATES;

  test('a list row and the stepper', () => {
    expect(en.dayLabel('2026-10-28')).toBe('Wed, Oct 28');
    expect(en.fullDate('2026-10-28')).toBe('Wednesday, October 28');
  });

  test('relative days and the week range', () => {
    expect(en.relativeDay('2026-10-27', '2026-10-28')).toBe('yesterday');
    expect(en.weekRange(['2026-08-31', '2026-09-06'])).toBe('Aug 31 – Sep 6');
  });

  test('the Graphs headings and the year chart letters', () => {
    expect(en.dayMonth('2026-08-14')).toBe('Aug 14');
    expect(en.dayMonth('2026-11-01')).toBe('Nov 1');
    expect(en.monthYear('2026-08-01')).toBe('August 2026');
    expect(en.monthInitials()).toEqual(['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']);
  });
});
