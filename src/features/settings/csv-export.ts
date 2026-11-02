import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useMemo } from 'react';

import { useBodyWeights } from '@/features/body';
import { useCardioSessions, useCardioTypesById } from '@/features/cardio';
import { useWorkoutHistory } from '@/features/gym';
import { useAllHourCategories, useAllHourEntries } from '@/features/hours';
import {
  useAllMeals, useAllNutritionEntries, useArchivedNutritionFields, useNutritionFields,
} from '@/features/nutrition';
import { useStrings } from '@/i18n';
import {
  bodyCsv, cardioCsv, csvDocument, CSV_STYLES, hoursCsv, nutritionCsv, todayKey, workoutsCsv,
  type CsvCell,
} from '@/lib';

/** The areas that each export as one file. */
export type CsvArea = 'hours' | 'nutrition' | 'workouts' | 'cardio' | 'body';
export const CSV_AREAS: readonly CsvArea[] = ['hours', 'nutrition', 'workouts', 'cardio', 'body'];

/**
 * Writes one area as a CSV file and hands it to the share sheet — Drive,
 * email, "Save to Files", wherever a spreadsheet will open it.
 *
 * Into the cache folder, like the backup: once shared it is the phone's
 * problem, and a copy kept inside the app would only take up room.
 *
 * Resolves false when the phone has no share sheet.
 */
async function share(area: CsvArea, text: string, dialogTitle: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  const file = new File(Paths.cache, `greyfox-${area}-${todayKey()}.csv`);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle,
  });
  return true;
}

/**
 * Each area's rows, ready to export, and how many rows of data each holds —
 * so an area with nothing in it can say so instead of sharing a header.
 *
 * Built from the same hooks the screens read, archived categories and values
 * included: a spreadsheet of your history should not lose the columns you
 * stopped tracking.
 */
export function useCsvExports() {
  const t = useStrings();
  const categories = useAllHourCategories();
  const hourEntries = useAllHourEntries();
  const liveFields = useNutritionFields();
  const archivedFields = useArchivedNutritionFields();
  const meals = useAllMeals();
  const nutritionEntries = useAllNutritionEntries();
  const workouts = useWorkoutHistory();
  const sessions = useCardioSessions();
  const typesById = useCardioTypesById();
  const weights = useBodyWeights();

  const tables = useMemo((): Record<CsvArea, CsvCell[][]> => {
    const headers = t.data.csv;
    return {
      hours: hoursCsv(categories, hourEntries, headers),
      nutrition: nutritionCsv([...liveFields, ...archivedFields], meals, nutritionEntries, headers),
      workouts: workoutsCsv(workouts, headers),
      cardio: cardioCsv(sessions, (id) => typesById.get(id)?.name ?? '', headers),
      body: bodyCsv(weights, headers),
    };
  }, [
    t, categories, hourEntries, liveFields, archivedFields, meals, nutritionEntries,
    workouts, sessions, typesById, weights,
  ]);

  return {
    /** Rows of data in an area, not counting its header. */
    count: (area: CsvArea) => tables[area].length - 1,
    exportArea: (area: CsvArea) =>
      share(area, csvDocument(tables[area], CSV_STYLES[t.language]), t.settings.backup.csv.shareTitle),
  };
}
