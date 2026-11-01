import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';

import { currentStrings } from '@/i18n/current';
import { flushRecording, reconcileLocation, recoverRecording } from './recorder';

/**
 * A cardio session the app was killed in the middle of, put back paused —
 * and, while one runs, the unflushed route written the moment the app leaves
 * the foreground, which is when Android is most likely to reclaim it.
 *
 * Recovery failing does **not** close the gate. The row stays in the
 * database, where a later launch can try again; locking the whole app out
 * over one unreadable run would be the larger loss. It is said, though, not
 * swallowed.
 */
export function useCardioRecovery(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    try {
      recoverRecording();
    } catch (error) {
      Alert.alert(
        currentStrings().cardio.recorder.recoveryFailed,
        error instanceof Error ? error.message : String(error),
      );
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') flushRecording();
      if (state === 'active') reconcileLocation();
    });
    return () => subscription.remove();
  }, [ready]);
}
