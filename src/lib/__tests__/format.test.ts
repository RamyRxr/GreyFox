import { formatPace, paceSecondsPerKm, parseNumber } from '../format';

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

  it('parses negatives, leaving any floor to the caller', () => {
    expect(parseNumber('-3')).toBe(-3);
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
