/**
 * The rest timer's arithmetic: when a rest ends, and how much of it is left.
 *
 * **It stores the end, not a count.** The first version subtracted one every
 * second from a JavaScript interval. Android pauses an app's JavaScript while
 * the screen is locked — which is exactly what happens between sets — so a
 * phone locked for a minute came back with a minute still to go. Here a
 * running timer is the moment it ends, and what is left is always that moment
 * minus the clock, however long nothing ran.
 *
 * Pure, so the rounding and the pause rule are tested rather than watched.
 */

/** A running timer has an end; a paused one holds the seconds it had left. */
export interface RestClock {
  /** Epoch milliseconds the rest ends at. Null while paused. */
  endsAt: number | null;
  /** Whole seconds left when it was paused. Null while running. */
  heldSeconds: number | null;
}

/** How soon after the end the app counts as having seen it happen. */
const JUST_NOW_MS = 2_000;

export function startRest(seconds: number, now: number): RestClock {
  return { endsAt: now + seconds * 1000, heldSeconds: null };
}

/**
 * Whole seconds left, or null once it is over.
 *
 * Rounded up: with 0.4 s to go the clock shows 1, and it reads 0 only when
 * the rest is actually done — at which point the timer is gone instead.
 */
export function remainingAt(clock: RestClock, now: number): number | null {
  if (clock.endsAt === null) return clock.heldSeconds;
  const left = Math.ceil((clock.endsAt - now) / 1000);
  return left > 0 ? left : null;
}

export function pauseRest(clock: RestClock, now: number): RestClock {
  if (clock.endsAt === null) return clock;
  return { endsAt: null, heldSeconds: remainingAt(clock, now) ?? 0 };
}

export function resumeRest(clock: RestClock, now: number): RestClock {
  if (clock.endsAt !== null || clock.heldSeconds === null) return clock;
  return startRest(clock.heldSeconds, now);
}

/**
 * Whether the rest ended within the last moment — so the open app should buzz.
 *
 * A rest that ended a minute ago, while the phone was locked, has already been
 * announced by its notification; buzzing again on unlock would be noise.
 */
export function finishedJustNow(clock: RestClock, now: number): boolean {
  if (clock.endsAt === null) return false;
  const since = now - clock.endsAt;
  return since >= 0 && since < JUST_NOW_MS;
}
