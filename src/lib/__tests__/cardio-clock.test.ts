import {
  fixMovingSeconds, movingSecondsAt, pauseClock, resumeClock, startClock,
  STALE_FIX_MS, type RecordingClock,
} from '../cardio-clock';

/**
 * The recording clock.
 *
 * Moving time is read from timestamps, never counted. A `setInterval(+1)`
 * stops the moment Android backgrounds the app, so a run with the screen
 * locked for ten minutes would come back ten minutes short and say nothing.
 * These tests pin the arithmetic that replaces the counter.
 */

const T0 = 1_700_000_000_000;
const s = (seconds: number) => T0 + seconds * 1000;

describe('movingSecondsAt', () => {
  it('counts wall time from the start while running', () => {
    const clock = startClock(T0);
    expect(movingSecondsAt(clock, s(90))).toBe(90);
  });

  it('keeps counting with no tick at all, which is the point', () => {
    // Nothing called between Start and a read 40 minutes later.
    expect(movingSecondsAt(startClock(T0), s(2400))).toBe(2400);
  });

  it('never runs backwards if the clock is read before the start', () => {
    expect(movingSecondsAt(startClock(T0), s(-5))).toBe(0);
  });
});

describe('pause and resume', () => {
  it('stops counting while paused', () => {
    const paused = pauseClock(startClock(T0), s(60));
    expect(movingSecondsAt(paused, s(60))).toBe(60);
    expect(movingSecondsAt(paused, s(600))).toBe(60);
  });

  it('excludes the pause once resumed', () => {
    const paused = pauseClock(startClock(T0), s(60));
    const resumed = resumeClock(paused, s(300));
    // 60 s before the pause, 30 s after it; the 240 s break is not moving time.
    expect(movingSecondsAt(resumed, s(330))).toBe(90);
  });

  it('adds one segment per resume, so no distance is measured across a pause', () => {
    let clock: RecordingClock = startClock(T0);
    expect(clock.segment).toBe(0);
    clock = resumeClock(pauseClock(clock, s(10)), s(20));
    clock = resumeClock(pauseClock(clock, s(30)), s(40));
    expect(clock.segment).toBe(2);
  });

  it('pausing twice is the same as pausing once', () => {
    const once = pauseClock(startClock(T0), s(60));
    const twice = pauseClock(once, s(500));
    expect(twice).toEqual(once);
  });

  it('resuming a running clock changes nothing', () => {
    const running = startClock(T0);
    expect(resumeClock(running, s(100))).toEqual(running);
  });

  it('never mutates the clock it is given', () => {
    const clock = startClock(T0);
    const frozen = { ...clock };
    pauseClock(clock, s(60));
    expect(clock).toEqual(frozen);
  });
});

describe('fixMovingSeconds', () => {
  it('stamps a fix with the moving time at its own timestamp', () => {
    const clock = startClock(T0);
    // Delivered late, in a batch: the fix's own time wins, not the arrival time.
    expect(fixMovingSeconds(clock, s(42), s(50))).toBe(42);
  });

  it('refuses every fix while paused', () => {
    const paused = pauseClock(startClock(T0), s(60));
    expect(fixMovingSeconds(paused, s(61), s(61))).toBeNull();
  });

  it('refuses a stale fix taken well before the stretch began', () => {
    const resumed = resumeClock(pauseClock(startClock(T0), s(60)), s(300));
    expect(fixMovingSeconds(resumed, s(300) - STALE_FIX_MS - 1, s(301))).toBeNull();
  });

  it('clamps a slightly early fix to the start of the stretch', () => {
    const resumed = resumeClock(pauseClock(startClock(T0), s(60)), s(300));
    // A cached fix from 2 s before Resume: where you were when you pressed it.
    expect(fixMovingSeconds(resumed, s(298), s(301))).toBe(60);
  });

  it('clamps a fix stamped in the future to now', () => {
    const clock = startClock(T0);
    expect(fixMovingSeconds(clock, s(100), s(90))).toBe(90);
  });
});
