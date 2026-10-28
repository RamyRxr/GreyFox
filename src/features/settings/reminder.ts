import { useEffect } from 'react';
import { Platform } from 'react-native';

import { readSettings } from '@/db/repositories/settings';
import { notificationsModule as Notifications } from '@/features/native';
import { useStrings, type Strings } from '@/i18n';
import { reminderClock } from '@/lib';
import type { Settings } from '@/types';

/**
 * What the reminder says, in the app's language.
 *
 * Passed in, because the notification is scheduled with the phone ahead of
 * time: whatever words it was scheduled with are the words it will show,
 * whatever language the app is in by then. So a change of language
 * reschedules it — see `useReminderSync`.
 */
type ReminderWords = Strings['reminder'];

/**
 * The daily "log today" reminder, as the phone schedules it.
 *
 * Whether it is on and when it fires live in the settings row; this is the
 * part that cannot run in Node — the channel, the permission, and the one
 * repeating notification. It is local: nothing is sent anywhere, and the phone
 * delivers it whether or not the app is open.
 *
 * **One notification, under one identifier.** Every schedule replaces the last,
 * so changing the time can never leave yesterday's time firing as well.
 *
 * Inside Expo Go there is no notifications module (see `features/native`):
 * nothing is scheduled or cancelled, and switching the reminder on is answered
 * `unavailable`.
 */

const CHANNEL_ID = 'daily-reminder';
const REMINDER_ID = 'daily-log-reminder';

/*
  One after another. Each tap of the time stepper reschedules, and none of it
  is instant: two quick taps could otherwise land out of order and leave the
  earlier time scheduled. In a queue, the last thing asked for is what stays.
*/
let queue: Promise<unknown> = Promise.resolve();

function serial<T>(operation: () => Promise<T>): Promise<T> {
  const next = queue.then(operation, operation);
  queue = next.catch(() => undefined);
  return next;
}

/** Its own channel, so it can be silenced on the phone without silencing the run alerts. */
async function ensureChannel(words: ReminderWords): Promise<void> {
  if (Platform.OS !== 'android' || Notifications === null) return;
  // Setting it again renames it, so the phone's own settings follow the language too.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: words.channelName,
    description: words.channelDescription,
    importance: Notifications.AndroidImportance.DEFAULT,
    showBadge: false,
  });
}

/**
 * What the phone said when asked to allow notifications.
 *
 * `blocked` means it will not ask again — the answer is in the phone's own
 * settings now, and the screen says so rather than asking into a void.
 * `unavailable` means this app cannot schedule notifications at all: it is
 * running inside Expo Go.
 */
export type ReminderPermission = 'granted' | 'denied' | 'blocked' | 'unavailable';

/**
 * Asks to post notifications — when the switch is turned on, never at launch.
 * A reminder nobody asked for is not one to request permission for.
 */
export async function allowReminder(words: ReminderWords): Promise<ReminderPermission> {
  if (Notifications === null) return 'unavailable';
  await ensureChannel(words);
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'blocked';
  const asked = await Notifications.requestPermissionsAsync();
  if (asked.granted) return 'granted';
  return asked.canAskAgain ? 'denied' : 'blocked';
}

/** Schedules the reminder for every day at `minutes` after midnight, replacing any other. */
export function scheduleReminder(minutes: number, words: ReminderWords): Promise<void> {
  return serial(async () => {
    if (Notifications === null) return;
    await ensureChannel(words);
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
    const { hour, minute } = reminderClock(minutes);
    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: {
        title: words.title,
        body: words.body,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: CHANNEL_ID,
      },
    });
  });
}

/** Stops the reminder. */
export function cancelReminder(): Promise<void> {
  return serial(async () => {
    if (Notifications === null) return;
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  });
}

/**
 * Makes the phone's schedule match the settings. Run at launch.
 *
 * The settings row is what is true; the phone's schedule is a copy of it, and
 * copies drift — a restored backup brings a row that says "on" to a phone with
 * nothing scheduled, and clearing the app's data drops the schedule but not a
 * restored row. Rescheduling at every launch is one call, and it settles all of
 * it. It never asks for permission: if that was taken away, the schedule waits
 * silently until it is given back, and the switch in Settings still says on.
 */
export function syncReminder(
  settings: Pick<Settings, 'reminderEnabled' | 'reminderMinutes'>,
  words: ReminderWords,
): Promise<void> {
  return settings.reminderEnabled
    ? scheduleReminder(settings.reminderMinutes, words)
    : cancelReminder();
}

/**
 * The daily reminder rescheduled from the settings row, so the phone's copy of
 * it cannot drift — a restored backup, or cleared app data, would otherwise
 * leave the switch and the schedule saying different things. See
 * `syncReminder`. Quiet on failure: the next launch tries again, and nothing
 * here is worth an alert before the app has even opened.
 *
 * Mounted inside the language provider, and run again whenever the language
 * changes: a reminder scheduled in English would otherwise keep arriving in
 * English after the app had switched to French.
 */
export function useReminderSync() {
  const words = useStrings().reminder;
  useEffect(() => {
    syncReminder(readSettings(), words).catch(() => undefined);
  }, [words]);
}
