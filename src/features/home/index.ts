import { useMemo } from 'react';

import { useHourCategories } from '@/features/hours';
import { useNutritionFields } from '@/features/nutrition';
import { monthName, todayKey } from '@/lib';
import type { GraphView, HourCategory, NutritionField } from '@/types';

/**
 * The Home tab's data, bucketed by period.
 *
 * Week, month and year previously rendered the same seven bars with the same
 * label, which made the switch meaningless. Each period now has its own
 * buckets and its own axis:
 *
 *   week   7 days      M T W T F S S      "Aug 12 – 18"
 *   month  every day   1, 8, 15, 22, 29   "August 2026"
 *   year   12 months   J F M A M J …      "2026"
 *
 * `offset` steps backwards through history — 0 is the current period, -1 the
 * one before it. Everything below is generated rather than read from real
 * entries, because history needs persistence; it is deterministic per period
 * and offset so stepping back and forth is stable rather than reshuffling on
 * every render.
 */

export interface PeriodBucket {
  label: string;
  /** True for the labels that should actually be drawn on a crowded axis. */
  showLabel: boolean;
}

export interface PeriodData {
  /** The heading — "Aug 12 – 18", "August 2026", "2026". */
  label: string;
  buckets: PeriodBucket[];
  hoursByCategory: Record<string, number[]>;
  /**
   * Per nutrition field: one value per bucket, in that field's own unit.
   *
   * Kept separate from `hoursByCategory` rather than merged into one map,
   * because a nutrition value carries a unit and an hours value does not —
   * and the Nutrition section has to group by unit before it can plot.
   */
  nutritionByField: Record<string, number[]>;
  /**
   * Per bucket: how long the session ran, how many exercises it covered,
   * and the volume moved. Time and exercise count are what a training log
   * is actually asked about — volume answers a different question and is
   * kept for the stat tiles rather than the chart.
   */
  gym: { kg: number; minutes: number; exercises: number; planned: boolean }[];
  cardioKm: number[];
  /** The same totals one period earlier, for the delta chips. */
  previous: { hours: number; gymKg: number; cardioKm: number };
  /** False once `offset` reaches the current period — nothing ahead to show. */
  canGoForward: boolean;
}

/** A small deterministic generator, so a period always looks the same. */
function seeded(seed: number): () => number {
  let value = seed * 9301 + 49297;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

function hash(...parts: (string | number)[]): number {
  return parts.join('|').split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 100000, 7);
}

const DAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function bucketsFor(
  period: GraphView,
  offset: number,
  categories: HourCategory[],
): PeriodBucket[] {
  // A single day has no time axis worth drawing, so its bars are the
  // categories themselves — the same chart answering "where did today go"
  // instead of "how did this week trend".
  if (period === 'day') {
    return categories.map((category) => ({
      label: category.name.slice(0, 3),
      showLabel: true,
    }));
  }
  if (period === 'week') {
    return DAY_INITIALS.map((label) => ({ label, showLabel: true }));
  }
  if (period === 'year') {
    return MONTH_INITIALS.map((label) => ({ label, showLabel: true }));
  }
  // A month is drawn day by day. Labelling all 31 is unreadable, so only the
  // week starts carry a number.
  const days = daysInMonth(offset);
  return Array.from({ length: days }, (_, index) => ({
    label: String(index + 1),
    showLabel: index === 0 || (index + 1) % 7 === 0,
  }));
}

function monthCursor(offset: number): { year: number; month: number } {
  const [year, month] = todayKey().split('-').map(Number);
  const total = year * 12 + (month - 1) + offset;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

function daysInMonth(offset: number): number {
  const { year, month } = monthCursor(offset);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function labelFor(period: GraphView, offset: number): string {
  if (period === 'day') {
    const [y, m, d] = todayKey().split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d + offset));
    const key = date.toISOString().slice(0, 10);
    return `${monthName(key)} ${date.getUTCDate()}`;
  }
  if (period === 'year') {
    return String(Number(todayKey().split('-')[0]) + offset);
  }
  if (period === 'month') {
    const { year, month } = monthCursor(offset);
    const key = `${year}-${String(month).padStart(2, '0')}-01`;
    return `${fullMonth(monthName(key))} ${year}`;
  }
  // Week: the range the strip would show.
  const [y, m, d] = todayKey().split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d + offset * 7));
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  const startKey = start.toISOString().slice(0, 10);
  const endKey = end.toISOString().slice(0, 10);
  const startMonth = monthName(startKey);
  const endMonth = monthName(endKey);
  return startMonth === endMonth
    ? `${startMonth} ${start.getUTCDate()} – ${end.getUTCDate()}`
    : `${startMonth} ${start.getUTCDate()} – ${endMonth} ${end.getUTCDate()}`;
}

function fullMonth(short: string): string {
  const map: Record<string, string> = {
    Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April',
    May: 'May', Jun: 'June', Jul: 'July', Aug: 'August',
    Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December',
  };
  return map[short] ?? short;
}

