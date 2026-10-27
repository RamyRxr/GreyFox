import type { DateKey } from '@/types';
import { localDateKey } from './streak';

/**
 * Which day the workout in progress belongs to, and what happens when that
 * day is over.
 *
 * The session used to have no day at all. It was "the workout in progress"
 * until Finish or Cancel, so exercises picked on Monday were still today's
 * workout on Tuesday — and finishing on Tuesday recorded Monday's sets under
 * Tuesday, which is the one thing a day in this app must never do (trap 1 in
 * `docs/principles.md`). Now a session carries the day it started, and once
 * that day has passed it is settled by these rules. Pure, so they are tested.
 */

/**
 * How long a session from an earlier day must sit untouched before it is
 * settled.
 *
 * Without it, a session started at 23:30 would be closed under someone still
 * logging sets at 00:10. Three hours is longer than any break between sets and
 * shorter than a night's sleep.
 */
export const WORKOUT_IDLE_MS = 3 * 60 * 60 * 1000;

/**
 * - `keep`: it is still this session's day, or it is still being used.
 * - `bank`: its day is over and sets were logged — save it, on its own day.
 * - `discard`: its day is over and nothing was logged — a plan that did not
 *   happen, with nothing in it worth keeping.
 */
export type WorkoutDayAction = 'keep' | 'bank' | 'discard';

export interface WorkoutDayFacts {
  /** The day the session belongs to; null for an empty session. */
  date: DateKey | null;
  /** When it last changed, as an ISO timestamp. */
  touchedAt: string | null;
  /** Whether any set holds real numbers — see `toWorkoutSets`. */
  hasLoggedSets: boolean;
}

export function workoutDayAction(facts: WorkoutDayFacts, now: Date): WorkoutDayAction {
  if (facts.date === null) return 'keep';
  // A later date can only be a clock moved back; nothing to settle.
  if (facts.date >= localDateKey(now)) return 'keep';

  const touched = facts.touchedAt === null ? Number.NaN : Date.parse(facts.touchedAt);
  if (now.getTime() - touched < WORKOUT_IDLE_MS) return 'keep';

  return facts.hasLoggedSets ? 'bank' : 'discard';
}

/**
 * The day of a session parked before sessions carried one.
 *
 * Those drafts exist on phones today, and the day has to come from somewhere:
 * the day its clock was started if it was, otherwise the day it was last
 * parked — the draft's own save time, the latest moment it is known to have
 * been in use. Only with neither is it today, which leaves it as it was.
 */
export function recoveredWorkoutDate(
  parked: { date?: unknown; startedAt?: unknown },
  parkedAt: string | null,
  now: Date,
): DateKey {
  if (typeof parked.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parked.date)) {
    return parked.date;
  }
  for (const instant of [parked.startedAt, parkedAt]) {
    if (typeof instant !== 'string') continue;
    const time = Date.parse(instant);
    if (!Number.isNaN(time)) return localDateKey(new Date(time));
  }
  return localDateKey(now);
}

/**
 * Minutes trained, excluding time paused, up to `until`.
 *
 * `until` is now for a session being finished. For one settled after its day,
 * it is the last time the session changed — the last set typed is the best
 * evidence of when training stopped. Counting to now instead would bank the
 * whole night as gym time.
 *
 * At least one minute for a session that was timed, so real work does not
 * bank as zero; zero when the clock was never started — a session logged
 * after the fact rather than timed.
 */
export function sessionMinutes(
  clock: { startedAt: string | null; pausedAt: string | null; pausedMs: number },
  until: Date,
): number {
  if (!clock.startedAt) return 0;
  const end = clock.pausedAt ? Date.parse(clock.pausedAt) : until.getTime();
  const elapsed = end - Date.parse(clock.startedAt) - clock.pausedMs;
  return Math.max(1, Math.round(elapsed / 60000));
}
