import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { cardioPresets } from '@/mocks';
import type { CardioSession, CardioType } from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

export function useCardioTypes(): CardioType[] {
  const types = useAppData((state) => state.cardioTypes);
  return useMemo(
    () =>
      types
        .filter((type) => !type.archivedAt)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [types],
  );
}

export function useCardioType(id: string | undefined): CardioType | undefined {
  const types = useAppData((state) => state.cardioTypes);
  return useMemo(() => types.find((type) => type.id === id), [types, id]);
}

export function useCardioSessions(typeId?: string): CardioSession[] {
  const sessions = useAppData((state) => state.cardioSessions);
  return useMemo(
    () =>
      typeId
        ? sessions.filter((session) => session.cardioTypeId === typeId)
        : sessions,
    [sessions, typeId],
  );
}

/**
 * Session counts and distance per activity, derived from the sessions
 * themselves rather than kept as a running total that could drift.
 */
export function useMonthlyTotals(): Record<string, { sessions: number; distanceM: number }> {
  const sessions = useAppData((state) => state.cardioSessions);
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
  return useAppData((state) => state.addCardioType);
}

export function useSaveCardioSession() {
  return useAppData((state) => state.saveCardioSession);
}

/** Suggested activity names offered when creating a type. */
export function useCardioPresets(): readonly string[] {
  return cardioPresets;
}