/** Scales a per-day figure up to whatever a bucket represents. */
function bucketScale(period: GraphView): number {
  if (period === 'year') return 26;
  return 1;
}

function series(
  categories: HourCategory[],
  period: GraphView,
  offset: number,
  count: number,
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  const scale = bucketScale(period);
  for (const category of categories) {
    const random = seeded(hash(category.id, period, offset));
    const base = category.targetHoursPerDay ?? 2;
    out[category.id] = Array.from({ length: count }, () =>
      Math.round(base * (0.55 + random() * 0.9) * scale * 10) / 10,
    );
  }
  return out;
}

/**
 * The same shape for nutrition, scaled off each field's daily target.
 *
 * A field with no target has no natural magnitude to invent numbers around,
 * so it falls back to a hundred of whatever it is measured in. Everything
 * here is placeholder data on the same terms as the hours series — the shapes
 * are honest, the numbers are not his yet.
 */
function nutritionSeries(
  fields: NutritionField[],
  period: GraphView,
  offset: number,
  count: number,
): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  const scale = bucketScale(period);
  for (const field of fields) {
    const random = seeded(hash(field.id, 'nutrition', period, offset));
    const base = field.dailyTarget ?? 100;
    out[field.id] = Array.from({ length: count }, () =>
      Math.round(base * (0.6 + random() * 0.75) * scale),
    );
  }
  return out;
}

/**
 * A single day's hours, one value per category.
 *
 * Shaped like every other series — an array per category — so the chart code
 * does not have to special-case the day view.
 */
function dayHours(categories: HourCategory[], offset: number): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  categories.forEach((category, index) => {
    const random = seeded(hash(category.id, 'day', offset));
    const base = category.targetHoursPerDay ?? 2;
    // Each category carries its own value in its own slot, zero elsewhere, so
    // one line per category still draws one visible point.
    out[category.id] = categories.map((_, slot) =>
      slot === index ? Math.round(base * (0.55 + random() * 0.9) * 10) / 10 : 0,
    );
  });
  return out;
}

export function usePeriodData(period: GraphView, offset: number): PeriodData {
  const categories = useHourCategories();
  const fields = useNutritionFields();

  return useMemo(() => {
    const buckets = bucketsFor(period, offset, categories);
    const count = buckets.length;
    const scale = bucketScale(period);

    const gymRandom = seeded(hash('gym', period, offset));
    const gym = Array.from({ length: count }, () => {
      const rest = gymRandom() < (period === 'week' ? 0.3 : 0.25);
      if (rest) return { kg: 0, minutes: 0, exercises: 0, planned: false };
      const exercises = Math.round((4 + gymRandom() * 4) * (period === 'year' ? 22 : 1));
      return {
        kg: Math.round((1800 + gymRandom() * 2200) * scale),
        // Roughly nine minutes an exercise, which is what a few sets plus their
        // rest works out to at a 90-second timer.
        minutes: Math.round(exercises * (7 + gymRandom() * 5)),
        exercises,
        planned: gymRandom() > 0.35,
      };
    });

    const cardioRandom = seeded(hash('cardio', period, offset));
    const cardioKm = Array.from({ length: count }, () => {
      const rest = cardioRandom() < (period === 'week' ? 0.4 : 0.3);
      return rest ? 0 : Math.round((3 + cardioRandom() * 4) * scale * 10) / 10;
    });

    const hoursByCategory = period === 'day'
      ? dayHours(categories, offset)
      : series(categories, period, offset, count);

    const nutritionByField = nutritionSeries(fields, period, offset, count);

    // The previous period, generated the same way, so the deltas are honest
    // about what they are comparing against.
    const prevHours = series(categories, period, offset - 1, count);
    const prevGymRandom = seeded(hash('gym', period, offset - 1));
    const prevCardioRandom = seeded(hash('cardio', period, offset - 1));

    const previous = {
      hours: Object.values(prevHours).flat().reduce((sum, v) => sum + v, 0),
      gymKg: Array.from({ length: count }, () => {
        const rest = prevGymRandom() < (period === 'week' ? 0.3 : 0.25);
        const kg = rest ? 0 : Math.round((1800 + prevGymRandom() * 2200) * scale);
        prevGymRandom();
        return kg;
      }).reduce((sum, v) => sum + v, 0),
      cardioKm: Array.from({ length: count }, () => {
        const rest = prevCardioRandom() < (period === 'week' ? 0.4 : 0.3);
        return rest ? 0 : Math.round((3 + prevCardioRandom() * 4) * scale * 10) / 10;
      }).reduce((sum, v) => sum + v, 0),
    };

    return {
      label: labelFor(period, offset),
      buckets,
      hoursByCategory,
      nutritionByField,
      gym,
      cardioKm,
      previous,
      canGoForward: offset < 0,
    };
  }, [categories, fields, period, offset]);
}

/**
 * This week's cardio distance per day.
 *
 * A thin wrapper the Cardio tab uses for its sparkline — it wants the current
 * week and nothing else, so it should not have to know about periods.
 */
export function useWeekCardioKm(): number[] {
  return usePeriodData('week', 0).cardioKm;
}
