import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * The two moments the phone answers with a touch, and how each one feels.
 *
 * Kept to a vocabulary of two on purpose: a buzz on every button stops
 * meaning anything. One is a small confirmation — a set is logged — and the
 * other has to be noticed with the phone on a bench — the rest is over.
 *
 * **Every call is allowed to fail silently.** `expo-haptics` is a native
 * module, and an APK built before it was added has no native half: its
 * functions then reject with "unavailable" rather than crash. Feedback is a
 * nicety, so that rejection is swallowed here and nowhere has to think about
 * it. Android's system haptics (`performAndroidHapticsAsync`) also follow the
 * phone's own "touch feedback" setting, so someone who turned it off is not
 * buzzed by this app either.
 */

/** A set was logged: one short, crisp tick. */
export function confirmFeedback(): void {
  const done = Platform.OS === 'android'
    ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm)
    : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  done.catch(() => undefined);
}

/** The rest is over: the pattern meant to be felt through a pocket or a bench. */
export function restOverFeedback(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
