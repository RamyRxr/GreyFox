import type { DateKey } from '@/types';
import {
  weekSummary, activityStats, activityRecords, sessionsByDay, distanceByDay, distanceByMonth,
  totalsByDay, totalsByMonth,
  type SessionLike,
} from '../cardio-stats';

/**
 * Week and activity aggregates.
 *
 * These read the same rows the Cardio tab shows in a list, so the contract
 * that matters most is the one a list can't show: what happens with zero
 * sessions. A card that reads "0 km average" when nothing has ever been
 * logged is lying by omission — it looks exactly like a real zero-distance
 * activity. `activityStats` returns `null` instead, precisely so the screen
 * can print "—" and mean it.
 */

/** A session, with sensible defaults so each test states only what it's about. */
function session(over: Partial<SessionLike> = {}): SessionLike {
  return {
    cardioTypeId: 'run',
    sessionDate: '2026-01-01',
    startedAt: '2026-01-01T08:00:00.000Z',
    durationSeconds: 1800,
    distanceM: 5000,
    calories: 300,
    ...over,
  };
}

const WEEK: DateKey[] = [
  '2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04',
  '2026-01-05', '2026-01-06', '2026-01-07',
];

describe('weekSummary', () => {
  test('sums distance, duration and calories across the week', () => {
    const sessions = [
      session({ sessionDate: '2026-01-01', distanceM: 5000, durationSeconds: 1800, calories: 300 }),
      session({ sessionDate: '2026-01-03', distanceM: 3000, durationSeconds: 1200, calories: 200 }),
    ];

    const summary = weekSummary(sessions, WEEK, null);

    expect(summary.sessions).toBe(2);
    expect(summary.distanceM).toBe(8000);
    expect(summary.durationSeconds).toBe(3000);
    expect(summary.calories).toBe(500);
  });

  test('filters by type before filtering by date', () => {
    const sessions = [
      session({ cardioTypeId: 'run', sessionDate: '2026-01-01', distanceM: 1000 }),
      session({ cardioTypeId: 'bike', sessionDate: '2026-01-01', distanceM: 9000 }),
    ];

    const summary = weekSummary(sessions, WEEK, 'run');

    expect(summary.sessions).toBe(1);
    expect(summary.distanceM).toBe(1000);
  });

  test('null selects every type', () => {
    const sessions = [
      session({ cardioTypeId: 'run', sessionDate: '2026-01-01', distanceM: 1000 }),
      session({ cardioTypeId: 'bike', sessionDate: '2026-01-01', distanceM: 9000 }),
    ];

    expect(weekSummary(sessions, WEEK, null).distanceM).toBe(10_000);
  });

  test('ignores sessions outside the given dates', () => {
    const sessions = [session({ sessionDate: '2026-02-01' })];

    expect(weekSummary(sessions, WEEK, null).sessions).toBe(0);
  });

  test('two sessions on one day count as one cardio day', () => {
    const sessions = [
      session({ sessionDate: '2026-01-01', durationSeconds: 600 }),
      session({ sessionDate: '2026-01-01', durationSeconds: 900 }),
    ];

    const summary = weekSummary(sessions, WEEK, null);

    expect(summary.sessions).toBe(2);
    expect(summary.cardioDays).toBe(1);
    expect(summary.averageDurationPerDaySeconds).toBe(1500);
  });

  test('a null calorie value counts as zero', () => {
    const sessions = [session({ calories: null })];

    expect(weekSummary(sessions, WEEK, null).calories).toBe(0);
  });

  test('average speed is total distance over total moving time, not an average of averages', () => {
    const sessions = [
      session({ sessionDate: '2026-01-01', distanceM: 5000, durationSeconds: 1800 }),
      session({ sessionDate: '2026-01-02', distanceM: 5000, durationSeconds: 1800 }),
    ];

    const summary = weekSummary(sessions, WEEK, null);

    expect(summary.averageSpeedKmh).toBeCloseTo((10_000 / 3600) * 3.6, 6);
  });

  test('no sessions means null averages, not zero or NaN', () => {
    const summary = weekSummary([], WEEK, null);

    expect(summary.sessions).toBe(0);
    expect(summary.cardioDays).toBe(0);
    expect(summary.averageSpeedKmh).toBeNull();
    expect(summary.averageDurationPerDaySeconds).toBeNull();
  });

  test('sessions with distance but no duration leave average speed null, not Infinity', () => {
    const sessions = [session({ durationSeconds: 0, distanceM: 5000 })];

    expect(weekSummary(sessions, WEEK, null).averageSpeedKmh).toBeNull();
  });
});

