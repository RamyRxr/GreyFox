import { formatDuration, formatKcal, formatKm } from './format';
import { targetProgress, type CardioTarget } from './cardio-target';

/**
 * What a run announces: one alert per kilometre, and "target reached".
 *
 * Pure, so it can be tested, and fed by the recorder with the **same**
 * numbers the screen shows — the accepted distance from `acceptFix`, the
 * moving time from the clock, the calories from `timelineCalories`. An alert
 * that disagreed with the screen would be worse than none.
 *
 * ## Exactly once
 *
 * The ledger says what has been announced. It lives in the session's state,
 * and a session restored after the app was killed gets it back from its own
 * saved route (`ledgerForRestore`) rather than from a stored copy: every km
 * the saved route has passed was announced when it was passed. Deriving it is
 * what trap 3 in `docs/principles.md` — never store a derived value — asks for, and it cannot
 * disagree with the route it describes.
 */

/** Where a session stands at one moment. */
export interface AlertProgress {
  distanceM: number;
  movingSeconds: number;
  kcal: number;
}

/** What has been announced so far. */
export interface AlertLedger {
  /** Whole kilometres announced. */
  kmAnnounced: number;
  /** Moving seconds at which the last announced km was reached — where the next split starts. */
  lastKmSeconds: number;
  targetAnnounced: boolean;
}

export const EMPTY_LEDGER: AlertLedger = { kmAnnounced: 0, lastKmSeconds: 0, targetAnnounced: false };

export type CardioAlert =
  | {
    kind: 'km';
    km: number;
    /** Moving seconds from the start to the moment this km was reached. */
    totalSeconds: number;
    /** Moving seconds this km took. */
    splitSeconds: number;
  }
  | {
    kind: 'target';
    target: CardioTarget;
    /** Moving seconds at the moment the target was crossed. */
    atSeconds: number;
  };

const METRES_PER_KM = 1000;

/**
 * The alerts one step crosses, in the order they were crossed, and the
 * ledger after them.
 *
 * A step is the move from one accepted fix to the next. A single step can
 * cross more than one kilometre — a fix after a tunnel — and each gets its
 * own alert, at the moment the straight line between the two fixes passes
 * it. Nothing is announced while paused, and nothing already in the ledger
 * is announced again.
 */
export function alertsForStep(input: {
  before: AlertProgress;
  after: AlertProgress;
  target: CardioTarget;
  ledger: AlertLedger;
  paused: boolean;
}): { alerts: CardioAlert[]; ledger: AlertLedger } {
  const { before, after, target, ledger, paused } = input;
  if (paused) return { alerts: [], ledger };

  const alerts: CardioAlert[] = [];
  let { kmAnnounced, lastKmSeconds, targetAnnounced } = ledger;

  const reachedKm = Math.floor(finite(after.distanceM) / METRES_PER_KM);
  for (let km = kmAnnounced + 1; km <= reachedKm; km += 1) {
    const totalSeconds = crossing(
      before.distanceM, after.distanceM, before.movingSeconds, after.movingSeconds, km * METRES_PER_KM,
    );
    alerts.push({ kind: 'km', km, totalSeconds, splitSeconds: Math.max(0, totalSeconds - lastKmSeconds) });
    kmAnnounced = km;
    lastKmSeconds = totalSeconds;
  }

  if (!targetAnnounced) {
    const progress = targetProgress(target, {
      distanceM: after.distanceM,
      seconds: after.movingSeconds,
      kcal: after.kcal,
    });
    if (progress?.reached) {
      alerts.push({ kind: 'target', target, atSeconds: targetCrossing(target, before, after) });
      targetAnnounced = true;
    }
  }

  return { alerts, ledger: { kmAnnounced, lastKmSeconds, targetAnnounced } };
}

/**
 * The ledger of a session put back after the app was killed: every whole km
 * its saved route has passed, and the target if its saved figures reach it.
 *
 * `kmMarks` are the moments each whole km was reached, from the saved route
 * (`kmMarks` in `cardio-series`), so the next split is measured from the
 * right place.
 */
