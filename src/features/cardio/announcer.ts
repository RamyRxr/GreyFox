import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import { alertSpeech, alertText, type CardioAlert } from '@/lib';
import { useCardioRecording } from '@/stores/cardio-recording';

/**
 * How a run alert reaches someone with the phone in a pocket: a notification
 * on its own high-importance channel — sound and a short vibration, heard with
 * the screen off — and the same words read aloud.
 *
 * **What an alert says is decided elsewhere** (`lib/cardio-alerts.ts`, pure
 * and tested). This file only delivers it, and it is the part that cannot run
 * in Node: the channel, the permission, the scheduling, the speech engine.
 *
 * ## One alert at a time
 *
 * Every alert is posted under the same identifier, so the next one replaces
 * the last rather than stacking a column of "1 km, 2 km, 3 km" in the shade.
 * The duration target is the exception that proves it: it is *scheduled*, at
 * Start and at Resume, for the moment moving time will reach it — standing
 * still produces no GPS fixes, so no JavaScript runs to notice the moment,
 * and a scheduled notification is delivered by the OS whether or not any
 * does. It is cancelled at Pause, Finish and Discard.
 */

const CHANNEL_ID = 'cardio-alerts';
/** The alert on screen: each one replaces the one before. */
const ALERT_ID = 'cardio-alert';
/** The duration target, scheduled ahead for the moment it will be reached. */
const TARGET_ID = 'cardio-duration-target';
/** A short double buzz: noticeable in a pocket, over before it is annoying. */
const VIBRATION = [0, 250, 150, 250];

/**
 * Whether a scheduled duration-target alert still means anything: a session
 * is running, and its target is a duration.
 *
 * Not "and not announced yet": in the foreground the app's own timer marks
 * the target announced at the same moment the OS delivers this, and whichever
 * lands first must not silence the other.
 *
 * A second line of defence behind cancelling. If a cancel at Pause, Finish or
 * recovery ever failed, the alert would still arrive — and this is what keeps
 * it from sounding "Target reached" over a session that is paused, finished
 * or gone. (It can only decide while the app is open; see `cancelTargetAlert`
 * for the retry that covers the rest.)
 */
function targetAlertStillDue(): boolean {
  const active = useCardioRecording.getState().active;
  return active !== null
    && active.clock.runningSince !== null
    && active.target.kind === 'duration';
}

/*
  Without a handler, a notification that arrives while the app is open is
  delivered silently. Alerts should sound whether the screen is on or off —
  except a duration alert that is no longer due, which is dropped whole.
*/
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const show = notification.request.identifier !== TARGET_ID || targetAlertStillDue();
    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    };
  },
});

/**
 * Makes the channel and asks for permission to post — at Start, the moment
 * alerts are first needed, not at launch.
 *
 * Resolves true when notifications can be posted. False means the session
 * still records and the alerts are shown and spoken in the app only; the
 * live window says so. Throws nothing: a refusal is an answer, and a failure
 * here is reported the same way, as "in the app only".
 */
export async function prepareAlerts(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Run alerts',
        description: 'Each kilometre, and a reached target, while a cardio session records.',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        enableVibrate: true,
        vibrationPattern: VIBRATION,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        showBadge: false,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

function content(title: string, alert: CardioAlert): Notifications.NotificationContentInput {
  return {
    title,
    body: alertText(alert),
    sound: 'default',
    vibrate: VIBRATION,
    priority: Notifications.AndroidNotificationPriority.HIGH,
  };
}

/**
 * Posts an alert now, replacing the one before. Resolves false when it could
 * not be posted, so the caller can say alerts are in the app only.
 */
export async function notify(title: string, alert: CardioAlert): Promise<boolean> {
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: ALERT_ID,
      content: content(title, alert),
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    });
    return true;
  } catch {
    return false;
  }
}

/** Reads an alert aloud. Queued behind anything still being said. */
export function speak(alert: CardioAlert): void {
  Speech.speak(alertSpeech(alert), { language: 'en' });
}

/**
 * Schedules the duration target's alert for `seconds` from now, replacing any
 * scheduled before. Resolves false when it could not be scheduled.
 */
export async function scheduleTargetAlert(
  title: string,
  alert: CardioAlert,
  seconds: number,
): Promise<boolean> {
  try {
    await Notifications.cancelScheduledNotificationAsync(TARGET_ID);
    await Notifications.scheduleNotificationAsync({
      identifier: TARGET_ID,
      content: content(title, alert),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        // The OS counts whole seconds, and refuses zero.
        seconds: Math.max(1, Math.round(seconds)),
        channelId: CHANNEL_ID,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Cancels the scheduled duration alert — at Pause, so a paused run is not
 * told it finished. Resolves false if it could not, even after a retry.
 *
 * Cancelling an id that was never scheduled is not an error here, so a throw
 * means the cancel itself failed: it is tried once more before giving up, and
 * the handler above still refuses to sound an alert that is no longer due.
 */
export async function cancelTargetAlert(): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await Notifications.cancelScheduledNotificationAsync(TARGET_ID);
      return true;
    } catch {
      // Tried again below; reported to the caller if the retry fails too.
    }
  }
  return false;
}

/**
 * Clears every cardio alert: the one on screen, the scheduled target, and
 * anything still being spoken. At Finish, Discard, and when a killed session
 * is put back — a target scheduled before the kill would otherwise fire over
 * a session that is paused.
 */
export async function clearAlerts(): Promise<void> {
  await cancelTargetAlert();
  try {
    await Notifications.dismissNotificationAsync(ALERT_ID);
    await Notifications.dismissNotificationAsync(TARGET_ID);
  } catch {
    // Already gone, or never shown.
  }
  try {
    await Speech.stop();
  } catch {
    // Nothing was being said.
  }
}
