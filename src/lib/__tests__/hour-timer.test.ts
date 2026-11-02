import { splitAcrossDays, stopwatchWrites, elapsedClock } from '../hour-timer';

/**
 * The hours stopwatch. Its silent failures: an evening that crosses midnight
 * filed whole on the day it started, time stacked on top of what was already
 * logged and pushing the day past 24 hours, and a forgotten stopwatch adding
 * a day and a half to one date.
 */

/** A local time, as the phone would record it. */
const at = (day: number, hours: number, minutes = 0) => new Date(2026, 9, day, hours, minutes).toISOString();

describe('splitAcrossDays', () => {
  test('within one day, all of it on that day', () => {
    expect(splitAcrossDays(at(27, 14), at(27, 16, 30))).toEqual([{ date: '2026-10-27', hours: 2.5 }]);
  });

  test('across midnight, each day gets its own part', () => {
    expect(splitAcrossDays(at(27, 23), at(28, 1, 30))).toEqual([
      { date: '2026-10-27', hours: 1 },
      { date: '2026-10-28', hours: 1.5 },
    ]);
  });

  test('left running for days, every day in between gets 24 hours', () => {
    const slices = splitAcrossDays(at(27, 22), at(29, 2));
    expect(slices).toEqual([
      { date: '2026-10-27', hours: 2 },
      { date: '2026-10-28', hours: 24 },
      { date: '2026-10-29', hours: 2 },
    ]);
  });

  test('rounds to the hundredth of an hour, and drops what rounds to nothing', () => {
    expect(splitAcrossDays(at(27, 9), at(27, 9, 25))).toEqual([{ date: '2026-10-27', hours: 0.42 }]);
    expect(splitAcrossDays(at(27, 9), new Date(2026, 9, 27, 9, 0, 10).toISOString())).toEqual([]);
  });

  test('an end before the start is nothing, not a negative', () => {
    expect(splitAcrossDays(at(27, 10), at(27, 9))).toEqual([]);
  });
});

describe('stopwatchWrites', () => {
  test('adds to what the category already holds that day', () => {
    expect(stopwatchWrites([{ date: '2026-10-27', hours: 1.5 }], { '2026-10-27': { dev: 2 } }, 'dev'))
      .toEqual([{ date: '2026-10-27', hours: 3.5, added: 1.5, lost: 0 }]);
  });

  test('never takes the day past 24 hours, and says how much did not fit', () => {
    const writes = stopwatchWrites(
      [{ date: '2026-10-27', hours: 3 }],
      { '2026-10-27': { dev: 4, sleep: 18 } },
      'dev',
    );
    // 22 already logged: 2 hours of room.
    expect(writes).toEqual([{ date: '2026-10-27', hours: 6, added: 2, lost: 1 }]);
  });

  test('a day already full gets nothing and is not written', () => {
    expect(stopwatchWrites([{ date: '2026-10-27', hours: 1 }], { '2026-10-27': { sleep: 24 } }, 'dev'))
      .toEqual([{ date: '2026-10-27', hours: 0, added: 0, lost: 1 }]);
  });

  test('a day with nothing logged starts from zero', () => {
    expect(stopwatchWrites([{ date: '2026-10-28', hours: 1.25 }], {}, 'dev'))
      .toEqual([{ date: '2026-10-28', hours: 1.25, added: 1.25, lost: 0 }]);
  });
});

describe('elapsedClock', () => {
  test('reads as h:mm:ss, the running time on the button', () => {
    expect(elapsedClock(at(27, 9), new Date(2026, 9, 27, 10, 5, 7).getTime())).toBe('1:05:07');
  });

  test('under an hour drops the hours', () => {
    expect(elapsedClock(at(27, 9), new Date(2026, 9, 27, 9, 4, 30).getTime())).toBe('4:30');
  });

  test('a clock that is somehow behind the start reads zero', () => {
    expect(elapsedClock(at(27, 9), new Date(2026, 9, 27, 8).getTime())).toBe('0:00');
  });
});
