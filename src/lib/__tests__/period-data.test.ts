import type {
  CardioSession, DateKey, GraphView, HourCategory, Meal, NutritionField, WorkoutSession,
} from '@/types';

import { FRENCH_DATES } from '@/i18n/dates';

import { buildPeriodData, type PeriodInputs } from '../period-data';

/**
 * The Graphs tab's arithmetic.
 *
 * The Gym and Cardio sections used to add up their own bars. In the day view
 * every bar was an hour category carrying the same date, so with three
 * categories a 45-minute session read as 2 h 15 m, three sessions and three
 * times the volume — and in the year view "sessions" counted months trained.
 * Nothing threw; the numbers were simply three times too big. These pin the
 * totals to the dates, so no grouping of bars can change them.
 *
 * Today is fixed at Friday 2026-10-02, weeks start on Monday, and the history
 * is small enough to count by hand:
 *
 *   2026-08-01  run 10 km in 50 min
 *   2026-09-10  workout, 30 min, 1 exercise · run 3 km in 20 min
 *   2026-09-30  workout, 45 min, 3 exercises · run 5 km in 30 min · 2,450 kcal
 */

const TODAY = '2026-10-02';
const STAMP = '2026-08-01T00:00:00.000Z';

const entity = (id: string) => ({ id, createdAt: STAMP, updatedAt: STAMP, deletedAt: null });

const category = (id: string, sortOrder: number): HourCategory => ({
  ...entity(id),
  name: id,
  color: 'blue',
  showOnGraph: true,
  showTargetOnGraph: false,
  sortOrder,
  archivedAt: null,
  timerStartedAt: null,
});

const kcal: NutritionField = {
  ...entity('kcal'),
  name: 'Kcal',
  unit: 'kcal',
  color: 'blue',
  showOnGraph: true,
  showTargetOnGraph: false,
  showOnToday: true,
  sortOrder: 0,
  archivedAt: null,
};

const workout = (date: DateKey, minutes: number, exercises: number): WorkoutSession => ({
  id: `workout-${date}`,
  date,
  templateName: null,
  minutes,
  entries: Array.from({ length: exercises }, (_, index) => ({
    id: `entry-${date}-${index}`,
    exerciseId: `ex${index}`,
    name: `Exercise ${index}`,
    sets: [],
    note: '',
  })),
});

const run = (sessionDate: DateKey, km: number, minutes: number): CardioSession => ({
  ...entity(`run-${sessionDate}`),
  cardioTypeId: 'running',
  sessionDate,
  status: 'completed',
  startedAt: `${sessionDate}T07:00:00.000Z`,
  endedAt: null,
  title: null,
  durationSeconds: minutes * 60,
  distanceM: km * 1000,
  calories: null,
  notes: null,
  targetDistanceM: null,
  targetDurationSeconds: null,
  targetCalories: null,
  targetPaceSPerKm: null,
});

const breakfast: Meal = { id: 'm1', name: 'Day', description: '', values: { kcal: 2450 }, items: [] };

/** Volume per session, keyed by date — the real one needs the exercise library. */
const VOLUME: Record<DateKey, number> = { '2026-09-10': 1200, '2026-09-30': 2976 };

const input: PeriodInputs = {
  // Three categories: the old day view counted everything three times.
  categories: [category('Dev', 0), category('Sleep', 1), category('Gym', 2)],
  fields: [kcal],
  hourTargets: {},
  nutritionTargets: {},
  hourEntries: {},
  meals: { '2026-09-30': [breakfast] },
  gymMinutes: {},
  workoutHistory: [workout('2026-09-10', 30, 1), workout('2026-09-30', 45, 3)],
  volumeOf: (session) => VOLUME[session.date] ?? 0,
  sessions: [run('2026-08-01', 10, 50), run('2026-09-10', 3, 20), run('2026-09-30', 5, 30)],
  weekStartsOn: 1,
  today: TODAY,
};

/** Each view, positioned on the period that holds 2026-09-30. */
const ON_SEP_30: [GraphView, number][] = [['day', -2], ['week', 0], ['month', -1], ['year', 0]];

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

