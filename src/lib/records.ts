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

export interface Milestone {
  id: string;
  label: string;
  hint: string;
  achieved: boolean;
}

/**
 * Round-number milestones.
 *
 * Deliberately not only PRs: "50th workout" and "30-day streak" reward turning
 * up, which is the behaviour the app is actually trying to encourage. A PR
 * rewards a good day; a milestone rewards a good month.
 */
export function milestones(input: {
  workouts: number;
  sessions: number;
  longestRunM: number;
  streak: number;
}): Milestone[] {
  return [
    milestone('workouts-10', '10 workouts', input.workouts >= 10, `${input.workouts}/10 logged`),
    milestone('workouts-50', '50 workouts', input.workouts >= 50, `${input.workouts}/50 logged`),
    milestone('run-10k', 'First 10 km', input.longestRunM >= 10_000,
      `Best ${(input.longestRunM / 1000).toFixed(1)} km`),
    milestone('streak-7', '7-day streak', input.streak >= 7, `${input.streak}/7 days`),
    milestone('streak-30', '30-day streak', input.streak >= 30, `${input.streak}/30 days`),
    milestone('cardio-25', '25 sessions', input.sessions >= 25, `${input.sessions}/25 done`),
  ];
}

function milestone(id: string, label: string, achieved: boolean, hint: string): Milestone {
  return { id, label, hint, achieved };
}
