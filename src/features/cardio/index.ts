import { useAppData } from '@/stores/app-data';
import { cardioPresets } from '@/mocks';
import type { CardioSession, CardioType } from '@/types';

export function useCardioTypes(): CardioType[] {
  return useAppData((state) =>
    state.cardioTypes
      .filter((type) => !type.archivedAt)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  );
}

export function useCardioType(id: string | undefined): CardioType | undefined {
  return useAppData((state) => state.cardioTypes.find((type) => type.id === id));
}

export function useCardioSessions(typeId?: string): CardioSession[] {
  return useAppData((state) =>
    typeId
      ? state.cardioSessions.filter((session) => session.cardioTypeId === typeId)
      : state.cardioSessions,
  );
}

/**
 * Session counts and distance for the current month, derived from the sessions
 * themselves rather than kept as a running total that could drift.
 */
export function useMonthlyTotals(): Record<string, { sessions: number; distanceM: number }> {
  return useAppData((state) => {
    const totals: Record<string, { sessions: number; distanceM: number }> = {};
    for (const session of state.cardioSessions) {
      const current = totals[session.cardioTypeId] ?? { sessions: 0, distanceM: 0 };
      totals[session.cardioTypeId] = {
        sessions: current.sessions + 1,
        distanceM: current.distanceM + session.distanceM,
      };
    }
    return totals;
  });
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
