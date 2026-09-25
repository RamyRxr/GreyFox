import { parseNumber } from './format';

/**
 * A session's target, as one value rather than three columns.
 *
 * The table stores a target as `target_distance_m`, `target_duration_seconds`
 * and `target_calories`, all nullable, which can in principle hold two targets
 * at once. The app never means that — the target step is single-select — so
 * everything above the repository works with this union instead, and the only
 * place the columns are read or written is the pair of functions below.
 *
 * Canonical units, as everywhere (trap 2): metres, seconds, kcal. Kilometres
 * and minutes exist only on screen.
 */
export type CardioTarget =
  | { kind: 'none' }
  | { kind: 'distance'; metres: number }
  | { kind: 'duration'; seconds: number }
  | { kind: 'calories'; kcal: number };

/** Which of the four the target step has selected. */
export type TargetKind = CardioTarget['kind'];

/** The target step's input boxes, exactly as typed. */
export interface TargetInput {
  kcal: string;
  km: string;
  hours: string;
  minutes: string;
}

const MINUTES_PER_HOUR = 60;

/**
 * What the target step's boxes add up to, or null while they are not a
 * target yet — which is what keeps Start disabled.
 *
 * **Zero or empty is not a target.** A bar measured against zero is full
 * before the run starts, and a target of 0.4 kcal rounds to one of zero in
 * its integer column. Minutes run 0–59 and must be whole, because the hours
 * box beside them is where more time goes; an empty box beside a filled one
 * reads as zero, so "45 min" needs no hours typed.
 */
export function targetFromInput(kind: TargetKind, input: TargetInput): CardioTarget | null {
  switch (kind) {
    case 'none':
      return { kind: 'none' };

    case 'calories': {
      const kcal = parseNumber(input.kcal);
      return kcal !== null && Math.round(kcal) >= 1 ? { kind: 'calories', kcal: Math.round(kcal) } : null;
    }

    case 'distance': {
      const km = parseNumber(input.km);
      const metres = km === null ? 0 : Math.round(km * 1000);
      return metres >= 1 ? { kind: 'distance', metres } : null;
    }

    case 'duration': {
      const hours = input.hours.trim() === '' ? 0 : parseNumber(input.hours);
      const minutes = input.minutes.trim() === '' ? 0 : parseNumber(input.minutes);
      if (hours === null || minutes === null) return null;
      if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
      if (minutes < 0 || minutes >= MINUTES_PER_HOUR) return null;
      const seconds = (hours * MINUTES_PER_HOUR + minutes) * 60;
      return seconds > 0 ? { kind: 'duration', seconds } : null;
    }
  }
}

export interface TargetColumns {
  targetDistanceM: number | null;
  targetDurationSeconds: number | null;
  targetCalories: number | null;
}

/** The three columns for a target, exactly one of them set. */
export function targetColumns(target: CardioTarget): TargetColumns {
  return {
    targetDistanceM: target.kind === 'distance' ? target.metres : null,
    // Both integer columns: rounded here so the database never truncates.
    targetDurationSeconds: target.kind === 'duration' ? Math.round(target.seconds) : null,
    targetCalories: target.kind === 'calories' ? Math.round(target.kcal) : null,
  };
}

/**
 * The target a saved session was recorded against.
 *
 * Zero reads as no target: the target step never writes one, and a bar
 * measured against zero would be permanently full.
 */
export function targetFromColumns(columns: TargetColumns): CardioTarget {
  if (columns.targetDistanceM !== null && columns.targetDistanceM > 0) {
    return { kind: 'distance', metres: columns.targetDistanceM };
  }
  if (columns.targetDurationSeconds !== null && columns.targetDurationSeconds > 0) {
    return { kind: 'duration', seconds: columns.targetDurationSeconds };
  }
  if (columns.targetCalories !== null && columns.targetCalories > 0) {
    return { kind: 'calories', kcal: columns.targetCalories };
  }
  return { kind: 'none' };
}

export interface SessionSoFar {
  distanceM: number;
  /** Moving seconds. */
  seconds: number;
  kcal: number;
}

export interface TargetProgress {
  /** 0–1, for the bar. Never above 1: the bar stays full rather than overflowing. */
  fraction: number;
  /** Left to go, in the target's own unit. 0 once reached. */
  remaining: number;
  reached: boolean;
  /** How far past the target, in its unit. 0 until reached. */
  over: number;
}

/** How far along a target is. Null when there is no target to measure against. */
export function targetProgress(target: CardioTarget, done: SessionSoFar): TargetProgress | null {
  const goal = goalOf(target);
  if (goal === null || !(goal > 0)) return null;

  const value = Math.max(0, valueFor(target, done));
  const reached = value >= goal;
  return {
    fraction: Math.min(1, value / goal),
    remaining: reached ? 0 : goal - value,
    reached,
    over: reached ? value - goal : 0,
  };
}

function goalOf(target: CardioTarget): number | null {
  switch (target.kind) {
    case 'distance': return target.metres;
    case 'duration': return target.seconds;
    case 'calories': return target.kcal;
    case 'none': return null;
  }
}

function valueFor(target: CardioTarget, done: SessionSoFar): number {
  switch (target.kind) {
    case 'distance': return done.distanceM;
    case 'duration': return done.seconds;
    case 'calories': return done.kcal;
    case 'none': return 0;
  }
}
