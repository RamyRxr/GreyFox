import { weightAxis, weightMood, weightTrend } from '../body';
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

/*
  The worked example, as it was actually specified: set 82, leave it ten days,
  change it on the eleventh.

  The cases above cover each rule once. This covers them together, because the
  interesting failures are at the joins — a weight that carries but loses its
  `previous`, so the arrows vanish on every day except the one it was typed
  on; or a `daysSince` counted from the last *entry* rather than from the entry
  in force. Both render as an ordinary card.
*/
describe('a weight set once and changed on day 11', () => {
  const log = [
    { entryDate: '2026-09-01', kg: 82 },
    { entryDate: '2026-09-11', kg: 80.5 },
  ];

  test('every day in between still reads 82', () => {
    for (const day of ['2026-09-02', '2026-09-05', '2026-09-10']) {
      expect(weightTrend(log, day).current).toBe(82);
    }
  });

  test('shows no arrows while the first weight is the only one', () => {
    // Nothing to compare against — see the note on `WeightTrend.previous`.
    expect(weightTrend(log, '2026-09-10').previous).toBeNull();
  });

  test('switches on day 11 and stays switched', () => {
    expect(weightTrend(log, '2026-09-11').current).toBe(80.5);
    expect(weightTrend(log, '2026-09-30').current).toBe(80.5);
  });

  /*
    The rule most likely to be got wrong: the difference is a fact about where
    you are, not an event on the day you typed it, so it shows on every day the
    new weight is in force.
  */
  test('carries the difference forward, not just onto the day it was typed', () => {
    for (const day of ['2026-09-11', '2026-09-14', '2026-09-30']) {
      const trend = weightTrend(log, day);
      expect(trend.previous).toBe(82);
      expect(Number((trend.current! - trend.previous!).toFixed(1))).toBe(-1.5);
    }
  });

  test('ages from the weight in force, not from the newest entry', () => {
    expect(weightTrend(log, '2026-09-10').daysSince).toBe(9);
    expect(weightTrend(log, '2026-09-11').daysSince).toBe(0);
    expect(weightTrend(log, '2026-09-14').daysSince).toBe(3);
  });

  test('a past day is unmoved by a later weigh-in', () => {
    const beforeTheChange = [{ entryDate: '2026-09-01', kg: 82 }];

    expect(weightTrend(log, '2026-09-05')).toEqual(
      weightTrend(beforeTheChange, '2026-09-05'),
    );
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

describe('weightAxis — a scale that shows a change of a kilo', () => {
  /** Every gridline the axis would draw, as kilograms. */
  const lines = (axis: ReturnType<typeof weightAxis>) =>
    Array.from({ length: axis.noOfSections + 1 }, (_, index) => axis.offset + index * axis.stepValue);

  test('starts near the lightest reading, not at zero', () => {
    const axis = weightAxis([82, 81.5, 81]);
    expect(axis.offset).toBeGreaterThan(70);
    expect(axis.offset).toBeLessThanOrEqual(81);
  });

  test('every reading sits inside the scale', () => {
    for (const values of [[82, 81.5, 81], [60, 95], [70], [100.4, 100.6]]) {
      const axis = weightAxis(values);
      const all = lines(axis);
      expect(Math.min(...values)).toBeGreaterThanOrEqual(all[0]);
      expect(Math.max(...values)).toBeLessThanOrEqual(all[all.length - 1]);
    }
  });

  test('the top is offset plus the range, as the chart reads it', () => {
    const axis = weightAxis([82, 81]);
    expect(axis.maxValue).toBeCloseTo(axis.noOfSections * axis.stepValue);
  });

  test('gridlines land on round numbers', () => {
    for (const value of lines(weightAxis([82.3, 80.9]))) {
      expect(Math.round(value * 2) / 2).toBeCloseTo(value);
    }
  });

  test('a single reading still gets a scale around it', () => {
    const axis = weightAxis([75]);
    expect(axis.noOfSections).toBeGreaterThanOrEqual(2);
    expect(lines(axis)[0]).toBeLessThan(75);
  });

  test('no readings gives a plain default rather than NaN', () => {
    const axis = weightAxis([]);
    expect(Number.isFinite(axis.offset) && Number.isFinite(axis.maxValue)).toBe(true);
  });
});
