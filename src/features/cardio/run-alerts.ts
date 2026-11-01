import {
  alertsPrepared, cancelTargetAlert, clearAlerts, notify, prepareAlerts, scheduleTargetAlert, speak,
} from './announcer';
import { currentStrings } from '@/i18n/current';
import {
  alertsForStep, alertText, kmMarks, ledgerForRestore, movingSecondsAt, timelineCalories,
  type AlertLedger, type AlertProgress, type CardioAlert, type TrackState,
} from '@/lib';
import { useCardioRecording, type ActiveRecording } from '@/stores/cardio-recording';

/**
 * When the run alerts fire, for the session being recorded.
 *
 * The recorder calls in at each accepted fix and at each control; this decides
 * what that step announces (`alertsForStep`, pure) and hands it to the
 * announcer. It never decides *what* is said, and it never delivers anything
 * itself — the two ends are tested and native respectively, and this is the
 * wiring between them.
 *
 * ## Where the numbers come from
 *
 * Distance is the accepted distance from `acceptFix`, moving time is the
 * clock's, and calories are `timelineCalories` over the same samples — the
 * three things the live window shows, computed the same way, so an alert can
 * never announce a number the screen does not.
 */

/** A duration target heard more than this late is not spoken: it is old news by then. */
const LATE_SECONDS = 5;

/** Where the session stood at the last accepted fix — the "before" of the next step. */
let lastProgress: AlertProgress = { distanceM: 0, movingSeconds: 0, kcal: 0 };
/** Fires at the moment a duration target is reached, when JavaScript is running to hear it. */
let durationTimer: ReturnType<typeof setTimeout> | null = null;

const read = (): ActiveRecording | null => useCardioRecording.getState().active;

function update(change: Partial<ActiveRecording>): void {
  const active = read();
  if (active) useCardioRecording.setState({ active: { ...active, ...change } });
}

/** Where a session stands at a moving time, from its accepted samples. */
function progressAt(active: ActiveRecording, track: TrackState, movingSeconds: number): AlertProgress {
  return {
    distanceM: track.distanceM,
    movingSeconds,
    kcal: timelineCalories(
      { samples: track.samples, durationSeconds: movingSeconds, distanceM: track.distanceM },
      active.kind,
      active.weightKg,
    ),
  };
}

/**
 * Sends each alert on its way: a notification, the words aloud, the banner.
 *
 * The duration target is not posted here: it was scheduled for this moment
 * and the OS is posting it already. It is spoken only when heard on time.
 *
 * The banner is written in the app's language as it is now — the same words
 * the notification and the voice use for this alert.
 */
function deliver(active: ActiveRecording, alerts: readonly CardioAlert[], movingNow: number): string | null {
  const words = currentStrings().cardio.alerts;
  let banner: string | null = null;
  for (const alert of alerts) {
    const scheduled = alert.kind === 'target' && alert.target.kind === 'duration';
    const late = movingNow - (alert.kind === 'km' ? alert.totalSeconds : alert.atSeconds) > LATE_SECONDS;

    if (!scheduled && !active.alertsOnlyInApp) {
      void notify(active.typeName, alert).then((posted) => {
        if (!posted) update({ alertsOnlyInApp: true });
      });
    }
    if (!(scheduled && late)) speak(alert);
    banner = alertText(alert, words);
  }
  return banner;
}

/**
 * The alerts crossed between the last accepted fix and this one, delivered,
 * and the fields the recorder should write back.
 */
export function alertsAtFix(
  active: ActiveRecording,
  track: TrackState,
  movingSeconds: number,
  now: number,
): Pick<ActiveRecording, 'ledger' | 'lastAlert'> {
  const after = progressAt(active, track, movingSeconds);
  const { alerts, ledger } = alertsForStep({
    before: lastProgress,
    after,
    target: active.target,
    ledger: active.ledger,
    paused: active.clock.runningSince === null,
  });
  lastProgress = after;

  if (alerts.length === 0) return { ledger, lastAlert: active.lastAlert };
  const banner = deliver(active, alerts, movingSeconds);
  return { ledger, lastAlert: banner === null ? active.lastAlert : { text: banner, at: now } };
}

/* ------------------------------------------------------------ duration */

function clearDurationTimer(): void {
  if (durationTimer !== null) clearTimeout(durationTimer);
  durationTimer = null;
}

