import { useMemo } from 'react';

import { useCardioSessions } from '@/features/cardio';
import { useAllGymMinutes, useWorkoutHistory } from '@/features/gym';
import { useAllHourEntries, useHourCategories } from '@/features/hours';
import { useAllMeals, useNutritionFields } from '@/features/nutrition';
import { useSettings } from '@/features/settings';
import { monthDates, periodDates, periodLabel, todayKey, weekdayInitials } from '@/lib';
import type {
  CardioSession, DateKey, GraphView, HourCategory, Meal, NutritionField, WorkoutSession,
} from '@/types';

/**
 * The Home tab's data, bucketed by period.
 *
 *   day    one day     the categories themselves   "Aug 14"
 *   week   7 days      M T W T F S S               "Aug 12 – 18"
 *   month  every day   1, 8, 15, 22, 29            "August 2026"
 *   year   12 months   J F M A M J …               "2026"
 *
 * `offset` steps backwards through history — 0 is the current period, -1 the
 * one before it.
 *
 * ## Everything here counts days, never buckets
 *
 * This used to work out a period's goal as `dailyTarget × buckets.length`, and
 * that is wrong in two of the four views, because a bucket is only sometimes a
 * day. In the **day** view a bucket is a *category*, so an 8 h sleep goal came
 * out as 64 h against eight categories. In the **year** view a bucket is a
 * *month*, so a year's goal came out as twelve days' worth. Week and month
 * were right by coincidence — one bucket happened to be one day.
 *
 * So the period now starts from `dates`: every calendar date it actually
 * covers. A total is the sum over those dates and a goal is the sum of each
 * date's own goal, which makes all four views right by construction rather
 * than by coincidence — and means per-day goals (a lighter target on Sundays,
 * say) will start working the day `dailyGoal` stops returning a constant.
 * Buckets are then only a drawing decision: how those days are grouped into
 * bars, and nothing arithmetic depends on how many there are.
 *
 * ## Real data first, generated only where history is missing
 *
 * A date that was logged reports what was logged, including a genuine zero.
 * Today and anything after it reads zero rather than inventing a number you
 * have not lived yet. Only *past* dates with nothing stored fall back to a
 * placeholder, and that placeholder is keyed on the date itself — so one
 * Tuesday reads the same in the week view as it does in the month view, which
 * the old per-period generator could not promise.
 */

/** One bar on a chart, and the calendar dates it stands for. */
export interface PeriodBucket {
  label: string;
  /** True for the labels that should actually be drawn on a crowded axis. */
  showLabel: boolean;
  /**
   * The dates this bar sums. One for a week or month bar, a whole month for a
   * year bar, and — in the day view, where a bar is a category — the single
   * day every bar shares.
   */
  dates: DateKey[];
}

/** What one category or field did over the whole period, against its goal. */
export interface SeriesTotal {
  /** Summed over every date in the period. */
  total: number;
  /**
   * Summed over every date in the period too — seven days' goals in the week
   * view, 365 in the year — or null when no target is set.
   */
  goal: number | null;
  /** How many days that sum covers, so a caption can say so. */
  days: number;
}

