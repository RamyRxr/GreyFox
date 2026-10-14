import Constants from 'expo-constants';
import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/settings';
import { useLoggedDates } from '@/features/days';
import { calculateStreak, todayKey } from '@/lib';
import type { Settings } from '@/types';

/**
 * The app's version, as `app.json` gives it to the build.
 *
 * It was typed into the Settings screen as "1.0.0", which is right until the
 * day the version changes and nothing on that screen does.
 */
export const APP_VERSION: string = Constants.expoConfig?.version ?? '—';

/**
 * Preferences, as screens see them.
 *
 * One row in SQLite, written by the first-run seed. The subscription keeps it
 * fresh; the synchronous read covers `useLiveQuery`'s first render, which is
 * always empty — and a screen reading `settings.startOfWeek` off nothing would
 * crash on launch rather than merely look wrong.
 */
export function useSettings(): Settings {
  const rows = useRows(repo.settingsQuery());
  return useMemo(
    () => (rows.length > 0 ? repo.assembleSettings(rows[0]) : repo.readSettings()),
    [rows],
  );
}

export function useUpdateSettings() {
  return guard(repo.updateSettings);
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
