import {
  previousWeek, weekCardioKm, weekGymVolume, weekHoursByCategory, weekLabel,
} from '@/mocks';

/**
 * Weekly rollups for the Home tab.
 *
 * These are the one part of the app still reading sample data rather than
 * anything the user has entered, because a real rollup needs history — and
 * history needs persistence. They sit behind hooks anyway so the chart screens
 * never import `@/mocks`: when date bucketing lands in `src/lib/dates.ts` and
 * queries land in `src/db`, only this file changes.
 */

/** Hours per category per day for the current week, in category order. */
export function useWeekHours(): Record<string, number[]> {
  return weekHoursByCategory;
}

/** Volume in kilograms per day; `planned` marks a session from a template. */
export function useWeekGymVolume(): { day: number; kg: number; planned: boolean }[] {
  return weekGymVolume;
}

/** Kilometres per day for the current week. */
export function useWeekCardioKm(): number[] {
  return weekCardioKm;
}

/** The human label for the period being shown, e.g. "Aug 12 – 18". */
export function useWeekLabel(): string {
  return weekLabel;
}

/** Last week's totals, for the week-over-week deltas on Home. */
export function usePreviousWeek(): { hours: number; gymKg: number; cardioKm: number } {
  return previousWeek;
}
