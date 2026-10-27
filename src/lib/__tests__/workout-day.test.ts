import {
  WORKOUT_IDLE_MS, recoveredWorkoutDate, sessionMinutes, workoutDayAction,
} from '../workout-day';

/**
 * What happens to the workout in progress once its day has passed.
 *
 * Silent when wrong both ways: keep it too long and yesterday's exercises sit
 * in today's workout; settle it too eagerly and a session is closed under
 * someone mid-set, or a day's sets land on the wrong date.
 */

/** Local times, so the tests mean the same wherever they run. */
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);
const iso = (date: Date) => date.toISOString();

describe('workoutDayAction', () => {
  const tuesday9am = at(2026, 10, 27, 9);

  test('keeps an empty session', () => {
    expect(workoutDayAction({ date: null, touchedAt: null, hasLoggedSets: false }, tuesday9am)).toBe('keep');
  });

  test("keeps today's session", () => {
    expect(workoutDayAction(
      { date: '2026-10-27', touchedAt: iso(at(2026, 10, 27, 8)), hasLoggedSets: true }, tuesday9am,
    )).toBe('keep');
  });

  test("discards yesterday's picked exercises when nothing was logged", () => {
    expect(workoutDayAction(
      { date: '2026-10-26', touchedAt: iso(at(2026, 10, 26, 18)), hasLoggedSets: false }, tuesday9am,
    )).toBe('discard');
  });

  test("banks yesterday's session when sets were logged", () => {
    expect(workoutDayAction(
      { date: '2026-10-26', touchedAt: iso(at(2026, 10, 26, 18)), hasLoggedSets: true }, tuesday9am,
    )).toBe('bank');
  });

  test('keeps a session that crossed midnight while it is still being used', () => {
    // Started Monday 23:30, a set typed at 00:10, the app reopened at 00:20.
    expect(workoutDayAction(
      { date: '2026-10-26', touchedAt: iso(at(2026, 10, 27, 0, 10)), hasLoggedSets: true },
      at(2026, 10, 27, 0, 20),
    )).toBe('keep');
  });

  test('settles that session once it has been idle for the threshold', () => {
    const lastSet = at(2026, 10, 27, 0, 10);
    const later = new Date(lastSet.getTime() + WORKOUT_IDLE_MS);
    expect(workoutDayAction(
      { date: '2026-10-26', touchedAt: iso(lastSet), hasLoggedSets: true }, later,
    )).toBe('bank');
  });

  test('settles a session from an earlier day with no record of when it was touched', () => {
    expect(workoutDayAction(
      { date: '2026-10-20', touchedAt: null, hasLoggedSets: false }, tuesday9am,
    )).toBe('discard');
  });

  test('keeps a session dated after today — the clock was moved back', () => {
    expect(workoutDayAction(
      { date: '2026-10-28', touchedAt: iso(at(2026, 10, 28, 8)), hasLoggedSets: true }, tuesday9am,
    )).toBe('keep');
  });
});

describe('recoveredWorkoutDate', () => {
  const now = at(2026, 10, 27, 9);

  test('uses the date the session carries', () => {
    expect(recoveredWorkoutDate({ date: '2026-10-25' }, iso(at(2026, 10, 26, 7)), now)).toBe('2026-10-25');
  });

  test("falls back to the day the session's clock was started", () => {
    expect(recoveredWorkoutDate({ startedAt: iso(at(2026, 10, 26, 18)) }, iso(at(2026, 10, 27, 1)), now))
      .toBe('2026-10-26');
  });

  test('then to the day the draft was last parked', () => {
    expect(recoveredWorkoutDate({}, iso(at(2026, 10, 25, 20)), now)).toBe('2026-10-25');
  });

  test('ignores a date that is not a date', () => {
    expect(recoveredWorkoutDate({ date: 'yesterday' }, iso(at(2026, 10, 25, 20)), now)).toBe('2026-10-25');
  });

  test('is today only when nothing says otherwise', () => {
    expect(recoveredWorkoutDate({}, null, now)).toBe('2026-10-27');
  });
});

describe('sessionMinutes', () => {
  const start = at(2026, 10, 26, 18);

  test('counts to the given end, less time paused', () => {
    expect(sessionMinutes(
      { startedAt: iso(start), pausedAt: null, pausedMs: 10 * 60000 },
      at(2026, 10, 26, 19),
    )).toBe(50);
  });

  test('stops at the pause when the clock is paused', () => {
    expect(sessionMinutes(
      { startedAt: iso(start), pausedAt: iso(at(2026, 10, 26, 18, 45)), pausedMs: 0 },
      at(2026, 10, 27, 9),
    )).toBe(45);
  });

  test('banks a session settled the next day only up to its last change', () => {
    // The clock was left running overnight; the last set was typed at 19:10.
    expect(sessionMinutes(
      { startedAt: iso(start), pausedAt: null, pausedMs: 0 },
      at(2026, 10, 26, 19, 10),
    )).toBe(70);
  });

  test('is zero when the clock was never started', () => {
    expect(sessionMinutes({ startedAt: null, pausedAt: null, pausedMs: 0 }, start)).toBe(0);
  });

  test('is at least one minute for a timed session', () => {
    expect(sessionMinutes({ startedAt: iso(start), pausedAt: null, pausedMs: 0 }, start)).toBe(1);
  });
});
