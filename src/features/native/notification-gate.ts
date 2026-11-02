import { notificationsModule as Notifications } from './index';

/**
 * What the app does with a notification that arrives while it is open.
 *
 * Without a handler, Android delivers it silently. With this one it shows and
 * sounds — unless the feature that scheduled it says it is no longer due. A
 * scheduled alert can outlive what it was for: a cardio duration target whose
 * session was paused, a rest that was stopped. Cancelling is the first line of
 * defence; this is the second, for a cancel that did not land in time.
 *
 * Each feature registers a check for its own notification identifier, so
 * this file knows nothing about runs or rests, and adding a third kind of
 * alert touches only that kind's own file. A notification with no check —
 * the daily reminder — is always shown.
 *
 * There is one handler for the whole app; setting it twice would replace the
 * first. It is set when this file loads, which is when the first feature that
 * schedules anything loads it.
 */

const gates = new Map<string, () => boolean>();

/** Registers whether the notification with this identifier should still be shown. */
export function gateNotification(identifier: string, stillDue: () => boolean): void {
  gates.set(identifier, stillDue);
}

Notifications?.setNotificationHandler({
  handleNotification: async (notification) => {
    const gate = gates.get(notification.request.identifier);
    const show = gate === undefined || gate();
    return {
      shouldShowBanner: show,
      shouldShowList: show,
      shouldPlaySound: show,
      shouldSetBadge: false,
    };
  },
});
