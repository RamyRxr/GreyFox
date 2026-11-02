import { useEffect } from 'react';
import { Platform } from 'react-native';

import { notificationsModule as Notifications } from '@/features/native';
import { gateNotification } from '@/features/native/notification-gate';
import { currentStrings } from '@/i18n/current';
import { useRestTimer } from '@/stores/rest-timer';

/**
 * Tells you the rest is over when the phone is in your pocket.
 *
 * A JavaScript timer cannot do that: Android pauses the app's JavaScript while
 * the screen is locked. So when a rest starts, a notification is **scheduled**
 * for the moment it ends, and the phone itself delivers it — sound and
 * vibration on its own channel — whether or not the app is running. Pausing,
 * stopping or restarting the rest cancels it; a rest that runs out on its own
 * leaves it to ring.
 *
 * The first time a rest starts, the app asks for permission to post. Refused,
 * the timer still works and still buzzes when the app is open; only the
 * locked-screen alert is lost. Inside Expo Go there is no notifications
 * module, and the same is true.
 */

const CHANNEL_ID = 'rest-timer';
const REST_ID = 'rest-timer-end';
/** Long enough to feel through a pocket; the same shape as the run alerts. */
const VIBRATION = [0, 300, 150, 300];

/** The end time the scheduled alert is for, so a stale one can be recognised. */
let armedFor: number | null = null;
/** Whether permission and the channel were settled in this run of the app. */
let ready: Promise<boolean> | null = null;

/*
  A second line of defence behind cancelling: shown only when it arrives
  within a few seconds of the end it was scheduled for.
*/
gateNotification(REST_ID, () => armedFor !== null && Math.abs(Date.now() - armedFor) < 5_000);

/* Every arm and disarm, in the order asked — see the cardio announcer's queue for why. */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(operation: () => Promise<T>): Promise<T> {
  const next = queue.then(operation, operation);
  queue = next.catch(() => undefined);
  return next;
}

async function prepare(): Promise<boolean> {
  if (Notifications === null) return false;
  try {
    if (Platform.OS === 'android') {
      const words = currentStrings().workout.rest.alert;
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: words.channelName,
        description: words.channelDescription,
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: true,
        vibrationPattern: VIBRATION,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        showBadge: false,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

function arm(endsAt: number, seconds: number): Promise<void> {
  return serial(async () => {
    if (Notifications === null) return;
    ready ??= prepare();
    if (!(await ready)) return;
    try {
      await Notifications.cancelScheduledNotificationAsync(REST_ID);
      const words = currentStrings().workout.rest.alert;
      armedFor = endsAt;
      await Notifications.scheduleNotificationAsync({
        identifier: REST_ID,
        content: { title: words.title, body: words.body(seconds), sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: endsAt,
          channelId: CHANNEL_ID,
        },
      });
    } catch {
      armedFor = null;
    }
  });
}

function disarm(): Promise<void> {
  return serial(async () => {
    armedFor = null;
    if (Notifications === null) return;
    try {
      await Notifications.cancelScheduledNotificationAsync(REST_ID);
    } catch {
      // Nothing scheduled, or the module refused: the gate above still drops it.
    }
  });
}

/**
 * Keeps the scheduled alert in step with the timer. Mounted once, at the root.
 *
 * Watches the end time and the paused flag: a new end time (start, restart,
 * resume) arms; a pause or a stop disarms. A rest that ran out by itself is
 * left alone — its alert is the whole point, and the tick that clears the
 * timer can land a moment before the phone delivers it.
 */
export function useRestAlert(): void {
  const endsAt = useRestTimer((state) => state.clock?.endsAt ?? null);
  const paused = useRestTimer((state) => state.paused);
  const duration = useRestTimer((state) => state.duration);
  const finishedAt = useRestTimer((state) => state.finishedAt);

  useEffect(() => {
    if (endsAt !== null && !paused) {
      void arm(endsAt, duration);
      return;
    }
    if (armedFor !== null && armedFor === finishedAt) return;
    if (armedFor !== null) void disarm();
  }, [endsAt, paused, duration, finishedAt]);
}