describe('buildPeriodData — the day view', () => {
  const data = buildPeriodData('day', -2, input);

  it('counts one 45-minute session once, whatever the number of categories', () => {
    expect(data.dates).toEqual(['2026-09-30']);
    expect(data.gymTotals).toEqual({ minutes: 45, kg: 2976, exercises: 3, sessions: 1 });
  });

  it('counts one 5 km run once', () => {
    expect(data.cardioTotals).toEqual({ km: 5, activeDays: 1, seconds: 1800, meters: 5000 });
  });

  it('keeps one bar per category for Hours and one bar for the day for everything else', () => {
    expect(data.buckets.map((bucket) => bucket.label)).toEqual(['Dev', 'Sle', 'Gym']);
    expect(data.timeBuckets).toEqual([
      { label: 'Sep 30', showLabel: true, dates: ['2026-09-30'] },
    ]);
    expect(data.gym).toHaveLength(1);
    expect(data.cardioKm).toEqual([5]);
    expect(data.nutritionByField.kcal).toEqual([2450]);
  });
});

describe('buildPeriodData — the year view', () => {
  const data = buildPeriodData('year', 0, input);

  it('counts sessions as days trained, not months trained', () => {
    // Both workouts are in September, so counting months would say 1.
    expect(data.gymTotals).toEqual({ minutes: 75, kg: 4176, exercises: 4, sessions: 2 });
  });

  it('counts active days, not active months', () => {
    // Three days of running across two months.
    expect(data.cardioTotals).toEqual({ km: 18, activeDays: 3, seconds: 6000, meters: 18000 });
  });
});

describe('buildPeriodData — the pace is the period\'s own', () => {
  it('uses only the sessions inside the period', () => {
    // Only the 5 km in 30 min falls in the week of Sep 28. Every session ever
    // recorded would be 18 km in 100 min instead.
    const week = buildPeriodData('week', 0, input);
    expect(week.cardioTotals.seconds).toBe(1800);
    expect(week.cardioTotals.meters).toBe(5000);
  });

  it('is empty in a period with no sessions', () => {
    const quiet = buildPeriodData('week', -2, input);
    expect(quiet.cardioTotals).toEqual({ km: 0, activeDays: 0, seconds: 0, meters: 0 });
  });
});

describe('buildPeriodData — the bars and the totals agree', () => {
  it.each(ON_SEP_30)('the %s view\'s bars cover every date exactly once', (view, offset) => {
    const data = buildPeriodData(view, offset, input);
    expect(data.timeBuckets.flatMap((bucket) => bucket.dates)).toEqual(data.dates);
  });

  it.each(ON_SEP_30)('the %s view\'s bars add up to its totals', (view, offset) => {
    const data = buildPeriodData(view, offset, input);
    expect(sum(data.gym.map((bar) => bar.minutes))).toBe(data.gymTotals.minutes);
    expect(sum(data.gym.map((bar) => bar.kg))).toBe(data.gymTotals.kg);
    expect(sum(data.gym.map((bar) => bar.exercises))).toBe(data.gymTotals.exercises);
    expect(sum(data.cardioKm)).toBeCloseTo(data.cardioTotals.km, 5);
  });

  it('reports the one session of that week the same in the day and week views', () => {
    const day = buildPeriodData('day', -2, input).gymTotals;
    const week = buildPeriodData('week', 0, input).gymTotals;
    expect(week).toEqual(day);
  });

  it('adds the earlier session in once the month view reaches it', () => {
    expect(buildPeriodData('month', -1, input).gymTotals)
      .toEqual({ minutes: 75, kg: 4176, exercises: 4, sessions: 2 });
  });
});

describe('buildPeriodData — the period before', () => {
  it('compares a day with the day before it', () => {
    const data = buildPeriodData('day', -2, input);
    expect(data.previous).toEqual({ hours: 0, gymKg: 0, cardioKm: 0 });
  });

  it('compares a month with the month before it', () => {
    // September against August: August had the 10 km run and no workout.
    const data = buildPeriodData('month', -1, input);
    expect(data.previous).toEqual({ hours: 0, gymKg: 0, cardioKm: 10 });
  });

  it('cannot go forward from the current period', () => {
    expect(buildPeriodData('week', 0, input).canGoForward).toBe(false);
    expect(buildPeriodData('week', -1, input).canGoForward).toBe(true);
  });
});

