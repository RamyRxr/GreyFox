/**
 * The recording clock: moving time from timestamps, and pauses as segments.
 *
 * ## Why there is no counter
 *
 * The recording screen used to add one to a number every second. JS timers
 * stop when Android backgrounds the app, so the moment the screen locked the
 * counter froze, and a 40-minute run came back as however long the screen
 * happened to stay on. Nothing said so: it was simply a shorter number.
 *
 * Here the clock holds two things: the moving time already banked, and the
 * instant the current stretch began. Moving time at any moment is the bank
 * plus however long ago that was. Reading it an hour later with nothing
 * having ticked in between gives the right answer, because nothing needed to
 * tick.
 *
 * ## Why a resume starts a new segment
 *
 * Distance is measured between consecutive fixes. The last fix before a pause
 * and the first one after it can be a kilometre apart, the walk to the café
 * and back, and measuring between them would add that kilometre to a run that
 * was stopped. A new segment makes the first fix after Resume a fresh origin
 * (see `acceptFix`), and it is also what lets the map draw a gap instead of a
 * straight line across the break.
 */

export interface RecordingClock {
  /** Moving seconds banked before the current stretch. */
  movingBaseSeconds: number;
  /** Epoch ms the current stretch began. Null while paused. */
  runningSince: number | null;
  /** 0, then +1 at every resume. */
  segment: number;
}

/**
 * How far before the current stretch a fix may be stamped and still count.
 *
 * A location provider hands back a cached position the moment updates start,
 * stamped a moment earlier. A few seconds old, it is where you were when you
 * pressed Resume, which is a fine origin. Much older, it is somewhere you
 * were before the pause, and accepting it would pin the new segment's origin
 * to the wrong place.
 */
export const STALE_FIX_MS = 5000;

export function startClock(now: number): RecordingClock {
  return { movingBaseSeconds: 0, runningSince: now, segment: 0 };
}

/** Moving seconds at `now`, pauses excluded. Never negative. */
export function movingSecondsAt(clock: RecordingClock, now: number): number {
  if (clock.runningSince === null) return clock.movingBaseSeconds;
  return clock.movingBaseSeconds + Math.max(0, (now - clock.runningSince) / 1000);
}

/** Banks the current stretch. Pausing a paused clock changes nothing. */
export function pauseClock(clock: RecordingClock, now: number): RecordingClock {
  if (clock.runningSince === null) return clock;
  return { ...clock, movingBaseSeconds: movingSecondsAt(clock, now), runningSince: null };
}

/** Starts a new stretch, and with it a new segment. Resuming a running clock changes nothing. */
export function resumeClock(clock: RecordingClock, now: number): RecordingClock {
  if (clock.runningSince !== null) return clock;
  return { ...clock, runningSince: now, segment: clock.segment + 1 };
}

/**
 * The moving time to stamp a fix with, or null to refuse it.
 *
 * Read at the fix's **own** timestamp rather than when it arrived: background
 * updates can be delivered in a batch, seconds after they were taken, and
 * stamping them all with the arrival time would bunch the whole batch onto one
 * instant on the charts.
 *
 * Refused while paused, and when stale (see `STALE_FIX_MS`). Clamped to the
 * start of the stretch and to `now`, so a clock skew between the location
 * provider and the phone can never produce a moving time outside the one the
 * clock is showing.
 */
export function fixMovingSeconds(
  clock: RecordingClock,
  fixTimestamp: number,
  now: number,
): number | null {
  if (clock.runningSince === null) return null;
  if (fixTimestamp < clock.runningSince - STALE_FIX_MS) return null;

  const stamped = Math.min(Math.max(fixTimestamp, clock.runningSince), now);
  return movingSecondsAt(clock, stamped);
}
