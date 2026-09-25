import type { DateKey } from '@/types';
import {
  weekSummary, activityStats, sessionsByDay, distanceByDay, distanceByMonth,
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