describe('activityStats', () => {
  test('no sessions means every field is null, not zero', () => {
    expect(activityStats([], 'run')).toEqual({
      sessions: 0,
      averageDistanceM: null,
      lastSessionDate: null,
      bestDistanceM: null,
      bestDurationSeconds: null,
    });
  });

  test('averages, bests, and the most recent date, scoped to one activity', () => {
    const sessions = [
      session({
        cardioTypeId: 'run', sessionDate: '2026-01-01', startedAt: '2026-01-01T08:00:00.000Z',
        distanceM: 4000, durationSeconds: 1200,
      }),
      session({
        cardioTypeId: 'run', sessionDate: '2026-01-05', startedAt: '2026-01-05T08:00:00.000Z',
        distanceM: 6000, durationSeconds: 2000,
      }),
      session({ cardioTypeId: 'bike', sessionDate: '2026-01-10', distanceM: 20_000 }),
    ];

    const stats = activityStats(sessions, 'run');

    expect(stats.sessions).toBe(2);
    expect(stats.averageDistanceM).toBe(5000);
    expect(stats.lastSessionDate).toBe('2026-01-05');
    expect(stats.bestDistanceM).toBe(6000);
    expect(stats.bestDurationSeconds).toBe(2000);
  });

  test('same-day sessions break the "most recent" tie by start time', () => {
    const sessions = [
      session({ cardioTypeId: 'run', sessionDate: '2026-01-01', startedAt: '2026-01-01T06:00:00.000Z' }),
      session({ cardioTypeId: 'run', sessionDate: '2026-01-01', startedAt: '2026-01-01T18:00:00.000Z' }),
    ];

    expect(activityStats(sessions, 'run').lastSessionDate).toBe('2026-01-01');
  });
});

describe('sessionsByDay', () => {
  test('groups by date, newest first within a day', () => {
    const sessions = [
      session({ sessionDate: '2026-01-01', startedAt: '2026-01-01T06:00:00.000Z' }),
      session({ sessionDate: '2026-01-01', startedAt: '2026-01-01T18:00:00.000Z' }),
      session({ sessionDate: '2026-01-02', startedAt: '2026-01-02T06:00:00.000Z' }),
    ];

    const byDay = sessionsByDay(sessions);

    expect([...byDay.keys()]).toEqual(['2026-01-01', '2026-01-02']);
    expect(byDay.get('2026-01-01')?.map((entry) => entry.startedAt)).toEqual([
      '2026-01-01T18:00:00.000Z',
      '2026-01-01T06:00:00.000Z',
    ]);
  });

  test('an empty list is an empty map', () => {
    expect(sessionsByDay([]).size).toBe(0);
  });

  test('does not mutate the array it was given', () => {
    const sessions = [
      session({ sessionDate: '2026-01-01', startedAt: '2026-01-01T06:00:00.000Z' }),
      session({ sessionDate: '2026-01-01', startedAt: '2026-01-01T18:00:00.000Z' }),
    ];
    const copy = [...sessions];

    sessionsByDay(sessions);

    expect(sessions).toEqual(copy);
  });
});

