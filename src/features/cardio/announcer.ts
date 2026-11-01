import type { NotificationContentInput } from 'expo-notifications';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import { notificationsModule as Notifications } from '@/features/native';
import { builtInName } from '@/i18n/built-in';
import { currentStrings } from '@/i18n/current';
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
 *
 * Inside Expo Go there is no notifications module (see `features/native`):
 * every post reports that it could not be posted, so the live window says the
 * alerts are in the app only — and they are still spoken.
 *
 * ## In the app's language, read at the moment of speaking
 *
 * Every word here — the channel's name, the notification, the voice and the
 * language it speaks in — comes from `currentStrings()` when the alert goes
 * out, never from a value read when this file loaded: a run started in English
 * and switched to French halfway announces its next kilometre in French.
 */

const CHANNEL_ID = 'cardio-alerts';
/** The alert on screen: each one replaces the one before. */
const ALERT_ID = 'cardio-alert';
/** The duration target, scheduled ahead for the moment it will be reached. */
const TARGET_ID = 'cardio-duration-target';
/** A short double buzz: noticeable in a pocket, over before it is annoying. */
const VIBRATION = [0, 250, 150, 250];

/*
  The scheduled target's operations, one after another. Every schedule and
  every cancel addresses the same identifier and none is instant, so a quick
  Resume then Pause could otherwise have the resume's schedule land after the
  pause's cancel — re-arming "Target reached" for a session that is paused.
  In a queue, what was asked for last is what happens last.
*/
let targetQueue: Promise<unknown> = Promise.resolve();

function serialTarget<T>(operation: () => Promise<T>): Promise<T> {
  const next = targetQueue.then(operation, operation);
  targetQueue = next.catch(() => undefined);
  return next;
}

/** Whether the channel and the permission have been settled in this run of the app. */
let prepared = false;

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
Notifications?.setNotificationHandler({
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
  if (Notifications === null) return false;
  try {
    if (Platform.OS === 'android') {
      const channel = currentStrings().cardio.alertChannel;
      // Setting it again renames it, so the phone's own settings follow the language too.
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: channel.name,
        description: channel.description,
        importance: Notifications.AndroidImportance.HIGH,
        /*
          No `sound`: a channel without one already plays the phone's default
          notification sound. Given 'default', Android looks for a sound file of
          that name, logs an error when there is none, and only then falls back
          to the same default.
        */
        enableVibrate: true,
        vibrationPattern: VIBRATION,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        showBadge: false,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    prepared = true;
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

/**
 * True once `prepareAlerts` has run in this run of the app — so a Resume
 * after a Start does not ask again, and a Resume of a session put back after
 * a crash (which never passed through Start) still does.
 */
export function alertsPrepared(): boolean {
  return prepared;
}

/**
 * A notification for an alert, titled with the activity. `activity` is its
 * stored name, shown in the app's language if it is still a built-in one.
 */
function content(activity: string, alert: CardioAlert): NotificationContentInput {
  const t = currentStrings();
  return {
    title: builtInName(t.language, 'cardioType', activity),
    body: alertText(alert, t.cardio.alerts),
    sound: 'default',
    vibrate: VIBRATION,
    // `AndroidNotificationPriority.HIGH`, written out so building the content needs no module.
    priority: 'high',
  };
}

/**
 * Posts an alert now, replacing the one before. Resolves false when it could
 * not be posted, so the caller can say alerts are in the app only.
 */
export async function notify(activity: string, alert: CardioAlert): Promise<boolean> {
  if (Notifications === null) return false;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: ALERT_ID,
      content: content(activity, alert),
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    });
    return true;
  } catch {
    return false;
  }
}

/** Reads an alert aloud, in the app's language. Queued behind anything still being said. */
export function speak(alert: CardioAlert): void {
  const t = currentStrings();
  Speech.speak(alertSpeech(alert, t.cardio.alerts), { language: t.cardio.speechLanguage });
}

/**
 * Schedules the duration target's alert, replacing any scheduled before.
 * Resolves false when it could not be scheduled.
 *
 * `secondsFromNow` is asked **inside the queue**, at the moment of
 * scheduling, and returns null when the alert is no longer wanted — the
 * session paused, finished, or reached the target while this waited its
 * turn. A wait in the queue therefore never schedules a stale alert, nor one
 * timed from a moment that has passed.
 */
export function scheduleTargetAlert(
  activity: string,
  alert: CardioAlert,
  secondsFromNow: () => number | null,
): Promise<boolean> {
  return serialTarget(async () => {
    const seconds = secondsFromNow();
    if (seconds === null) return true;
    if (Notifications === null) return false;
    try {
      await Notifications.cancelScheduledNotificationAsync(TARGET_ID);
      await Notifications.scheduleNotificationAsync({
        identifier: TARGET_ID,
        content: content(activity, alert),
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
  });
}

/**
 * Cancels the scheduled duration alert — at Pause, so a paused run is not
 * told it finished. Resolves false if it could not, even after a retry.
 *
 * Cancelling an id that was never scheduled is not an error here, so a throw
 * means the cancel itself failed: it is tried once more before giving up, and
 * the handler above still refuses to sound an alert that is no longer due.
 */
export function cancelTargetAlert(): Promise<boolean> {
  return serialTarget(async () => {
    // Nothing can have been scheduled without the module.
    if (Notifications === null) return true;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await Notifications.cancelScheduledNotificationAsync(TARGET_ID);
        return true;
      } catch {
        // Tried again below; reported to the caller if the retry fails too.
      }
    }
    return false;
  });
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
    await Notifications?.dismissNotificationAsync(ALERT_ID);
    await Notifications?.dismissNotificationAsync(TARGET_ID);
  } catch {
    // Already gone, or never shown.
  }
  try {
    await Speech.stop();
  } catch {
    // Nothing was being said.
  }
}
