import { useMemo } from 'react';

import { useBodyWeights } from '@/features/body';
import { useCardioSessions } from '@/features/cardio';
import { useAllGymMinutes, useSessionVolume, useWorkoutHistory } from '@/features/gym';
import { useAllHourEntries, useHourCategories, useHourTargets } from '@/features/hours';
import {
  useAllMeals, useAllNutritionEntries, useNutritionFields, useNutritionTargets,
} from '@/features/nutrition';
import { useSettings } from '@/features/settings';
import { useStrings } from '@/i18n';
import { buildPeriodData, type PeriodData, type PeriodInputs } from '@/lib';
import type { GraphView } from '@/types';

export type { PeriodBucket, PeriodData, SeriesTotal } from '@/lib';

/**
 * The Graphs tab's data for one section's period.
 *
 * Only the gathering lives here. The arithmetic is `buildPeriodData` in
 * `lib/period-data.ts`, pure and tested — this hook reads what it needs from
 * the database and hands it over.
 */
export function usePeriodData(period: GraphView, offset: number): PeriodData {
  const categories = useHourCategories();
  const fields = useNutritionFields();
  const hourTargets = useHourTargets();
  const nutritionTargets = useNutritionTargets();
  const hourEntries = useAllHourEntries();
  const meals = useAllMeals();
  const nutritionEntries = useAllNutritionEntries();
  const gymMinutes = useAllGymMinutes();
  const workoutHistory = useWorkoutHistory();
  const sessions = useCardioSessions();
  const bodyWeights = useBodyWeights();
  const settings = useSettings();
  const weekStartsOn = settings.startOfWeek;
  /* The headings and bar letters, in the app's language. */
  const words = useStrings().dates;

  /* See `PeriodInputs.volumeOf` for why this is taken as a hook and passed down. */
  const volumeOf = useSessionVolume();

  return useMemo(() => {
    const input: PeriodInputs = {
      categories, fields, hourTargets, nutritionTargets, hourEntries, meals, nutritionEntries,
      gymMinutes, workoutHistory, volumeOf, sessions, bodyWeights, weekStartsOn, words,
    };
    return buildPeriodData(period, offset, input);
  }, [
    categories, fields, hourTargets, nutritionTargets, hourEntries, meals, nutritionEntries,
    gymMinutes, workoutHistory, volumeOf, sessions, bodyWeights, weekStartsOn, words, period, offset,
  ]);
}
