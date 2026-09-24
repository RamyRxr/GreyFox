import {
  HOURS_IN_DAY, fitsFrom, fitsInDay, freeTargetHours, maxTargetFor, maxTargetForNew,
  maxTargetFrom, targetsOn, totalTargetHours,
} from '../targets';
import { SINCE_ALWAYS, type TargetHistory } from '../target-history';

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
  { id: 'sleep', hours: 8 },
  { id: 'dev', hours: 5 },
  { id: 'gym', hours: 1 },
];

describe('totalTargetHours', () => {
  it('sums the saved targets', () => {
    expect(totalTargetHours(categories)).toBe(14);
  });

  it('treats a null target as no claim on the day, not as zero hours saved', () => {
    expect(totalTargetHours([{ id: 'a', hours: null }])).toBe(0);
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
    expect(freeTargetHours([{ id: 'a', hours: 30 }])).toBe(0);
  });
});

describe('maxTargetFor', () => {
  it('is what this category could take if it were cleared first', () => {
    // sleep 8 + gym 1 = 9 spoken for by the others, so dev could take 15.
    expect(maxTargetFor(categories, 'dev')).toBe(15);
  });

  it('is zero when the rest of the day is already full', () => {
    const full = [{ id: 'sleep', hours: 24 }, { id: 'dev', hours: 0 }];
    expect(maxTargetFor(full, 'dev')).toBe(0);
  });
});

/*
  The same budget, once goals change over time.

  A goal change covers every day from its start until that category's own next
  change, and the budget has to hold on all of them — not only on the day
  being edited. Other categories may have changes of their own scheduled
  inside that span, and each of those is a day where the sum moves.
*/
describe('over time', () => {
  const ids = ['sleep', 'dev', 'gym'];
  const TODAY = '2026-09-24';

  /** Sleep 8, gym 1 as they always were; dev 5, rising to 10 from October 1. */
  const history: TargetHistory = {
    sleep: [{ effectiveFrom: SINCE_ALWAYS, value: 8 }],
    dev: [
      { effectiveFrom: SINCE_ALWAYS, value: 5 },
      { effectiveFrom: '2026-10-01', value: 10 },
    ],
    gym: [{ effectiveFrom: SINCE_ALWAYS, value: 1 }],
  };

  it('reads each category at the date asked about', () => {
    expect(targetsOn(ids, history, TODAY)).toEqual([
      { id: 'sleep', hours: 8 },
      { id: 'dev', hours: 5 },
      { id: 'gym', hours: 1 },
    ]);
    expect(targetsOn(ids, history, '2026-10-01').find((t) => t.id === 'dev')?.hours).toBe(10);
  });

  /*
    The case the single-day check misses. Today: 16 + 5 + 1 = 22, fits.
    October 1: 16 + 10 + 1 = 27, does not — and the sleep change from today
    covers October 1, because sleep has no later change of its own.
  */
  it('refuses a change that fits today but not on a day a later change starts', () => {
    const draft = { id: 'sleep', from: TODAY, hours: 16 };
    expect(fitsInDay(targetsOn(ids, history, TODAY), draft)).toBe(true);
    expect(fitsFrom(ids, history, draft)).toBe(false);
  });

  it('allows a change that fits on every day it covers', () => {
    // 13 + 10 + 1 = 24 on October 1: exactly full is allowed.
    expect(fitsFrom(ids, history, { id: 'sleep', from: TODAY, hours: 13 })).toBe(true);
  });

  /*
    A change only reaches as far as this category's own next change. Dev's
    change from today stops at its October 1 change, so October 1 does not
    constrain it: that day keeps dev at the 10 already scheduled.
  */
  it("stops checking at this category's own next change", () => {
    // 8 + 15 + 1 = 24 today. After October 1 dev is 10 again, whatever this is.
    expect(fitsFrom(ids, history, { id: 'dev', from: TODAY, hours: 15 })).toBe(true);
    expect(fitsFrom(ids, history, { id: 'dev', from: TODAY, hours: 16 })).toBe(false);
  });

  it('reports the tightest day as the most a change can be', () => {
    // Today leaves 18 for sleep; October 1 leaves only 13.
    expect(maxTargetFrom(ids, history, 'sleep', TODAY)).toBe(13);
    // Dev's change stops before October 1, so only today counts: 24 - 9.
    expect(maxTargetFrom(ids, history, 'dev', TODAY)).toBe(15);
  });

  it('checks a change made on a future day from that day', () => {
    // From October 2, dev is 10: sleep can take 24 - 10 - 1 = 13.
    expect(fitsFrom(ids, history, { id: 'sleep', from: '2026-10-02', hours: 13 })).toBe(true);
    expect(fitsFrom(ids, history, { id: 'sleep', from: '2026-10-02', hours: 14 })).toBe(false);
  });

  it('leaves out categories that are not competing for the day', () => {
    // An archived category is not in `ids`, so its goal claims nothing.
    const withArchived: TargetHistory = {
      ...history,
      old: [{ effectiveFrom: SINCE_ALWAYS, value: 20 }],
    };
    expect(fitsFrom(ids, withArchived, { id: 'sleep', from: TODAY, hours: 13 })).toBe(true);
  });

  /*
    A new category has no later change of its own, so its goal from today
    also covers October 1 — where dev rises to 10. Today leaves 10 free, but
    October 1 leaves only 24 - 8 - 10 - 1 = 5, and that is the real limit.
  */
  it('checks a category with no history yet like any other', () => {
    expect(fitsFrom(ids, history, { id: 'reading', from: TODAY, hours: 5 })).toBe(true);
    expect(fitsFrom(ids, history, { id: 'reading', from: TODAY, hours: 6 })).toBe(false);
    expect(maxTargetFrom(ids, history, 'reading', TODAY)).toBe(5);
  });

  /*
    The add dialog's limit. Today leaves 10 h free, but the new goal also
    covers October 1, where dev's scheduled rise leaves only 5 — and that is
    what the dialog has to refuse above.
  */
  it('gives a brand-new category the tightest day it will cover', () => {
    expect(maxTargetForNew(ids, history, TODAY)).toBe(5);
  });

  it('gives a new category the whole day when nothing else has a goal', () => {
    expect(maxTargetForNew([], {}, TODAY)).toBe(HOURS_IN_DAY);
  });

  it('gives a new category nothing when the day is already fully claimed', () => {
    const full: TargetHistory = { sleep: [{ effectiveFrom: SINCE_ALWAYS, value: 24 }] };
    expect(maxTargetForNew(['sleep'], full, TODAY)).toBe(0);
  });
});
