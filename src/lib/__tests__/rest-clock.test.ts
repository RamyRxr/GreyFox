import {
  finishedJustNow, pauseRest, remainingAt, resumeRest, startRest, type RestClock,
} from '../rest-clock';

/**
 * The rest timer's arithmetic. The bug this replaces counted ticks, so a
 * phone locked for a minute came back with a minute still to go; every test
 * here reads the clock instead.
 */

const T0 = 1_700_000_000_000;

describe('startRest', () => {
  test('ends the given number of seconds from now', () => {
    expect(startRest(90, T0)).toEqual({ endsAt: T0 + 90_000, heldSeconds: null });
  });
});

describe('remainingAt', () => {
  const clock = startRest(90, T0);

  test('a fresh timer shows its full length', () => {
    expect(remainingAt(clock, T0)).toBe(90);
  });

  test('rounds up, so the last second shows 1 and not 0', () => {
    expect(remainingAt(clock, T0 + 89_100)).toBe(1);
  });

  test('time passed while the app was asleep still counts', () => {
    // Locked for 70 seconds, no ticks at all: 20 seconds left, not 90.
    expect(remainingAt(clock, T0 + 70_000)).toBe(20);
  });

  test('is over at the end and stays over after it', () => {
    expect(remainingAt(clock, T0 + 90_000)).toBeNull();
    expect(remainingAt(clock, T0 + 600_000)).toBeNull();
  });

  test('a paused timer shows what it held, whatever the time', () => {
    const paused: RestClock = { endsAt: null, heldSeconds: 42 };
    expect(remainingAt(paused, T0 + 999_999)).toBe(42);
  });
});

describe('pause and resume', () => {
  test('pausing keeps the seconds left at that moment', () => {
    const paused = pauseRest(startRest(90, T0), T0 + 30_000);
    expect(paused).toEqual({ endsAt: null, heldSeconds: 60 });
  });

  test('resuming ends that many seconds from the resume', () => {
    const paused = pauseRest(startRest(90, T0), T0 + 30_000);
    const later = T0 + 500_000;
    expect(resumeRest(paused, later)).toEqual({ endsAt: later + 60_000, heldSeconds: null });
  });

  test('pausing an already paused timer changes nothing', () => {
    const paused: RestClock = { endsAt: null, heldSeconds: 12 };
    expect(pauseRest(paused, T0)).toBe(paused);
  });

  test('resuming a running timer changes nothing', () => {
    const running = startRest(90, T0);
    expect(resumeRest(running, T0 + 5_000)).toBe(running);
  });
});

describe('finishedJustNow', () => {
  const clock = startRest(90, T0);

  test('true in the seconds right after the end — the app was open to see it', () => {
    expect(finishedJustNow(clock, T0 + 90_400)).toBe(true);
  });

  test('false long after the end — the phone was locked, the notification already rang', () => {
    expect(finishedJustNow(clock, T0 + 150_000)).toBe(false);
  });

  test('false before the end and for a paused timer', () => {
    expect(finishedJustNow(clock, T0 + 10_000)).toBe(false);
    expect(finishedJustNow({ endsAt: null, heldSeconds: 3 }, T0)).toBe(false);
  });
});