describe('distanceByDay', () => {
  test('metres per date, zero for days with nothing logged', () => {
    const dates: DateKey[] = ['2026-01-01', '2026-01-02', '2026-01-03'];
    const sessions = [session({ sessionDate: '2026-01-01', distanceM: 4000 })];

    expect(distanceByDay(sessions, null, dates)).toEqual([4000, 0, 0]);
  });

  test('sums multiple sessions on the same day', () => {
    const dates: DateKey[] = ['2026-01-01'];
    const sessions = [
      session({ sessionDate: '2026-01-01', distanceM: 4000 }),
      session({ sessionDate: '2026-01-01', distanceM: 1000 }),
    ];

    expect(distanceByDay(sessions, null, dates)).toEqual([5000]);
  });

  test('filters by type', () => {
    const dates: DateKey[] = ['2026-01-01'];
    const sessions = [
      session({ cardioTypeId: 'run', sessionDate: '2026-01-01', distanceM: 4000 }),
      session({ cardioTypeId: 'bike', sessionDate: '2026-01-01', distanceM: 9000 }),
    ];

    expect(distanceByDay(sessions, 'run', dates)).toEqual([4000]);
    expect(distanceByDay(sessions, null, dates)).toEqual([13_000]);
  });
});

describe('distanceByMonth', () => {
  test('twelve values, metres per month', () => {
    const sessions = [
      session({ sessionDate: '2026-01-15', distanceM: 4000 }),
      session({ sessionDate: '2026-01-20', distanceM: 1000 }),
      session({ sessionDate: '2026-03-01', distanceM: 2000 }),
      session({ sessionDate: '2025-01-15', distanceM: 9999 }), // wrong year — excluded
    ];

    const totals = distanceByMonth(sessions, null, 2026);

    expect(totals).toHaveLength(12);
    expect(totals[0]).toBe(5000);
    expect(totals[1]).toBe(0);
    expect(totals[2]).toBe(2000);
  });

  test('filters by type', () => {
    const sessions = [
      session({ cardioTypeId: 'run', sessionDate: '2026-06-01', distanceM: 5000 }),
      session({ cardioTypeId: 'bike', sessionDate: '2026-06-01', distanceM: 20_000 }),
    ];

    expect(distanceByMonth(sessions, 'run', 2026)[5]).toBe(5000);
    expect(distanceByMonth(sessions, null, 2026)[5]).toBe(25_000);
  });
});

