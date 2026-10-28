import {
  FRENCH_NUMBERS, formatAxisTick, formatCount, formatFieldValue, formatKcal, formatKg, formatMinutes, formatPace, formatSpeed,
  formatTimeOfDay, paceSecondsPerKm, parseNumber, parseSubmittedNumber, plural, round1,
  unsignedText,
} from '../format';

/**
 * Number parsing and pace.
 *
 * Both are places where a wrong answer looks like a plausible one. Pace is
 * `duration ÷ distance` and is computed on read rather than stored, precisely
 * so it cannot go stale — these lock in the divide-by-zero guard that makes
 * that safe.
 */

describe('parseNumber', () => {
  it('parses plain numbers and decimals', () => {
    expect(parseNumber('5')).toBe(5);
    expect(parseNumber('7.5')).toBe(7.5);
    expect(parseNumber('0')).toBe(0);
  });

  it('accepts a comma decimal, because keyboards differ by locale', () => {
    expect(parseNumber('7,5')).toBe(7.5);
  });

  it('trims surrounding whitespace', () => {
    expect(parseNumber('  5  ')).toBe(5);
  });

  /*
    The rule that used to live in a private copy inside the Today screen, so an
    hours *value* and an hours *target* disagreed about what "5." meant.

    `Number('5.')` is 5, so without this the field commits 5 the instant the dot
    is typed and re-renders as "5" — the dot vanishes under the cursor and a
    decimal cannot be entered at all.
  */
  /*
    No amount in this app can be negative, and a minus is a slip rather than a
    value: it is turned into the positive number, not refused. A negative goal
    would otherwise read as hours *freed* and let the other goals pass 24.
  */
  it('turns a negative number into the positive one', () => {
    expect(parseNumber('-5')).toBe(5);
    expect(parseNumber('-7.5')).toBe(7.5);
    expect(parseNumber('-7,5')).toBe(7.5);
    expect(parseNumber('--3')).toBe(3);
  });

  it('reads the typographic minus sign the same way', () => {
    expect(parseNumber('\u22125')).toBe(5);
  });

  it('gives zero, not negative zero, for "-0"', () => {
    expect(Object.is(parseNumber('-0'), 0)).toBe(true);
  });

  it('treats a lone minus as nothing typed yet', () => {
    expect(parseNumber('-')).toBeNull();
  });

  it('treats a trailing dot as incomplete, not as the integer before it', () => {
    expect(parseNumber('5.')).toBeNull();
    expect(parseNumber('5,')).toBeNull();
    expect(parseNumber('5.5')).toBe(5.5);
  });

  it('returns null for blank input rather than zero', () => {
    // "did not log" and "logged nothing" are different facts.
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('   ')).toBeNull();
  });

  it('returns null for nonsense rather than NaN', () => {
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('1.2.3')).toBeNull();
  });

  /*
    This used to read "parses negatives, leaving any floor to the caller", and
    no caller ever set one — so a negative goal went straight through and freed
    hours that were never free. The floor is here now, once, for every caller.
  */
  it('never returns a negative, so no caller has to guard against one', () => {
    expect(parseNumber('-3')).toBe(3);
  });
});

describe('paceSecondsPerKm', () => {
  it('is duration over distance, scaled to a kilometre', () => {
    // 5 km in 25 minutes is 5:00 per km.
    expect(paceSecondsPerKm(1500, 5000)).toBe(300);
  });

  /*
    The guard that matters. A session that has started but not moved would
    otherwise divide by zero and hand `Infinity` to the formatter.
  */
  it('has no pace without distance or duration', () => {
    expect(paceSecondsPerKm(1500, 0)).toBeNull();
    expect(paceSecondsPerKm(0, 5000)).toBeNull();
    expect(paceSecondsPerKm(1500, -1)).toBeNull();
  });
});

