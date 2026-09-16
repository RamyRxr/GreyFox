import { useMemo } from 'react';

import { useLoggedDates } from '@/features/days';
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
  // `useLoggedDates` is the one definition of "this day counted". This used to
  // be a second copy of it, which meant the flame and the day circles could
  // answer differently about the same day — and did, as soon as hours moved to
  // SQLite and only one of the two copies was pointed at it.
  const logged = useLoggedDates();
  return useMemo(() => calculateStreak(logged, todayKey()), [logged]);
}
