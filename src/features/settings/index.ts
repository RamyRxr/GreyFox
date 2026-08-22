import { useAppData, useLoggedDates } from '@/stores/app-data';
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
  const dates = useLoggedDates();
  return calculateStreak(dates, todayKey());
}