export function ledgerForRestore(
  progress: AlertProgress,
  target: CardioTarget,
  kmMarks: readonly { metres: number; seconds: number }[],
): AlertLedger {
  const kmAnnounced = Math.min(
    Math.floor(finite(progress.distanceM) / METRES_PER_KM),
    kmMarks.length,
  );
  const reached = targetProgress(target, {
    distanceM: progress.distanceM,
    seconds: progress.movingSeconds,
    kcal: progress.kcal,
  })?.reached ?? false;

  return {
    kmAnnounced,
    lastKmSeconds: kmAnnounced > 0 ? kmMarks[kmAnnounced - 1].seconds : 0,
    targetAnnounced: reached,
  };
}

/* ---------------------------------------------------------------- wording */

/** The notification's line: "2 km · 12:40 · last km 6:15", "Target reached · 5.00 km". */
export function alertText(alert: CardioAlert): string {
  if (alert.kind === 'km') {
    return `${alert.km} km · ${clock(alert.totalSeconds)} · last km ${clock(alert.splitSeconds)}`;
  }
  return `Target reached · ${targetAmount(alert.target)}`;
}

/**
 * The same alert, as a sentence to be read aloud.
 *
 * Words rather than symbols: a speech engine reads "12:40" as a time of day
 * and "·" as nothing at all, and the runner cannot glance at a screen to
 * resolve it.
 */
export function alertSpeech(alert: CardioAlert): string {
  if (alert.kind === 'km') {
    return `${alert.km} ${plural(alert.km, 'kilometre')}. ${spokenDuration(alert.totalSeconds)}. `
      + `Last kilometre, ${spokenDuration(alert.splitSeconds)}.`;
  }
  const target = alert.target;
  switch (target.kind) {
    case 'distance': {
      const km = Number((target.metres / METRES_PER_KM).toFixed(2));
      return `Target reached. ${km} ${plural(km, 'kilometre')}.`;
    }
    case 'calories':
      return `Target reached. ${Math.round(target.kcal)} ${plural(Math.round(target.kcal), 'calorie')}.`;
    case 'duration':
      return `Target reached. ${spokenDuration(target.seconds)}.`;
    case 'none':
      return 'Target reached.';
  }
}

/* ---------------------------------------------------------------- helpers */

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/** When, between two points, a value crossed `mark` — on the straight line between them. */
function crossing(
  fromValue: number, toValue: number, fromSeconds: number, toSeconds: number, mark: number,
): number {
  if (!(toValue > fromValue)) return toSeconds;
  const fraction = Math.min(1, Math.max(0, (mark - fromValue) / (toValue - fromValue)));
  return fromSeconds + fraction * (toSeconds - fromSeconds);
}

function targetCrossing(target: CardioTarget, before: AlertProgress, after: AlertProgress): number {
  switch (target.kind) {
    case 'distance':
      return crossing(before.distanceM, after.distanceM, before.movingSeconds, after.movingSeconds, target.metres);
    case 'calories':
      return crossing(before.kcal, after.kcal, before.movingSeconds, after.movingSeconds, target.kcal);
    case 'duration':
      return target.seconds;
    case 'none':
      return after.movingSeconds;
  }
}

function targetAmount(target: CardioTarget): string {
  switch (target.kind) {
    case 'distance': return formatKm(target.metres);
    case 'calories': return formatKcal(target.kcal);
    case 'duration': return formatDuration(target.seconds);
    case 'none': return '';
  }
}

/** "6:15", or "1:02:05" once there is an hour. */
function clock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(finite(totalSeconds)));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = String(safe % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/** "1 hour 2 minutes 5 seconds", "6 minutes", "45 seconds". */
function spokenDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(finite(totalSeconds)));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const parts = [
    hours > 0 ? `${hours} ${plural(hours, 'hour')}` : null,
    minutes > 0 ? `${minutes} ${plural(minutes, 'minute')}` : null,
    seconds > 0 || safe === 0 ? `${seconds} ${plural(seconds, 'second')}` : null,
  ];
  return parts.filter((part): part is string => part !== null).join(' ');
}

function plural(count: number, word: string): string {
  return count === 1 ? word : `${word}s`;
}
