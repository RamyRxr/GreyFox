import { useMemo } from 'react';

import { useAppData } from '@/stores/app-data';
import { calculateStreak, todayKey } from '@/lib';
import type { Settings } from '@/types';

export function useSettings(): Settings {
  return useAppData((state) => state.settings);
}

export function useUpdateSettings() {
  return useAppData((state) => state.updateSettings);
}

/**
 * The flame on every root screen.
 *
 * Computed, never stored — a stored counter would need updating from four
 * different write paths and would be wrong the first time one was missed.
 */
export function useStreak(): number {
  const hourEntries = useAppData((state) => state.hourEntries);
  const meals = useAppData((state) => state.meals);
  const sessions = useAppData((state) => state.cardioSessions);

  return useMemo(() => {
    const dates = new Set<string>();
    for (const [date, day] of Object.entries(hourEntries)) {
      if (Object.keys(day).length > 0) dates.add(date);
    }
    for (const [date, day] of Object.entries(meals)) {
      if (day.length > 0) dates.add(date);
    }
    for (const session of sessions) dates.add(session.sessionDate);
    return calculateStreak(dates, todayKey());
  }, [hourEntries, meals, sessions]);
}