/**
 * Seconds until a session's duration target, or null when there is nothing
 * to wait for: another session, paused, no duration target, or announced.
 */
function secondsToTarget(sessionId: string): number | null {
  const active = read();
  if (!active || active.sessionId !== sessionId) return null;
  if (active.target.kind !== 'duration' || active.ledger.targetAnnounced) return null;
  if (active.clock.runningSince === null) return null;
  const remaining = active.target.seconds - movingSecondsAt(active.clock, Date.now());
  return remaining > 0 ? remaining : null;
}

/**
 * Schedules the duration target for the moment moving time will reach it —
 * as an OS notification, which arrives whether or not any JavaScript runs,
 * and as a timer, which marks it announced and shows the banner when some
 * does. Nothing when there is no duration target, it is already announced, or
 * the session is paused.
 */
async function armDurationTarget(): Promise<void> {
  clearDurationTimer();
  const active = read();
  if (!active || active.target.kind !== 'duration') return;
  const { sessionId } = active;
  const remaining = secondsToTarget(sessionId);
  if (remaining === null) return;

  durationTimer = setTimeout(onDurationReached, remaining * 1000);
  if (!active.alertsOnlyInApp) {
    const alert: CardioAlert = { kind: 'target', target: active.target, atSeconds: active.target.seconds };
    // The wait is measured again when the schedule's turn in the queue comes.
    const scheduled = await scheduleTargetAlert(active.typeName, alert, () => secondsToTarget(sessionId));
    if (!scheduled) update({ alertsOnlyInApp: true });
  }
}

function onDurationReached(): void {
  durationTimer = null;
  const active = read();
  if (!active || active.clock.runningSince === null) return;
  const now = Date.now();
  // A step with no new fix: the distance is where it was, the time has moved on.
  update(alertsAtFix(active, active.track, movingSecondsAt(active.clock, now), now));
}

/* ------------------------------------------------------------ lifecycle */

/** At Start, before any fix can arrive: a new session starts from nothing. */
export function resetAlerts(): void {
  clearDurationTimer();
  lastProgress = { distanceM: 0, movingSeconds: 0, kcal: 0 };
}

/**
 * At Start, once the location prompt is answered — two permission prompts at
 * once is one too many — the channel, the notification permission, and the
 * duration target if there is one.
 */
export async function beginAlerts(sessionId: string): Promise<void> {
  // Finished or discarded before the location prompt was answered: no prompt for a run that is over.
  if (read()?.sessionId !== sessionId) return;
  const allowed = await prepareAlerts();
  if (read()?.sessionId !== sessionId) return;
  update({ alertsOnlyInApp: !allowed });
  await armDurationTarget();
}

/**
 * At Resume: the channel and permission checked again, then the duration
 * target scheduled for the time that is left.
 *
 * Checked again because a session put back after a crash never passed
 * through Start in this run of the app — it may have been started on a build
 * that had no alert channel at all, and a notification posted to a channel
 * that does not exist is dropped without a word. Only once per run of the
 * app, though: a Resume after a Start has nothing new to ask.
 */
export async function resumeAlerts(): Promise<void> {
  if (!alertsPrepared()) {
    const allowed = await prepareAlerts();
    update({ alertsOnlyInApp: !allowed });
  }
  await armDurationTarget();
}

/** At Pause: a paused run is not told it reached a duration it is not moving through. */
export function pauseAlerts(): void {
  clearDurationTimer();
  void cancelTargetAlert();
}

/** At Finish and Discard: every cardio alert cleared. */
export function endAlerts(): void {
  clearDurationTimer();
  lastProgress = { distanceM: 0, movingSeconds: 0, kcal: 0 };
  void clearAlerts();
}

/**
 * For a session put back after the app was killed: what it had already
 * announced, rebuilt from its own saved route, and any alert scheduled before
 * the kill cancelled — it would fire over a session that is now paused.
 */
export function restoreAlerts(active: ActiveRecording, movingSeconds: number): AlertLedger {
  clearDurationTimer();
  void clearAlerts();
  lastProgress = progressAt(active, active.track, movingSeconds);
  const timeline = {
    samples: active.track.samples,
    durationSeconds: movingSeconds,
    distanceM: active.track.distanceM,
  };
  return ledgerForRestore(lastProgress, active.target, kmMarks(timeline));
}
