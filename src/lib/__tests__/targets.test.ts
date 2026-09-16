import {
  HOURS_IN_DAY, fitsInDay, freeTargetHours, maxTargetFor, totalTargetHours,
} from '../targets';

/**
 * The 24-hour budget behind the hours targets.
 *
 * A set of targets summing to 30 is not ambitious, it is arithmetic that cannot
 * be satisfied — and a progress bar built on it can never fill. The guard lives
 * here so it is impossible to save an impossible day.
 *
 * The subtle part is the *draft*: while a target is being edited, the category
 * being changed has to be excluded from the running total and its in-progress
 * value counted instead. Double-counting it is the bug this file exists to
 * prevent, and it would only show up as "the editor refuses a number that fits".
 */

const categories = [
  { id: 'sleep', targetHoursPerDay: 8 },
  { id: 'dev', targetHoursPerDay: 5 },
  { id: 'gym', targetHoursPerDay: 1 },
];

describe('totalTargetHours', () => {
  it('sums the saved targets', () => {
    expect(totalTargetHours(categories)).toBe(14);
  });

  it('treats a null target as no claim on the day, not as zero hours saved', () => {
    expect(totalTargetHours([{ id: 'a', targetHoursPerDay: null }])).toBe(0);
    expect(totalTargetHours([])).toBe(0);
  });

  it('substitutes the draft for that category rather than adding to it', () => {
    // dev moves 5 -> 6, so the total moves 14 -> 15. If the saved 5 were still
    // counted the total would read 20 and the editor would refuse valid input.
    expect(totalTargetHours(categories, { id: 'dev', hours: 6 })).toBe(15);
  });

  it('counts a draft for a category that has no saved target yet', () => {
    expect(totalTargetHours(categories, { id: 'new', hours: 2 })).toBe(16);
  });

  it('treats a cleared draft as zero for that category', () => {
    expect(totalTargetHours(categories, { id: 'dev', hours: null })).toBe(9);
  });
});

describe('fitsInDay', () => {
  it('allows a day that is exactly full', () => {
    expect(fitsInDay(categories, { id: 'dev', hours: 15 })).toBe(true);
    expect(totalTargetHours(categories, { id: 'dev', hours: 15 })).toBe(HOURS_IN_DAY);
  });

  it('refuses one hour more than a day', () => {
    expect(fitsInDay(categories, { id: 'dev', hours: 16 })).toBe(false);
  });

  /*
    `freeTargetHours` clamps at zero, so it cannot tell "exactly full" from
    "eight hours over" — which is why the save guard is a separate function.
  */
  it('distinguishes exactly-full from over-full, where free hours cannot', () => {
    expect(freeTargetHours(categories, { id: 'dev', hours: 15 })).toBe(0);
    expect(freeTargetHours(categories, { id: 'dev', hours: 23 })).toBe(0);
    expect(fitsInDay(categories, { id: 'dev', hours: 15 })).toBe(true);
    expect(fitsInDay(categories, { id: 'dev', hours: 23 })).toBe(false);
  });
});

describe('freeTargetHours', () => {
  it('reports what is left of the day', () => {
    expect(freeTargetHours(categories)).toBe(10);
  });

  it('never reports a negative amount of free time', () => {
    expect(freeTargetHours([{ id: 'a', targetHoursPerDay: 30 }])).toBe(0);
  });
});

describe('maxTargetFor', () => {
  it('is what this category could take if it were cleared first', () => {
    // sleep 8 + gym 1 = 9 spoken for by the others, so dev could take 15.
    expect(maxTargetFor(categories, 'dev')).toBe(15);
  });

  it('is zero when the rest of the day is already full', () => {
    const full = [{ id: 'sleep', targetHoursPerDay: 24 }, { id: 'dev', targetHoursPerDay: 0 }];
    expect(maxTargetFor(full, 'dev')).toBe(0);
  });
});