describe('formatPace', () => {
  it('renders minutes and zero-padded seconds', () => {
    expect(formatPace(300)).toBe('5:00');
    expect(formatPace(305)).toBe('5:05');
    expect(formatPace(365, ' /km')).toBe('6:05 /km');
  });

  it('shows a dash rather than a number it cannot stand behind', () => {
    expect(formatPace(null)).toBe('—');
    expect(formatPace(0)).toBe('—');
    expect(formatPace(Infinity)).toBe('—');
  });
});

describe('unsignedText', () => {
  /*
    What a numeric field shows while it is typed into. Dropping the sign from
    the text itself, not only from the parsed number, is what keeps the box
    showing the value that is actually saved.
  */
  it('drops every minus sign and leaves the rest alone', () => {
    expect(unsignedText('-5')).toBe('5');
    expect(unsignedText('-7.5')).toBe('7.5');
    expect(unsignedText('\u22123,5')).toBe('3,5');
    expect(unsignedText('12')).toBe('12');
    expect(unsignedText('')).toBe('');
  });
});

describe('parseSubmittedNumber', () => {
  it('takes a trailing separator as complete once the form is submitted', () => {
    expect(parseSubmittedNumber('5.')).toBe(5);
    expect(parseSubmittedNumber('5,')).toBe(5);
  });

  it('keeps zero as zero, which is a goal and not the absence of one', () => {
    expect(parseSubmittedNumber('0')).toBe(0);
  });

  it('is null for a blank field', () => {
    expect(parseSubmittedNumber('')).toBeNull();
    expect(parseSubmittedNumber('   ')).toBeNull();
  });

  it('turns a negative number positive, like parseNumber', () => {
    expect(parseSubmittedNumber('-8')).toBe(8);
    expect(parseSubmittedNumber('-8.')).toBe(8);
  });
});

describe('formatSpeed and formatKcal', () => {
  it('prints one decimal of speed and whole calories', () => {
    expect(formatSpeed(9.14)).toBe('9.1 km/h');
    expect(formatKcal(141.6)).toBe('142 kcal');
  });

  it('never prints NaN, Infinity or a negative', () => {
    expect(formatSpeed(Number.NaN)).toBe('0.0 km/h');
    expect(formatSpeed(Infinity)).toBe('0.0 km/h');
    expect(formatKcal(-3)).toBe('0 kcal');
  });

  it('separates the thousands of a day of calories', () => {
    expect(formatKcal(2450)).toBe('2,450 kcal');
  });
});

describe('round1', () => {
  test('one decimal, without the floating-point tail', () => {
    expect(82.3 + 0.1).not.toBe(82.4);
    expect(round1(82.3 + 0.1)).toBe(82.4);
    expect(round1(12.34)).toBe(12.3);
    expect(round1(7)).toBe(7);
  });
});

describe('formatAxisTick', () => {
  test('whole ticks read whole, halves keep their decimal', () => {
    expect(formatAxisTick(0)).toBe('0');
    expect(formatAxisTick(20)).toBe('20');
    expect(formatAxisTick(2.5)).toBe('2.5');
  });

  test('a tick a hair off whole does not read "20.0"', () => {
    expect(formatAxisTick(20.000000001)).toBe('20');
    expect(formatAxisTick(0.1 + 0.2)).toBe('0.3');
  });

  test('thousands shorten to k, to one decimal', () => {
    expect(formatAxisTick(999)).toBe('999');
    expect(formatAxisTick(1000)).toBe('1k');
    expect(formatAxisTick(1250)).toBe('1.3k');
    expect(formatAxisTick(16800)).toBe('16.8k');
  });
});