describe('activityRecords', () => {
  /* A session with an id, which the record cards need to open it. */
  const with_ = (id: string, over: Partial<SessionLike> = {}) => ({ ...session(over), id });

  const sessions = [
    with_('a', { sessionDate: '2026-03-02', startedAt: '2026-03-02T07:00:00.000Z', distanceM: 5000, durationSeconds: 1800 }),
    with_('b', { sessionDate: '2026-03-09', startedAt: '2026-03-09T07:00:00.000Z', distanceM: 8000, durationSeconds: 3000 }),
    with_('c', { sessionDate: '2026-03-16', startedAt: '2026-03-16T07:00:00.000Z', distanceM: 4000, durationSeconds: 1200 }),
    with_('x', { cardioTypeId: 'ride', distanceM: 40_000, durationSeconds: 5400 }),
  ];

  test('finds the longest distance, with that session’s duration and date', () => {
    const { longestDistance } = activityRecords(sessions, 'run');
    expect(longestDistance).toMatchObject({ sessionId: 'b', distanceM: 8000, durationSeconds: 3000, sessionDate: '2026-03-09' });
  });

  test('finds the longest duration', () => {
    expect(activityRecords(sessions, 'run').longestDuration?.sessionId).toBe('b');
  });

  test('highest speed is the fastest session’s average speed, not a GPS peak', () => {
    // a: 10.0 km/h, b: 9.6 km/h, c: 12.0 km/h.
    const { highestSpeed } = activityRecords(sessions, 'run');
    expect(highestSpeed?.sessionId).toBe('c');
    expect(highestSpeed?.speedKmh).toBeCloseTo(12, 10);
  });

  test('average speed is total distance over total moving time, not an average of speeds', () => {
    const records = activityRecords(sessions, 'run');
    // 17 km in 6000 s = 10.2 km/h. The mean of the three speeds would be 10.53.
    expect(records.averageSpeedKmh).toBeCloseTo(10.2, 10);
    expect(records.sessions).toBe(3);
    expect(records.totalDistanceM).toBe(17_000);
    expect(records.totalDurationSeconds).toBe(6000);
  });

  test('only counts the activity asked for', () => {
    expect(activityRecords(sessions, 'ride').longestDistance?.sessionId).toBe('x');
  });

  test('gives the first session’s date, for "since March"', () => {
    expect(activityRecords(sessions, 'run').firstSessionDate).toBe('2026-03-02');
  });

  test('keeps the earliest session when two tie — the record was set first', () => {
    const tied = [
      with_('late', { sessionDate: '2026-04-02', startedAt: '2026-04-02T07:00:00.000Z', distanceM: 6000 }),
      with_('early', { sessionDate: '2026-04-01', startedAt: '2026-04-01T07:00:00.000Z', distanceM: 6000 }),
    ];
    expect(activityRecords(tied, 'run').longestDistance?.sessionId).toBe('early');
  });

  test('a session with no time or no distance has no speed to be fastest with', () => {
    const odd = [
      with_('still', { distanceM: 0, durationSeconds: 600 }),
      with_('instant', { distanceM: 500, durationSeconds: 0 }),
    ];
    const records = activityRecords(odd, 'run');
    expect(records.highestSpeed).toBeNull();
    expect(records.averageSpeedKmh).toBeCloseTo(3, 10);
  });

  test('an activity with no sessions has no records, only nulls', () => {
    expect(activityRecords([], 'run')).toEqual({
      sessions: 0,
      totalDistanceM: 0,
      totalDurationSeconds: 0,
      longestDistance: null,
      longestDuration: null,
      highestSpeed: null,
      averageSpeedKmh: null,
      firstSessionDate: null,
    });
  });
});

describe('totalsByDay and totalsByMonth', () => {
  /*
    What each bar of the activity chart stands for: distance, time and how
    many sessions, per day of a week or month, or per month of a year. A day
    with nothing is a zero slot, never missing — a gap in the week is the
    point of drawing a week.
  */
  const sessions = [
    session({ sessionDate: '2026-01-01', distanceM: 5000, durationSeconds: 1800 }),
    session({ sessionDate: '2026-01-01', distanceM: 2000, durationSeconds: 900 }),
    session({ sessionDate: '2026-01-03', distanceM: 3000, durationSeconds: 1200 }),
    session({ sessionDate: '2026-02-10', distanceM: 4000, durationSeconds: 1500 }),
    session({ cardioTypeId: 'ride', sessionDate: '2026-01-02', distanceM: 20_000, durationSeconds: 3600 }),
  ];

  test('sums each day of the period, for one activity', () => {
    const slots = totalsByDay(sessions, 'run', WEEK);
    expect(slots).toHaveLength(7);
    expect(slots[0]).toEqual({ distanceM: 7000, durationSeconds: 2700, sessions: 2 });
    expect(slots[1]).toEqual({ distanceM: 0, durationSeconds: 0, sessions: 0 });
    expect(slots[2]).toEqual({ distanceM: 3000, durationSeconds: 1200, sessions: 1 });
  });

  test('sums every activity when no type is given', () => {
    expect(totalsByDay(sessions, null, WEEK)[1].distanceM).toBe(20_000);
  });

  test('sums each month of a year', () => {
    const months = totalsByMonth(sessions, 'run', 2026);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ distanceM: 10_000, durationSeconds: 3900, sessions: 3 });
    expect(months[1]).toEqual({ distanceM: 4000, durationSeconds: 1500, sessions: 1 });
    expect(months[2]).toEqual({ distanceM: 0, durationSeconds: 0, sessions: 0 });
  });

  test('leaves out other years', () => {
    expect(totalsByMonth(sessions, 'run', 2025).every((slot) => slot.sessions === 0)).toBe(true);
  });
});
