import { dayHoursWith, entryFitsDay } from '../day-hours';

describe('dayHoursWith', () => {
  it('counts the typed value in place of the category\'s saved one', () => {
    const entries = { dev: 4, sleep: 8, gym: 1.5 };

    expect(dayHoursWith(entries, 'dev', 6)).toBe(15.5);
  });

  it('counts a category with nothing saved yet', () => {
    expect(dayHoursWith({ sleep: 8 }, 'dev', 3)).toBe(11);
  });

  it('treats a cleared value as zero', () => {
    expect(dayHoursWith({ dev: 4, sleep: 8 }, 'dev', null)).toBe(8);
  });

  it('lands on round figures despite binary fractions', () => {
    // 0.1 + 0.2 is 0.30000000000000004 in floating point.
    expect(dayHoursWith({ a: 0.1, b: 0.2 }, 'c', 23.7)).toBe(24);
  });
});

describe('entryFitsDay', () => {
  it('accepts a value that keeps the day under 24 hours', () => {
    expect(entryFitsDay({ sleep: 8, dev: 6 }, 'dev', 9)).toBe(true);
  });

  it('accepts a value that fills the day exactly', () => {
    expect(entryFitsDay({ sleep: 8, dev: 6 }, 'dev', 16)).toBe(true);
  });

  it('accepts exactly 24 hours reached through fractions', () => {
    expect(entryFitsDay({ a: 7.3, b: 8.4 }, 'c', 8.3)).toBe(true);
  });

  it('refuses a value that takes the day past 24 hours', () => {
    expect(entryFitsDay({ sleep: 8, dev: 6 }, 'dev', 16.5)).toBe(false);
  });

  it('refuses a single value longer than a day', () => {
    expect(entryFitsDay({}, 'dev', 30)).toBe(false);
  });

  it('counts every entry on the day, archived categories included', () => {
    // The entries map is the whole day; a category hidden from Today still
    // logged those hours, and the Graphs tab still counts them.
    expect(entryFitsDay({ archived: 5, sleep: 10 }, 'dev', 10)).toBe(false);
  });

  it('always accepts clearing a value', () => {
    expect(entryFitsDay({ sleep: 20, dev: 10 }, 'dev', null)).toBe(true);
  });

  it('accepts lowering a value on a day that is already over', () => {
    // A day saved over 24 before this rule existed must still be fixable one
    // number at a time, or the rule traps the very days it is about.
    expect(entryFitsDay({ sleep: 20, dev: 10 }, 'dev', 8)).toBe(true);
  });

  it('refuses raising a value on a day that is already over', () => {
    expect(entryFitsDay({ sleep: 20, dev: 10 }, 'dev', 11)).toBe(false);
  });
});