describe('formatCount in French', () => {
  const fr = FRENCH_NUMBERS;

  test('separates thousands with a narrow no-break space', () => {
    expect(formatCount(16800, undefined, fr)).toBe('16 800');
    expect(formatCount(1234567, undefined, fr)).toBe('1 234 567');
  });

  test('writes the decimals after a comma', () => {
    expect(formatCount(7.5, undefined, fr)).toBe('7,5');
    expect(formatCount(1234.56, 1, fr)).toBe('1 234,6');
    expect(formatCount(7, 1, fr)).toBe('7,0');
  });

  test('still never prints "-0", and keeps zero in the same style', () => {
    expect(formatCount(-0.0001, 1, fr)).toBe('0,0');
    expect(formatCount(Number.NaN, 1, fr)).toBe('0,0');
  });
});

describe('formatCount', () => {
  test('separates thousands with commas', () => {
    expect(formatCount(999)).toBe('999');
    expect(formatCount(16800)).toBe('16,800');
    expect(formatCount(1234567)).toBe('1,234,567');
  });

  test('with decimals, prints exactly that many', () => {
    expect(formatCount(7, 1)).toBe('7.0');
    expect(formatCount(1234.56, 1)).toBe('1,234.6');
    expect(formatCount(2.5, 0)).toBe('3');
  });

  test('without decimals, prints the value as it was typed, up to three places', () => {
    expect(formatCount(2.25)).toBe('2.25');
    expect(formatCount(12.5)).toBe('12.5');
    expect(formatCount(1200)).toBe('1,200');
    // Floating-point noise is not a decimal anyone typed.
    expect(formatCount(0.1 + 0.2)).toBe('0.3');
  });

  test('keeps a sign, but never prints "-0"', () => {
    expect(formatCount(-1200)).toBe('-1,200');
    expect(formatCount(-0.0001)).toBe('0');
  });

  test('prints zero rather than NaN or Infinity', () => {
    expect(formatCount(Number.NaN)).toBe('0');
    expect(formatCount(Infinity, 1)).toBe('0.0');
  });
});

describe('formatKg and formatFieldValue', () => {
  test('one decimal at most, none on a whole number, thousands separated', () => {
    expect(formatKg(82)).toBe('82 kg');
    expect(formatKg(82.46)).toBe('82.5 kg');
    expect(formatKg(12480)).toBe('12,480 kg');
  });

  test('kcal reads the same here as everywhere else', () => {
    expect(formatFieldValue({ name: 'Kcal', unit: 'kcal' }, 2450.4)).toBe('2,450 kcal');
    expect(formatFieldValue({ name: 'Protein', unit: 'g' }, 41.6)).toBe('42g P');
  });
});

describe('formatTimeOfDay', () => {
  it('prints a local 24-hour time', () => {
    const local = new Date(2026, 8, 23, 7, 41).toISOString();
    expect(formatTimeOfDay(local)).toBe('07:41');
  });

  it('prints nothing for a string that is not a time', () => {
    expect(formatTimeOfDay('not a date')).toBe('');
  });
});

describe('plural', () => {
  test('one is singular', () => {
    expect(plural(1, 'rep')).toBe('rep');
    expect(plural(1, 'set')).toBe('set');
  });

  test('zero and anything above one are plural', () => {
    expect(plural(0, 'session')).toBe('sessions');
    expect(plural(2, 'set')).toBe('sets');
    expect(plural(12, 'rep')).toBe('reps');
  });

  test('takes the plural form when it is not the word plus "s"', () => {
    expect(plural(1, 'category', 'categories')).toBe('category');
    expect(plural(3, 'category', 'categories')).toBe('categories');
    expect(plural(2, 'photo or clip', 'photos and clips')).toBe('photos and clips');
  });
});

describe('formatMinutes', () => {
  test('under an hour is minutes alone', () => {
    expect(formatMinutes(0)).toBe('0m');
    expect(formatMinutes(45)).toBe('45m');
  });

  test('a whole number of hours drops the minutes', () => {
    expect(formatMinutes(120)).toBe('2h');
  });

  test('hours and minutes together', () => {
    expect(formatMinutes(145)).toBe('2h 25m');
  });
});
