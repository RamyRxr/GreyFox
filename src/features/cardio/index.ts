import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/cardio';
import type { CardioSession, CardioType } from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

export function useCardioTypes(): CardioType[] {
  return useRows(repo.liveTypesQuery());
}

/** Every type including archived — a past session still names the one it used. */
export function useCardioType(id: string | undefined): CardioType | undefined {
  const types = useRows(repo.allTypesQuery());
  return useMemo(() => types.find((type) => type.id === id), [types, id]);
}

export function useCardioSessions(typeId?: string): CardioSession[] {
  const rows = useRows(repo.sessionsQuery());
  return useMemo(() => {
    const sessions = repo.assembleSessions(rows);
    return typeId ? sessions.filter((session) => session.cardioTypeId === typeId) : sessions;
  }, [rows, typeId]);
}

/**
 * Session counts and distance per activity, derived from the sessions
 * themselves rather than kept as a running total that could drift.
 */
export function useMonthlyTotals(): Record<string, { sessions: number; distanceM: number }> {
  const sessions = useCardioSessions();
  return useMemo(() => {
    const totals: Record<string, { sessions: number; distanceM: number }> = {};
    for (const session of sessions) {
      const current = totals[session.cardioTypeId] ?? { sessions: 0, distanceM: 0 };
      totals[session.cardioTypeId] = {
        sessions: current.sessions + 1,
        distanceM: current.distanceM + session.distanceM,
      };
    }
    return totals;
  }, [sessions]);
}

export function useAddCardioType() {
  return guard(repo.addCardioType);
}

export function useSaveCardioSession() {
  return guard(repo.saveCardioSession);
}

/**
 * Suggested activity names offered when creating a type.
 *
 * Suggestions, not data — nothing is seeded from this and picking one just
 * fills the name field. It outlived `src/mocks/`, which is why it lives here
 * now: it was the only thing in that file that was never fake.
 */
const CARDIO_PRESETS: readonly string[] = [
  'Ride Bike',
  'Sand Beach Running',
  'Walking',
  'Hiking',
  'Swimming',
  'Jump Rope',
];

export function useCardioPresets(): readonly string[] {
  return CARDIO_PRESETS;
}
