import type {
  CardioSession, DateKey, GraphView, HourCategory, Meal, NutritionField, WorkoutSession,
} from '@/types';

import { addDays } from './dates';
import { round1 } from './format';
import {
  ENGLISH_PERIOD_WORDS, monthDates, periodDates, periodLabel, type PeriodWords,
} from './periods';
import { todayKey } from './streak';
import { weightAt, type BodyWeightLog } from './volume';
import { goalOver, type TargetHistory } from './target-history';

/**
 * The Graphs tab's data, bucketed by period.
 *
 *   day    one day     the categories themselves   "Aug 14"
 *   week   7 days      M T W T F S S               "Aug 12 – 18"
 *   month  every day   1, 8, 15, 22, 29            "August 2026"
 *   year   12 months   J F M A M J …               "2026"
 *
 * `offset` steps backwards through history — 0 is the current period, -1 the
 * one before it.
 *
 * The day view's bars are the hour categories, which suits Hours and nothing
 * else: every one of those bars carries the same single date. Nutrition, Gym
 * and Cardio are drawn over `timeBuckets` instead — the same as `buckets` in
 * the other three views, and one bar for the day itself in this one.
 *
 * Pure: everything it reads is passed in, `today` included, so the arithmetic
 * is tested against fixed dates. `usePeriodData` in `features/home` gathers
 * the inputs from the database.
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
 * than by coincidence. Buckets are then only a drawing decision: how those
 * days are grouped into bars, and nothing arithmetic depends on how many
 * there are.
 *
 * "Each date's own goal" is now literally true. Goals are a history — see
 * `lib/target-history.ts` — so a goal lowered on the 20th counts the old value
 * for the days before it and the new one after, and a week that straddles the
 * change sums both. Before that, every past period was re-measured against
 * whatever the goal was most recently set to.
 *
 * ## Only what was logged
 *
 * A date reports what was logged on it, and a date with nothing logged reports
 * zero — past, today or future. Nothing is generated to fill a gap; the note
 * in the hours loop below says why it once was, and why that was the worst
 * kind of wrong.
 *
 * ## The Gym and Cardio totals come from the dates too
 *
 * Those two sections used to add up their own bars. In the day view every bar
 * was a category carrying the same date, so a 45-minute session with three
 * categories read as 2 h 15 m, three sessions and three times the volume; in
 * the year view a bar is a month, so "sessions" counted months trained.
 * `gymTotals` and `cardioTotals` are summed over `dates`, the same way every
 * goal here is, so no grouping of bars can change them.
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
  /** Hours' bars — in the day view, one per category. */
  buckets: PeriodBucket[];
  /**
   * Everything else's bars: the same as `buckets`, except in the day view,
   * where it is a single bar for the day rather than one per hour category.
   * These always split `dates` without overlap, so no date is counted twice.
   */
  timeBuckets: PeriodBucket[];
  hoursByCategory: Record<string, number[]>;
  /**
   * Per nutrition field: one value per time bucket, in that field's own unit.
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
   * and February's goal is three days smaller than March's — nor in any view
   * once a goal changes partway through. Per bucket it is flat wherever the
   * buckets and the goal are both unchanged, and steps where either changes.
   *
   * A bucket is null where none of its days had a goal — before the goal was
   * first set, say — so the line has a gap there instead of dropping to zero.
   * The whole series is null when no bucket has one.
   */
  hourGoals: Record<string, (number | null)[] | null>;
  nutritionGoals: Record<string, (number | null)[] | null>;
  /**
   * Per time bucket: how long the session ran, how many exercises it covered,
   * and the volume moved. Time and exercise count are what a training log
   * is actually asked about — volume answers a different question and is
   * kept for the stat tiles rather than the chart.
   */
  gym: { kg: number; minutes: number; exercises: number; planned: boolean }[];
  cardioKm: number[];
  /**
   * The Gym section's figures over the whole period, summed over `dates`.
   * `sessions` is the days that had a timed session.
   */
  gymTotals: { minutes: number; kg: number; exercises: number; sessions: number };
  /**
   * The Cardio section's figures over the whole period. `seconds` and
   * `meters` are the sessions inside it, for the average pace — summed
   * before dividing, because averaging each session's pace would weight a
   * 2 km jog as heavily as a 20 km run.
   */
  cardioTotals: { km: number; activeDays: number; seconds: number; meters: number };
  /**
   * Body weight across the period.
   *
   * `kg` is, for each time bucket, the weight **in force** at its end — the
   * latest weigh-in on or before it, the same rule as the body card on Today —
   * so a week reads as a line rather than as the two days you stepped on the
   * scales. A bucket still to come, or before the first weigh-in, is null:
   * "no reading" and "0 kg" are different facts.
   *
   * `change` is the end of the period against the weight in force the day
   * before it began; null when there was none to compare against.
   */
  body: { kg: (number | null)[]; latest: number | null; change: number | null; weighIns: number };
  /** The same totals one period earlier, for the delta chips. */
  previous: { hours: number; gymKg: number; cardioKm: number };
  /** False once `offset` reaches the current period — nothing ahead to show. */
  canGoForward: boolean;
}

