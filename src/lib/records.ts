import type { CardioSession, WorkoutSet } from '@/types';

import { paceSecondsPerKm } from './format';

/**
 * Personal records.
 *
 * A PR is derived by comparing against everything that came before it, never
 * stored — a stored "best" would go stale the first time an old set was
 * corrected downward, and nothing would notice.
 */

/** True when `weightKg` beats every set in `history`. */
export function isWeightRecord(weightKg: number, history: readonly WorkoutSet[]): boolean {
  if (weightKg <= 0) return false;
  return history.every((set) => set.weightKg < weightKg);
}

export interface CardioRecords {
  /** Session id with the longest distance. */
  longestId: string | null;
  /** Session id with the fastest pace, among sessions with real distance. */
  fastestId: string | null;
}

export function findCardioRecords(sessions: readonly CardioSession[]): CardioRecords {
  let longest: CardioSession | null = null;
  let fastest: CardioSession | null = null;
  let fastestPace = Infinity;

  for (const session of sessions) {
    if (session.distanceM <= 0) continue;
    if (!longest || session.distanceM > longest.distanceM) longest = session;

    const pace = paceSecondsPerKm(session.durationSeconds, session.distanceM);
    if (pace !== null && pace < fastestPace) {
      fastestPace = pace;
      fastest = session;
    }
  }

  // A single session is trivially both records, which is not worth a badge.
  if (sessions.length < 2) return { longestId: null, fastestId: null };
  return { longestId: longest?.id ?? null, fastestId: fastest?.id ?? null };
}
