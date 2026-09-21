import { weightMood, weightTrend } from '../body';
import { weightAt, weightOn } from '../volume';

/**
 * What the body card knows about your weight.
 *
 * Silent when wrong in the way dated data always is: every answer looks
 * plausible. A carried-forward weight that stops carrying, or a past day
 * that picks up a reading taken after it, both render as a perfectly
 * ordinary number.
 */
const LOG = [
  { entryDate: '2026-09-01', kg: 82 },
  { entryDate: '2026-09-08', kg: 81 },
];

describe('weightTrend', () => {
  test('carries a weight forward until it is replaced', () => {
    for (const day of ['2026-09-01', '2026-09-04', '2026-09-07']) {
      expect(weightTrend(LOG, day).current).toBe(82);
    }
  });

  test('switches on the day the next one is recorded', () => {
    expect(weightTrend(LOG, '2026-09-08').current).toBe(81);
    expect(weightTrend(LOG, '2026-09-20').current).toBe(81);
  });

  /*
    The one that matters most. A card for a past day must not change because
    of a reading taken afterwards.
  */
  test('never looks forward from a past day', () => {
    expect(weightTrend(LOG, '2026-09-05').current).toBe(82);
    expect(weightTrend(LOG, '2026-09-05').previous).toBeNull();
  });

  test('offers the one before, for the difference', () => {
    expect(weightTrend(LOG, '2026-09-08').previous).toBe(82);
  });

  test('has nothing to compare a first weight against', () => {
    expect(weightTrend(LOG, '2026-09-01').previous).toBeNull();
  });

  test('counts the days since it was set, not since the last entry', () => {
    expect(weightTrend(LOG, '2026-09-05').daysSince).toBe(4);
    expect(weightTrend(LOG, '2026-09-08').daysSince).toBe(0);
  });

  test('is empty before anything has been recorded', () => {
    expect(weightTrend([], '2026-09-05')).toEqual({
      current: null, previous: null, setOn: null, daysSince: 0,
    });
    expect(weightTrend(LOG, '2026-08-01').current).toBeNull();
  });
});

describe('weightMood', () => {
  test('is empty until a weight exists', () => {
    expect(weightMood(weightTrend([], '2026-09-05'))).toBe('empty');
  });

  test('is fresh on the day it was recorded', () => {
    expect(weightMood(weightTrend(LOG, '2026-09-08'))).toBe('fresh');
  });

  test('ages from the next day on', () => {
    expect(weightMood(weightTrend(LOG, '2026-09-09'))).toBe('ageing');
  });
});

describe('weightAt — the honest reading', () => {
  /*
    The bug this exists for. With exactly one weigh-in on record, the earliest
    reading is also the one being edited, so `weightOn`'s "no answer yet, use
    the first one" fallback made every past date inherit whatever was typed
    last: change 82 to 81 today and last Tuesday rescored itself to 81.
  */
  it('says nothing about a day before the first weigh-in', () => {
    const log = [{ entryDate: '2026-09-21', kg: 81 }];

    expect(weightAt(log, '2026-09-14')).toBeNull();
  });

  it('does not let today\'s change reach back past the first reading', () => {
    const before = weightAt([{ entryDate: '2026-09-21', kg: 82 }], '2026-09-14');
    const after = weightAt([{ entryDate: '2026-09-21', kg: 81 }], '2026-09-14');

    expect(before).toBe(after);
  });

  it('keeps the old weight on the days it was in force', () => {
    const log = [{ entryDate: '2026-09-14', kg: 82 }, { entryDate: '2026-09-21', kg: 81 }];

    expect(weightAt(log, '2026-09-14')).toBe(82);
    expect(weightAt(log, '2026-09-18')).toBe(82);
    expect(weightAt(log, '2026-09-20')).toBe(82);
    expect(weightAt(log, '2026-09-21')).toBe(81);
    expect(weightAt(log, '2026-09-28')).toBe(81);
  });

  it('is null when nothing has ever been recorded', () => {
    expect(weightAt([], '2026-09-21')).toBeNull();
  });

  it('still gives volume a number to work with, via weightOn', () => {
    // The guess stays where arithmetic needs one — it just stopped moving.
    expect(weightOn([{ entryDate: '2026-09-21', kg: 81 }], '2026-09-14')).toBe(81);
    expect(weightOn([], '2026-09-14')).toBe(0);
  });
});