/* -------------------------------------------------------------- calendar */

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
  words: PeriodWords,
): PeriodBucket[] {
  if (period === 'day') {
    return categories.map((category) => ({
      label: category.name.slice(0, 3),
      showLabel: true,
      dates,
    }));
  }
  if (period === 'week') {
    const initials = words.weekdayInitials(weekStartsOn);
    return dates.map((date, index) => ({
      label: initials[index],
      showLabel: true,
      dates: [date],
    }));
  }
  if (period === 'year') {
    const year = Number(dates[0].slice(0, 4));
    return words.monthInitials().map((label, index) => ({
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

/**
 * The bars every section but Hours is drawn over.
 *
 * A day's bars are hour categories, and every one of them carries that one
 * day — right for "where did today go", wrong for anything summed over the
 * bars. Everything else gets one bar for the day instead, labelled with it.
 */
function timeBucketsFor(
  period: GraphView,
  dates: DateKey[],
  buckets: PeriodBucket[],
  words: PeriodWords,
): PeriodBucket[] {
  if (period !== 'day') return buckets;
  return [{ label: periodLabel(period, dates, words), showLabel: true, dates }];
}

/* ------------------------------------------------------------- the period */

export interface PeriodInputs {
  categories: HourCategory[];
  fields: NutritionField[];
  /** Each category's goal history — the goal on a day is `targetOn` for it. */
  hourTargets: TargetHistory;
  nutritionTargets: TargetHistory;
  hourEntries: Record<DateKey, Record<string, number>>;
  meals: Record<DateKey, Meal[]>;
  /**
   * Values logged against a day with no meal behind them — date -> field -> value.
   * Part of the day's total exactly as on Today; absent means none.
   */
  nutritionEntries?: Record<DateKey, Record<string, number>>;
  gymMinutes: Record<string, number>;
  workoutHistory: WorkoutSession[];
  /**
   * What one finished session moved, in kilograms.
   *
   * Passed in rather than computed here, because answering it needs two things
   * this module has no business knowing: how each exercise is measured, and
   * what you weighed on the session's own date. The Graphs tab was totalling
   * `reps × weightKg`, which scores a session of pull-ups as nothing moved —
   * see `loadKg`.
   */
  volumeOf: (session: WorkoutSession) => number;
  sessions: CardioSession[];
  /** Every weigh-in, oldest first. Absent means none. */
  bodyWeights?: readonly BodyWeightLog[];
  weekStartsOn: 0 | 1;
  /** The day the periods are counted back from. Today, unless a test says. */
  today?: DateKey;
  /**
   * How the headings and bar letters are written — the app's language, as
   * `t.dates`. English when absent. Words only: no figure depends on them.
   */
  words?: PeriodWords;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** A goal line, or null when not one bucket in it has a goal to draw. */
function goalLine(goals: (number | null)[]): (number | null)[] | null {
  return goals.every((goal) => goal === null) ? null : goals;
}

/**
 * One period, computed end to end.
 *
 * Separated from the hook so the previous period — the thing the delta chips
 * compare against — runs the identical code rather than a second, slightly
 * different version of it. That divergence is exactly how a delta chip ends up
 * confidently reporting a change that never happened.
 */
function computePeriod(period: GraphView, offset: number, input: PeriodInputs) {
  const {
    categories, fields, hourTargets, nutritionTargets, hourEntries, meals, gymMinutes,
    workoutHistory, volumeOf, sessions, weekStartsOn, today = todayKey(),
    words = ENGLISH_PERIOD_WORDS, bodyWeights = [], nutritionEntries = {},
  } = input;

  const dates = periodDates(period, offset, weekStartsOn, today);
  const buckets = bucketsFor(period, dates, weekStartsOn, categories, words);
  const timeBuckets = timeBucketsFor(period, dates, buckets, words);

  /** Where each date sits in `dates`, so a bucket can sum without re-deriving. */
  const indexOf = new Map<DateKey, number>();
  dates.forEach((date, index) => indexOf.set(date, index));

  /** Sum a bucket's dates out of a per-date array. */
  const overBucket = (values: number[], bucket: PeriodBucket) =>
    sum(bucket.dates.map((date) => values[indexOf.get(date) ?? -1] ?? 0));

  /* ------------------------------------------------------------- hours */

  const hoursByCategory: Record<string, number[]> = {};
  const hourTotals: Record<string, SeriesTotal> = {};
  const hourGoals: Record<string, (number | null)[] | null> = {};

  for (const category of categories) {
    const changes = hourTargets[category.id];

    const daily = dates.map((date) => {
      /*
        What was logged, and nothing else.

        A day with no entry is zero hours, because that is what it is. This
        used to invent a plausible figure from the category's target for every
        past day nobody had filled in — so a fresh install drew a full month of
        convincing bars, the totals above them summed invented numbers, and the
        delta chip compared one set of invented numbers against another.

        Wrong in the worst way available: silently, and in the direction that
        flatters. Nothing throws, the chart looks right, and the only way to
        find out is to count a week by hand.
      */
      return hourEntries[date]?.[category.id] ?? 0;
    });

    const total = round1(sum(daily));
    const periodGoal = goalOver(changes, dates);
    hourTotals[category.id] = {
      total,
      goal: periodGoal === null ? null : round1(periodGoal),
      days: dates.length,
    };

    hoursByCategory[category.id] = period === 'day'
      // Each category carries its own value in its own slot, zero elsewhere,
      // so one line per category still draws one visible point.
      ? categories.map((other) => (other.id === category.id ? total : 0))
      : buckets.map((bucket) => round1(overBucket(daily, bucket)));

    hourGoals[category.id] = goalLine(
      buckets.map((bucket) => {
        const goal = goalOver(changes, bucket.dates);
        return goal === null ? null : round1(goal);
      }),
    );
  }

  /* --------------------------------------------------------- nutrition */

  const nutritionByField: Record<string, number[]> = {};
  const nutritionTotals: Record<string, SeriesTotal> = {};
  const nutritionGoals: Record<string, (number | null)[] | null> = {};

  for (const field of fields) {
    const changes = nutritionTargets[field.id];

    const daily = dates.map((date) => {
      /*
        The meals plus what was logged on its own — the day's total exactly as
        Today shows it. This used to add the meals only, so a value typed in
        with no meal behind it was on Today and missing from every graph.
        Nothing logged is zero; see the note on hours above.
      */
      const fromMeals = sum((meals[date] ?? []).map((meal) => meal.values[field.id] ?? 0));
      return fromMeals + (nutritionEntries[date]?.[field.id] ?? 0);
    });

    nutritionTotals[field.id] = {
      total: Math.round(sum(daily)),
      goal: goalOver(changes, dates),
      days: dates.length,
    };

    nutritionByField[field.id] = timeBuckets.map((bucket) =>
      Math.round(overBucket(daily, bucket)),
    );

    nutritionGoals[field.id] = goalLine(
      timeBuckets.map((bucket) => goalOver(changes, bucket.dates)),
    );
  }

  /* --------------------------------------------------------------- gym */

  const sessionByDate = new Map<DateKey, WorkoutSession>();
  for (const session of workoutHistory) sessionByDate.set(session.date, session);

  const gymDaily = dates.map((date) => {
    const session = sessionByDate.get(date);
    if (session) {
      return {
        kg: Math.round(volumeOf(session)),
        minutes: session.minutes || (gymMinutes[date] ?? 0),
        exercises: session.entries.length,
        planned: session.templateName !== null,
      };
    }
    // Minutes were banked but the session rows are not kept — still a real
    // training day, just one we can only report the length of.
    const banked = gymMinutes[date];
    if (banked) return { kg: 0, minutes: banked, exercises: 0, planned: false };
    // A day with no session is a rest day. See the note on hours above.
    return { kg: 0, minutes: 0, exercises: 0, planned: false };
  });

  const gym = timeBuckets.map((bucket) => {
    const days = bucket.dates.map((date) => gymDaily[indexOf.get(date) ?? -1]).filter(Boolean);
    return {
      kg: sum(days.map((day) => day.kg)),
      minutes: sum(days.map((day) => day.minutes)),
      exercises: sum(days.map((day) => day.exercises)),
      planned: days.some((day) => day.planned),
    };
  });

  const gymTotals = {
    minutes: sum(gymDaily.map((day) => day.minutes)),
    kg: sum(gymDaily.map((day) => day.kg)),
    exercises: sum(gymDaily.map((day) => day.exercises)),
    sessions: gymDaily.filter((day) => day.minutes > 0).length,
  };

  /* ------------------------------------------------------------ cardio */

  const cardioByDate = new Map<DateKey, number>();
  for (const session of sessions) {
    cardioByDate.set(
      session.sessionDate,
      (cardioByDate.get(session.sessionDate) ?? 0) + session.distanceM / 1000,
    );
  }

  const cardioDaily = dates.map((date) => {
    // A day with no session is zero kilometres. See the note on hours above.
    const real = cardioByDate.get(date);
    return real === undefined ? 0 : round1(real);
  });

  const cardioKm = timeBuckets.map((bucket) => round1(overBucket(cardioDaily, bucket)));

  const inPeriod = sessions.filter((session) => indexOf.has(session.sessionDate));
  const cardioTotals = {
    km: round1(sum(cardioDaily)),
    activeDays: cardioDaily.filter((km) => km > 0).length,
    seconds: sum(inPeriod.map((session) => session.durationSeconds)),
    meters: sum(inPeriod.map((session) => session.distanceM)),
  };

  /* -------------------------------------------------------------- body */

  /** The weight in force on a day, or null for a day still to come. */
  const weightBy = (date: DateKey) => (date > today ? null : weightAt(bodyWeights, date));
  const bodyKg = timeBuckets.map((bucket) => {
    const last = bucket.dates[bucket.dates.length - 1];
    // A bucket that has started but not finished is read as of today.
    const asOf = last > today ? today : last;
    return bucket.dates[0] > today ? null : weightBy(asOf);
  });
  const periodEnd = dates[dates.length - 1] > today ? today : dates[dates.length - 1];
  const latest = dates[0] > today ? null : weightBy(periodEnd);
  const before = weightAt(bodyWeights, addDays(dates[0], -1));
  const body = {
    kg: bodyKg,
    latest,
    change: latest !== null && before !== null ? round1(latest - before) : null,
    weighIns: bodyWeights.filter((entry) => indexOf.has(entry.entryDate)).length,
  };

  return {
    label: periodLabel(period, dates, words),
    dates,
    buckets,
    timeBuckets,
    hoursByCategory,
    nutritionByField,
    hourTotals,
    nutritionTotals,
    hourGoals,
    nutritionGoals,
    gym,
    cardioKm,
    gymTotals,
    cardioTotals,
    body,
    /* The scalars the previous period is asked for. Taken off the per-date
       arrays rather than off the bars, so they do not change meaning when the
       bars are regrouped. */
    totals: {
      hours: round1(sum(Object.values(hourTotals).map((entry) => entry.total))),
      gymKg: gymTotals.kg,
      cardioKm: cardioTotals.km,
    },
  };
}

/**
 * One period, and the one before it for the delta chips.
 *
 * Both run through `computePeriod`, so the deltas compare like with like.
 */
export function buildPeriodData(
  period: GraphView,
  offset: number,
  input: PeriodInputs,
): PeriodData {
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
}
