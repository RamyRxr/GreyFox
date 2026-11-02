import { daysBetween } from './dates';
import type { BodyWeightLog } from './volume';

export interface WeightTrend {
  /** What you weigh as far as this day knows, or null before the first entry. */
  current: number | null;
  /**
   * The reading before `current`, for the difference.
   *
   * Null when `current` is the first one ever recorded — there is nothing to
   * compare a first weight against, and an arrow pointing at nothing is
   * worse than no arrow.
   */
  previous: number | null;
  /** The day `current` was recorded on. Not necessarily the day asked about. */
  setOn: string | null;
  /** Whole days from `setOn` to the day asked about. Zero on the day itself. */
  daysSince: number;
}

/**
 * What the body card needs to say something true about your weight.
 *
 * **A weight carries forward until it is replaced.** Record 82 today and
 * every day after it reads 82 — that is the whole point of dating them, and
 * it is why the card shows the weight in force rather than only the days you
 * happened to step on the scales. Record 81 a week later and the six days
 * between still read 82, because they did.
 *
 * Both halves of that matter and the second is the one that is easy to get
 * wrong: looking *backwards* from a past day must not see a reading taken
 * afterwards. A card for last Tuesday that changes because of this morning
 * is a card that cannot be trusted about anything.
 */
export function weightTrend(
  log: readonly BodyWeightLog[],
  date: string,
): WeightTrend {
  // The log arrives oldest first — see `bodyWeightsQuery`.
  const upTo = log.filter((entry) => entry.entryDate <= date);
  if (upTo.length === 0) {
    return { current: null, previous: null, setOn: null, daysSince: 0 };
  }

  const latest = upTo[upTo.length - 1];
  const before = upTo.length > 1 ? upTo[upTo.length - 2] : null;

  return {
    current: latest.kg,
    previous: before?.kg ?? null,
    setOn: latest.entryDate,
    daysSince: daysBetween(latest.entryDate, date),
  };
}

/** How the card talks about where your weight is. */
export type WeightMood = 'empty' | 'fresh' | 'ageing';

/**
 * Which of three things the card should say.
 *
 * Driven by weight alone. Height is a setting that does not move, so
 * changing it says nothing about progress and must not reset the line — the
 * card would otherwise congratulate you for typing your own height.
 *
 * `fresh` is the day you recorded it; `ageing` is every day after, where the
 * useful thing is to ask whether it still holds rather than to repeat it.
 */
export function weightMood(trend: WeightTrend): WeightMood {
  if (trend.current === null) return 'empty';
  return trend.daysSince === 0 ? 'fresh' : 'ageing';
}

/** What a weight chart's vertical axis needs. `maxValue` is the height above `offset`. */
export interface WeightAxis {
  offset: number;
  stepValue: number;
  noOfSections: number;
  maxValue: number;
}

/** Steps a gridline may take, in kilograms. */
const WEIGHT_STEPS = [0.5, 1, 2, 5, 10, 20];
/** At most this many gaps between gridlines, so the labels stay readable. */
const MAX_SECTIONS = 4;

/**
 * The scale for a weight line.
 *
 * Weight moves by a kilo or two over weeks, so an axis from zero would draw a
 * flat line at the top of the chart and hide the very thing it is for. This
 * starts just under the lightest reading and ends just over the heaviest, on
 * round steps — half a kilo when the readings are close together — with at
 * least a kilo of room so one reading still sits on a scale.
 */
export function weightAxis(values: readonly number[]): WeightAxis {
  const lightest = values.length > 0 ? Math.min(...values) : 70;
  const heaviest = values.length > 0 ? Math.max(...values) : 80;
  const middle = (lightest + heaviest) / 2;
  const low = Math.min(lightest, middle - 0.5);
  const high = Math.max(heaviest, middle + 0.5);

  for (const step of WEIGHT_STEPS) {
    const offset = Math.floor(low / step) * step;
    const sections = Math.max(2, Math.ceil((high - offset) / step));
    if (sections <= MAX_SECTIONS) {
      return { offset, stepValue: step, noOfSections: sections, maxValue: sections * step };
    }
  }
  const step = WEIGHT_STEPS[WEIGHT_STEPS.length - 1];
  const offset = Math.floor(low / step) * step;
  const sections = Math.max(2, Math.ceil((high - offset) / step));
  return { offset, stepValue: step, noOfSections: sections, maxValue: sections * step };
}