describe('buildPeriodData — in French', () => {
  const french: PeriodInputs = { ...input, words: FRENCH_DATES };

  it('heads each period the French way', () => {
    expect(buildPeriodData('day', -2, french).label).toBe('30 sept.');
    expect(buildPeriodData('week', 0, french).label).toBe('28 sept. – 4 oct.');
    expect(buildPeriodData('month', -1, french).label).toBe('septembre 2026');
    expect(buildPeriodData('year', 0, french).label).toBe('2026');
  });

  it('letters the week from Monday as L M M J V S D, and the day bar with its date', () => {
    expect(buildPeriodData('week', 0, french).buckets.map((bucket) => bucket.label))
      .toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
    expect(buildPeriodData('day', -2, french).timeBuckets[0].label).toBe('30 sept.');
  });

  it('changes the words and nothing else', () => {
    const { label: frLabel, buckets: frBuckets, timeBuckets: frTime, ...frFigures } =
      buildPeriodData('month', -1, french);
    const { label: enLabel, buckets: enBuckets, timeBuckets: enTime, ...enFigures } =
      buildPeriodData('month', -1, input);
    expect(frFigures).toEqual(enFigures);
    expect(frBuckets.map((bucket) => bucket.dates)).toEqual(enBuckets.map((bucket) => bucket.dates));
    expect(frTime.map((bucket) => bucket.dates)).toEqual(enTime.map((bucket) => bucket.dates));
    expect(enLabel).toBe('September 2026');
    expect(frLabel).not.toBe(enLabel);
  });
});

describe('buildPeriodData — English is what it always was', () => {
  it('heads and letters the periods in English when no words are given', () => {
    expect(buildPeriodData('week', 0, input).label).toBe('Sep 28 – Oct 4');
    expect(buildPeriodData('week', 0, input).buckets.map((bucket) => bucket.label))
      .toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
    expect(buildPeriodData('year', 0, input).buckets.map((bucket) => bucket.label))
      .toEqual(['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']);
  });
});

describe('buildPeriodData — body weight', () => {
  /*
    Weigh-ins: 82 on 20 Sep, 81.5 on 29 Sep, 81 on 1 Oct. A weight counts
    from its day until the next one replaces it, as on the Today body card.
  */
  const weighed: PeriodInputs = {
    ...input,
    bodyWeights: [
      { entryDate: '2026-09-20', kg: 82 },
      { entryDate: '2026-09-29', kg: 81.5 },
      { entryDate: '2026-10-01', kg: 81 },
    ],
  };

  test('each day of the week reads the weight in force, and days to come read nothing', () => {
    const data = buildPeriodData('week', 0, weighed);
    expect(data.body.kg).toEqual([82, 81.5, 81.5, 81, 81, null, null]);
  });

  test('the period says where it ended, how far it moved, and how often you weighed', () => {
    const data = buildPeriodData('week', 0, weighed);
    // 82 was in force the day before the week began; 81 at its end so far.
    expect(data.body).toMatchObject({ latest: 81, change: -1, weighIns: 2 });
  });

  test('a year is read month by month, at each month’s end', () => {
    const data = buildPeriodData('year', 0, weighed);
    // Aug: nothing yet. Sep: 81.5 at the 30th. Oct: 81 so far. Nov on: to come.
    expect(data.body.kg.slice(7)).toEqual([null, 81.5, 81, null, null]);
  });

  test('before the first weigh-in there is nothing, not zero', () => {
    const data = buildPeriodData('month', -2, weighed);
    expect(data.body.kg.every((kg) => kg === null)).toBe(true);
    expect(data.body).toMatchObject({ latest: null, change: null, weighIns: 0 });
  });

  test('no change is claimed when there was no weight before the period', () => {
    const data = buildPeriodData('month', -1, weighed);
    expect(data.body).toMatchObject({ latest: 81.5, change: null, weighIns: 2 });
  });

  test('without a weight log, every figure is empty', () => {
    const data = buildPeriodData('week', 0, input);
    expect(data.body).toEqual({ kg: [null, null, null, null, null, null, null], latest: null, change: null, weighIns: 0 });
  });
});

describe('buildPeriodData — nutrition typed straight in', () => {
  /*
    A day's nutrition is its meals plus what was logged with no meal behind
    it — a coffee, a supplement. Today has always added both; Graphs added
    only the meals, so the coffee was on one screen and missing from the
    other.
  */
  test('a value logged without a meal counts on the day, beside the meals', () => {
    const data = buildPeriodData('week', 0, {
      ...input,
      nutritionEntries: { '2026-09-30': { kcal: 80 }, '2026-10-01': { kcal: 120 } },
    });
    // Mon 28 … Sun 4: 2,450 from the meal on Wednesday plus the coffee, 120 on Thursday.
    expect(data.nutritionByField.kcal).toEqual([0, 0, 2530, 120, 0, 0, 0]);
    expect(data.nutritionTotals.kcal.total).toBe(2650);
  });
});
