import type { DateKey } from '@/types';

/**
 * Consecutive days with at least one entry, in any domain.
 *
 * The rule, which the prototype showed but never defined:
 *
 *   - a day counts if *anything* was logged that day — hours, nutrition, a
 *     workout, or a cardio session
 *   - the run ends today if today has something logged, otherwise yesterday,
 *     so an untouched morning does not read as a broken streak
 *
 * Dates are compared as `'YYYY-MM-DD'` strings, never as timestamps. A day is
 * a local calendar date; turning it into an instant is what makes streaks drift
 * across timezones.
 */
export function calculateStreak(loggedDates: Iterable<DateKey>, today: DateKey): number {
  const logged = new Set(loggedDates);
  if (logged.size === 0) return 0;

  // Start at today if it counts, otherwise yesterday — a day still in progress
  // should not break a run.
  let cursor = logged.has(today) ? today : previousDay(today);

  let streak = 0;
  while (logged.has(cursor)) {
    streak += 1;
    cursor = previousDay(cursor);
  }
  return streak;
}

/** One calendar day back, staying in `'YYYY-MM-DD'` throughout. */
export function previousDay(date: DateKey): DateKey {
  const [year, month, day] = date.split('-').map(Number);
  // Month is zero-based here; `day - 1` rolls back over month and year ends.
  const d = new Date(Date.UTC(year, month - 1, day - 1));
  return toDateKey(d);
}

export function toDateKey(date: Date): DateKey {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

/** Today as a local calendar date, not an instant. */
export function todayKey(): DateKey {
  return localDateKey(new Date());
}

/**
 * The local calendar date an instant fell on.
 *
 * For timestamps the app wrote itself — when a backup was made — never for a
 * stored day, which is already a `DateKey` and must not pass through an
 * instant at all (trap 1 in `docs/principles.md`).
 */
export function localDateKey(instant: Date): DateKey {
  return [
    instant.getFullYear(),
    String(instant.getMonth() + 1).padStart(2, '0'),
    String(instant.getDate()).padStart(2, '0'),
  ].join('-');
}
