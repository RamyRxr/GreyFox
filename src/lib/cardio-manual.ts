import type { CardioKind, DateKey } from '@/types';
import { sessionCalories } from './cardio-energy';
import { parseNumber } from './format';

/**
 * A cardio session written by hand, or a recorded one corrected.
 *
 * The recorder measures everything; here a person types it, so this is where
 * the typing is checked. A session goes into every total and record on the
 * Cardio tab, so a typo — 150 km in thirty minutes — is refused rather than
 * stored as the fastest run of the year.
 */

/** The form's boxes, exactly as typed. */
export interface SessionFormText {
  hours: string;
  minutes: string;
  seconds: string;
  distanceKm: string;
  /** "07:30", "7:30" or "7h30". */
  time: string;
}

export type SessionFormResult =
  | { ok: true; durationSeconds: number; distanceM: number; startMinutes: number }
  | { ok: false; problem: 'duration' | 'distance' | 'speed' | 'time' };

/**
 * Faster than any person moves under their own power, cycling included —
 * past this, the distance or the time was typed wrong.
 */
const MAX_PLAUSIBLE_KMH = 80;

/** A whole, non-negative count from a box; blank is zero. Null when it is not one. */
function count(text: string): number | null {
  if (text.trim() === '') return 0;
  const value = parseNumber(text);
  return value !== null && Number.isInteger(value) && value >= 0 ? value : null;
}

/** "07:30", "7:30" or "7h30" → minutes after midnight. */
function minutesOfDay(text: string): number | null {
  const match = /^\s*(\d{1,2})\s*[:hH.]\s*(\d{2})\s*$/.exec(text);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

export function readSessionForm(text: SessionFormText): SessionFormResult {
  const hours = count(text.hours);
  const minutes = count(text.minutes);
  const seconds = count(text.seconds);
  if (hours === null || minutes === null || seconds === null || minutes > 59 || seconds > 59) {
    return { ok: false, problem: 'duration' };
  }
  const durationSeconds = hours * 3600 + minutes * 60 + seconds;
  if (durationSeconds <= 0) return { ok: false, problem: 'duration' };

  const km = parseNumber(text.distanceKm);
  if (km === null || km <= 0) return { ok: false, problem: 'distance' };
  const distanceM = Math.round(km * 1000);

  if ((distanceM / durationSeconds) * 3.6 > MAX_PLAUSIBLE_KMH) return { ok: false, problem: 'speed' };

  const startMinutes = minutesOfDay(text.time);
  if (startMinutes === null) return { ok: false, problem: 'time' };

  return { ok: true, durationSeconds, distanceM, startMinutes };
}

/**
 * The start as a timestamp: that clock time on that calendar day, in the
 * phone's own time zone — the way a recorded session's start is written.
 */
export function startedAtOn(date: DateKey, startMinutes: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day, Math.floor(startMinutes / 60), startMinutes % 60).toISOString();
}

interface CalorieInputs {
  kind: CardioKind;
  durationSeconds: number;
  distanceM: number;
}

/**
 * The calories to store after a correction.
 *
 * Unchanged distance, time and activity keep the stored figure: a recorded
 * run's calories were added up minute by minute along its route, and one
 * average over the whole session would quietly replace a better number. Any
 * of the three changed, and the old figure no longer describes the session,
 * so it is worked out again as one even effort — the model a session typed
 * by hand uses from the start.
 */
export function caloriesAfterCorrection(
  before: CalorieInputs & { calories: number | null },
  after: CalorieInputs,
  weightKg: number,
): number {
  const unchanged = before.calories !== null
    && before.kind === after.kind
    && before.durationSeconds === after.durationSeconds
    && before.distanceM === after.distanceM;
  if (unchanged) return before.calories as number;
  return sessionCalories(after.kind, weightKg, [{ seconds: after.durationSeconds, metres: after.distanceM }]);
}