export interface PeriodData {
  /** The heading — "Aug 12 – 18", "August 2026", "2026". */
  label: string;
  /** Every calendar date the period covers, in order. */
  dates: DateKey[];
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
  /** Period total and period goal per category id. */
  hourTotals: Record<string, SeriesTotal>;
  /** Period total and period goal per nutrition field id. */
  nutritionTotals: Record<string, SeriesTotal>;
  /**
   * The dashed goal line, as one value per bucket rather than one flat number.
   *
   * A flat number cannot be right in the year view, where each bar is a month
   * and February's goal is three days smaller than March's. Per bucket it is
   * flat wherever the buckets are equal — which is every view but the year —
   * and correct where they are not.
   */
  hourGoals: Record<string, number[] | null>;
  nutritionGoals: Record<string, number[] | null>;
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

/* -------------------------------------------------------------- calendar */

const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/**
 * How those dates are grouped into bars.
 *
 * A single day has no time axis worth drawing, so its bars are the categories
 * themselves — the same chart answering "where did today go" instead of "how
 * did this week trend". Every bar then carries that one shared date.
 */
function bucketsFor(
  period: GraphView,
  dates: DateKey[],
  weekStartsOn: 0 | 1,
  categories: HourCategory[],
): PeriodBucket[] {
  if (period === 'day') {
    return categories.map((category) => ({
      label: category.name.slice(0, 3),
      showLabel: true,
      dates,
    }));
  }
  if (period === 'week') {
    const initials = weekdayInitials(weekStartsOn);
    return dates.map((date, index) => ({
      label: initials[index],
      showLabel: true,
      dates: [date],
    }));
  }
  if (period === 'year') {
    const year = Number(dates[0].slice(0, 4));
    return MONTH_INITIALS.map((label, index) => ({
      label,
      showLabel: true,
      dates: monthDates(year, index + 1),
    }));
  }
  // A month is drawn day by day. Labelling all 31 is unreadable, so only the
  // week starts carry a number.
  return dates.map((date, index) => ({
    label: String(index + 1),
    showLabel: index === 0 || (index + 1) % 7 === 0,
    dates: [date],
  }));
}

/* ----------------------------------------------------------- placeholders */

/**
 * A stable 0–1 from a string key.
 *
 * FNV-1a, so the same key always gives the same number and neighbouring keys
 * give unrelated ones. Keying on the *date* rather than on the period is the
 * whole point: it is what makes one Tuesday read the same however you look at
 * it, where the old per-period generator produced a different Tuesday in the
 * week view than in the month view.
 */
function noise(key: string): number {
  let value = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    value ^= key.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return ((value >>> 0) % 100000) / 100000;
}

/* ------------------------------------------------------------- the period */

interface Inputs {
  categories: HourCategory[];
  fields: NutritionField[];
  hourEntries: Record<DateKey, Record<string, number>>;
  meals: Record<DateKey, Meal[]>;
  gymMinutes: Record<string, number>;
  workoutHistory: WorkoutSession[];
  sessions: CardioSession[];
  weekStartsOn: 0 | 1;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * One period, computed end to end.
 *
 * Separated from the hook so the previous period — the thing the delta chips
 * compare against — runs the identical code rather than a second, slightly
 * different version of it. That divergence is exactly how a delta chip ends up
 * confidently reporting a change that never happened.
 */
function computePeriod(period: GraphView, offset: number, input: Inputs) {
  const {
    categories, fields, hourEntries, meals, gymMinutes, workoutHistory,
    sessions, weekStartsOn,
  } = input;

  const today = todayKey();
  const dates = periodDates(period, offset, weekStartsOn);
  const buckets = bucketsFor(period, dates, weekStartsOn, categories);

  /** Where each date sits in `dates`, so a bucket can sum without re-deriving. */
  const indexOf = new Map<DateKey, number>();
  dates.forEach((date, index) => indexOf.set(date, index));

  /** Sum a bucket's dates out of a per-date array. */
  const overBucket = (values: number[], bucket: PeriodBucket) =>
    sum(bucket.dates.map((date) => values[indexOf.get(date) ?? -1] ?? 0));

  /* ------------------------------------------------------------- hours */

  const hoursByCategory: Record<string, number[]> = {};
  const hourTotals: Record<string, SeriesTotal> = {};
  const hourGoals: Record<string, number[] | null> = {};

  for (const category of categories) {
    const target = category.targetHoursPerDay;

    const daily = dates.map((date) => {
      const logged = hourEntries[date];
      // A logged day reports what it holds, and a category missing from it is
      // a real zero rather than a gap to fill in.
      if (logged) return logged[category.id] ?? 0;
      if (date >= today) return 0;
      return round1((target ?? 2) * (0.55 + noise(`${category.id}|${date}`) * 0.9));
    });

    const total = round1(sum(daily));
    hourTotals[category.id] = {
      total,
      goal: target === null ? null : round1(target * dates.length),
      days: dates.length,
    };

    hoursByCategory[category.id] = period === 'day'
      // Each category carries its own value in its own slot, zero elsewhere,
      // so one line per category still draws one visible point.
      ? categories.map((other) => (other.id === category.id ? total : 0))
      : buckets.map((bucket) => round1(overBucket(daily, bucket)));

    hourGoals[category.id] = target === null
      ? null
      : buckets.map((bucket) => round1(target * bucket.dates.length));
  }

  /* --------------------------------------------------------- nutrition */

  const nutritionByField: Record<string, number[]> = {};
  const nutritionTotals: Record<string, SeriesTotal> = {};
  const nutritionGoals: Record<string, number[] | null> = {};

  for (const field of fields) {
    const target = field.dailyTarget;

    const daily = dates.map((date) => {
      const logged = meals[date];
      if (logged && logged.length > 0) {
        return sum(logged.map((meal) => meal.values[field.id] ?? 0));
      }
      if (date >= today) return 0;
      return Math.round((target ?? 100) * (0.6 + noise(`${field.id}|${date}`) * 0.75));
    });

    nutritionTotals[field.id] = {
      total: Math.round(sum(daily)),
      goal: target === null ? null : target * dates.length,
      days: dates.length,
    };

    nutritionByField[field.id] = buckets.map((bucket) =>
      Math.round(overBucket(daily, bucket)),
    );

    nutritionGoals[field.id] = target === null
      ? null
      : buckets.map((bucket) => target * bucket.dates.length);
  }

  /* --------------------------------------------------------------- gym */

  const sessionByDate = new Map<DateKey, WorkoutSession>();
  for (const session of workoutHistory) sessionByDate.set(session.date, session);

  const gymDaily = dates.map((date) => {
    const session = sessionByDate.get(date);
    if (session) {
      const kg = sum(
        session.entries.flatMap((entry) =>
          entry.sets.map((set) => set.reps * set.weightKg),
        ),
      );
      return {
        kg: Math.round(kg),
        minutes: session.minutes || (gymMinutes[date] ?? 0),
        exercises: session.entries.length,
        planned: session.templateName !== null,
      };
    }
    // Minutes were banked but the session rows are not kept — still a real
    // training day, just one we can only report the length of.
    const banked = gymMinutes[date];
    if (banked) return { kg: 0, minutes: banked, exercises: 0, planned: false };
    if (date >= today) return { kg: 0, minutes: 0, exercises: 0, planned: false };

    const rest = noise(`gym-rest|${date}`);
    if (rest < 0.3) return { kg: 0, minutes: 0, exercises: 0, planned: false };
    const spread = noise(`gym|${date}`);
    const exercises = Math.round(4 + spread * 4);
    return {
      kg: Math.round(1800 + spread * 2200),
      // Roughly nine minutes an exercise, which is what a few sets plus their
      // rest works out to at a 90-second timer.
      minutes: Math.round(exercises * (7 + spread * 5)),
      exercises,
      planned: noise(`gym-plan|${date}`) > 0.35,
    };
  });

  const gym = buckets.map((bucket) => {
    const days = bucket.dates.map((date) => gymDaily[indexOf.get(date) ?? -1]).filter(Boolean);
    return {
      kg: sum(days.map((day) => day.kg)),
      minutes: sum(days.map((day) => day.minutes)),
      exercises: sum(days.map((day) => day.exercises)),
      planned: days.some((day) => day.planned),
    };
  });

  /* ------------------------------------------------------------ cardio */

  const cardioByDate = new Map<DateKey, number>();
  for (const session of sessions) {
    cardioByDate.set(
      session.sessionDate,
      (cardioByDate.get(session.sessionDate) ?? 0) + session.distanceM / 1000,
    );
  }

  const cardioDaily = dates.map((date) => {
    const real = cardioByDate.get(date);
    if (real !== undefined) return round1(real);
    if (date >= today) return 0;
    return noise(`cardio-rest|${date}`) < 0.4
      ? 0
      : round1(3 + noise(`cardio|${date}`) * 4);
  });

  const cardioKm = buckets.map((bucket) => round1(overBucket(cardioDaily, bucket)));

  return {
    label: periodLabel(period, dates),
    dates,
    buckets,
    hoursByCategory,
    nutritionByField,
    hourTotals,
    nutritionTotals,
    hourGoals,
    nutritionGoals,
    gym,
    cardioKm,
    /* The scalars the previous period is asked for. Taken off the per-date
       arrays rather than off the bars, so they do not change meaning when the
       bars are regrouped. */
    totals: {
      hours: round1(sum(Object.values(hourTotals).map((entry) => entry.total))),
      gymKg: sum(gymDaily.map((day) => day.kg)),
      cardioKm: round1(sum(cardioDaily)),
    },
  };
}

export function usePeriodData(period: GraphView, offset: number): PeriodData {
  const categories = useHourCategories();
  const fields = useNutritionFields();
  const hourEntries = useAllHourEntries();
  const meals = useAllMeals();
  const gymMinutes = useAllGymMinutes();
  const workoutHistory = useWorkoutHistory();
  const sessions = useCardioSessions();
  const settings = useSettings();
  const weekStartsOn = settings.startOfWeek;

  return useMemo(() => {
    const input: Inputs = {
      categories, fields, hourEntries, meals, gymMinutes, workoutHistory,
      sessions, weekStartsOn,
    };
    const current = computePeriod(period, offset, input);
    // The period before, through the identical code path, so the deltas are
    // honest about what they are comparing against.
    const before = computePeriod(period, offset - 1, input);

    const { totals, ...rest } = current;
    return {
      ...rest,
      previous: before.totals,
      canGoForward: offset < 0,
    };
  }, [
    categories, fields, hourEntries, meals, gymMinutes, workoutHistory,
    sessions, weekStartsOn, period, offset,
  ]);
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
