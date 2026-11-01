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

/**
 * The words an alert is written in: one set per language, from the
 * dictionary (`t.cardio.alerts`).
 *
 * Passed in rather than imported, so this module stays pure — the same
 * arithmetic speaks every language, and a test can hear each one. Required,
 * not defaulted to English: a caller that forgot the language would otherwise
 * announce a French run in English and nothing would say so.
 *
 * Each sentence is whole here, as a function of its values, because the
 * languages do not put the pieces in the same order.
 */
export interface AlertWords {
  /** A distance target's amount, from metres: "5.00 km" · "5,00 km". */
  km: (metres: number) => string;
  /** A calorie target's amount: "300 kcal". */
  kcal: (kcal: number) => string;
  /** A duration target's amount, from seconds: "45 min". */
  duration: (seconds: number) => string;
  /** The notification's line for a km, the two times already clocks: "2 km · 12:40 · last km 6:15". */
  kmLine: (km: number, total: string, split: string) => string;
  /** The notification's line for a target: "Target reached · 5.00 km". */
  targetLine: (amount: string) => string;
  /** Spoken counts, each with its unit and its plural: "1 kilometre", "2 hours". */
  kilometres: (count: number) => string;
  calories: (count: number) => string;
  hours: (count: number) => string;
  minutes: (count: number) => string;
  seconds: (count: number) => string;
  /** A km aloud: "2 kilometres. 12 minutes 40 seconds. Last kilometre, 6 minutes 15 seconds." */
  kmSpeech: (distance: string, total: string, split: string) => string;
  /** A target aloud: "Target reached. 5 kilometres." — or "Target reached." with no amount. */
  targetSpeech: (amount: string | null) => string;
}

/** The notification's line: "2 km · 12:40 · last km 6:15", "Target reached · 5.00 km". */
export function alertText(alert: CardioAlert, words: AlertWords): string {
  if (alert.kind === 'km') {
    return words.kmLine(alert.km, clock(alert.totalSeconds), clock(alert.splitSeconds));
  }
  return words.targetLine(targetAmount(alert.target, words));
}

/**
 * The same alert, as a sentence to be read aloud.
 *
 * Words rather than symbols: a speech engine reads "12:40" as a time of day
 * and "·" as nothing at all, and the runner cannot glance at a screen to
 * resolve it.
 */
export function alertSpeech(alert: CardioAlert, words: AlertWords): string {
  if (alert.kind === 'km') {
    return words.kmSpeech(
      words.kilometres(alert.km),
      spokenDuration(alert.totalSeconds, words),
      spokenDuration(alert.splitSeconds, words),
    );
  }
  const target = alert.target;
  switch (target.kind) {
    case 'distance':
      return words.targetSpeech(words.kilometres(Number((target.metres / METRES_PER_KM).toFixed(2))));
    case 'calories':
      return words.targetSpeech(words.calories(Math.round(target.kcal)));
    case 'duration':
      return words.targetSpeech(spokenDuration(target.seconds, words));
    case 'none':
      return words.targetSpeech(null);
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

function targetAmount(target: CardioTarget, words: AlertWords): string {
  switch (target.kind) {
    case 'distance': return words.km(target.metres);
    case 'calories': return words.kcal(target.kcal);
    case 'duration': return words.duration(target.seconds);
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

/** "1 hour 2 minutes 5 seconds", "6 minutes", "45 seconds" — in the words' language. */
function spokenDuration(totalSeconds: number, words: AlertWords): string {
  const safe = Math.max(0, Math.round(finite(totalSeconds)));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const parts = [
    hours > 0 ? words.hours(hours) : null,
    minutes > 0 ? words.minutes(minutes) : null,
    seconds > 0 || safe === 0 ? words.seconds(seconds) : null,
  ];
  return parts.filter((part): part is string => part !== null).join(' ');
}
