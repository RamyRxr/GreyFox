import {
  SINCE_ALWAYS, canChangeTargetOn, goalOver, groupTargetChanges, hasEverHadTarget,
  isRedundantChange, targetBefore, targetOn, type TargetChange,
} from '../target-history';

/**
 * Goal history — the goal a day is measured against.
 *
 * This is the rule that stops a goal change rewriting the past. If it is
 * wrong, nothing throws: a past day reads 6 / 7 instead of 6 / 8, which is
 * just as plausible and quietly turns a missed day into a met one. So every
 * boundary here is pinned down exactly.
 */

/** Sleep: 8 h for as long as anyone knows, 7 h from the 20th, no goal from Oct 5. */
const sleep: TargetChange[] = [
  { effectiveFrom: SINCE_ALWAYS, value: 8 },
  { effectiveFrom: '2026-09-20', value: 7 },
  { effectiveFrom: '2026-10-05', value: null },
];

describe('targetOn', () => {
  it('keeps the old goal on every day before a change', () => {
    expect(targetOn(sleep, '2026-01-01')).toBe(8);
    expect(targetOn(sleep, '2026-09-19')).toBe(8);
  });

  it('applies a change from its own day, not the day after', () => {
    expect(targetOn(sleep, '2026-09-20')).toBe(7);
  });

  it('keeps the new goal until the next change', () => {
    expect(targetOn(sleep, '2026-10-04')).toBe(7);
  });

  it('treats a change to null as "no goal from here on", not as zero', () => {
    expect(targetOn(sleep, '2026-10-05')).toBeNull();
    expect(targetOn(sleep, '2027-01-01')).toBeNull();
  });

  it('has no goal before the first change', () => {
    const fromToday: TargetChange[] = [{ effectiveFrom: '2026-09-24', value: 1 }];
    expect(targetOn(fromToday, '2026-09-23')).toBeNull();
    expect(targetOn(fromToday, '2026-09-24')).toBe(1);
  });

  it('has no goal at all for an id with no history', () => {
    expect(targetOn(undefined, '2026-09-24')).toBeNull();
    expect(targetOn([], '2026-09-24')).toBeNull();
  });

  /*
    The query orders the rows, but the answer must not depend on it. An
    ordering assumption is what a later refactor of the query breaks with no
    failure anywhere.
  */
  it('does not depend on the order the changes arrive in', () => {
    const shuffled = [sleep[2], sleep[0], sleep[1]];
    expect(targetOn(shuffled, '2026-09-19')).toBe(8);
    expect(targetOn(shuffled, '2026-09-25')).toBe(7);
    expect(targetOn(shuffled, '2026-10-06')).toBeNull();
  });

  it('keeps a goal of zero as zero rather than as no goal', () => {
    expect(targetOn([{ effectiveFrom: SINCE_ALWAYS, value: 0 }], '2026-09-24')).toBe(0);
  });
});

describe('targetBefore', () => {
  it('is the goal on the previous day, ignoring a change that starts that day', () => {
    expect(targetBefore(sleep, '2026-09-20')).toBe(8);
    expect(targetBefore(sleep, '2026-09-21')).toBe(7);
  });

  it('is null before any change', () => {
    expect(targetBefore(sleep, SINCE_ALWAYS)).toBeNull();
  });
});

describe('isRedundantChange', () => {
  it('is true when the value is already in effect the day before', () => {
    // Setting 7 on the 25th says nothing: the 24th was already 7.
    expect(isRedundantChange(sleep, '2026-09-25', 7)).toBe(true);
  });

  it('is true for putting back the value a change on that same day replaced', () => {
    // The 20th changed 8 -> 7. Setting 8 on the 20th undoes that change.
    expect(isRedundantChange(sleep, '2026-09-20', 8)).toBe(true);
  });

  it('is false for a real change', () => {
    expect(isRedundantChange(sleep, '2026-09-25', 6)).toBe(false);
  });

  it('treats clearing a goal that never existed as redundant', () => {
    expect(isRedundantChange([], '2026-09-24', null)).toBe(true);
  });

  it('treats clearing an existing goal as a real change', () => {
    expect(isRedundantChange(sleep, '2026-09-25', null)).toBe(false);
  });
});

describe('canChangeTargetOn', () => {
  const today = '2026-09-24';

  it('locks every past day', () => {
    expect(canChangeTargetOn('2026-09-23', today)).toBe(false);
    expect(canChangeTargetOn('2025-01-01', today)).toBe(false);
  });

  it('allows today and every later day', () => {
    expect(canChangeTargetOn(today, today)).toBe(true);
    expect(canChangeTargetOn('2026-10-01', today)).toBe(true);
  });

  it('never allows the placeholder start date', () => {
    expect(canChangeTargetOn(SINCE_ALWAYS, today)).toBe(false);
  });
});

describe('goalOver', () => {
  const week = [
    '2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17',
    '2026-09-18', '2026-09-19', '2026-09-20',
  ];

  it('adds up each day with its own goal', () => {
    // Six days at 8, then the 20th at 7.
    expect(goalOver(sleep, week)).toBe(6 * 8 + 7);
  });

  it('counts nothing for days that had no goal yet', () => {
    const fromThursday: TargetChange[] = [{ effectiveFrom: '2026-09-17', value: 8 }];
    // Thursday to Sunday: four days, not seven.
    expect(goalOver(fromThursday, week)).toBe(4 * 8);
  });

  it('is null, not zero, when no day in the range has a goal', () => {
    expect(goalOver([], week)).toBeNull();
    expect(goalOver([{ effectiveFrom: '2026-10-01', value: 8 }], week)).toBeNull();
  });

  it('is zero when the goal genuinely is zero', () => {
    expect(goalOver([{ effectiveFrom: SINCE_ALWAYS, value: 0 }], week)).toBe(0);
  });

  it('is null for an empty range', () => {
    expect(goalOver(sleep, [])).toBeNull();
  });
});

describe('hasEverHadTarget', () => {
  it('is true once any change set a goal, even if a later one removed it', () => {
    expect(hasEverHadTarget(sleep)).toBe(true);
  });

  it('is false with no history, or with only removals', () => {
    expect(hasEverHadTarget(undefined)).toBe(false);
    expect(hasEverHadTarget([{ effectiveFrom: SINCE_ALWAYS, value: null }])).toBe(false);
  });
});

describe('groupTargetChanges', () => {
  it('groups rows by owner and keeps each change', () => {
    const history = groupTargetChanges([
      { ownerId: 'sleep', effectiveFrom: SINCE_ALWAYS, value: 8 },
      { ownerId: 'dev', effectiveFrom: SINCE_ALWAYS, value: 5 },
      { ownerId: 'sleep', effectiveFrom: '2026-09-20', value: 7 },
    ]);

    expect(Object.keys(history).sort()).toEqual(['dev', 'sleep']);
    expect(history.sleep).toHaveLength(2);
    expect(targetOn(history.sleep, '2026-09-21')).toBe(7);
    expect(targetOn(history.dev, '2026-09-21')).toBe(5);
  });
});
