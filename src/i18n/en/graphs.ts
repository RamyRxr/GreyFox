import type { GraphView } from '@/types';

const word = (count: number, one: string, other = `${one}s`) => (count === 1 ? one : other);

/** "7.5 h" — a figure the way the charts always wrote it, `toFixed` and all. */
const fixed = (value: number, decimals: number) => value.toFixed(decimals);

/**
 * The Graphs tab, the day details page, and the charts every tab draws.
 *
 * A chart's own words live here even when another tab shows it — the set
 * bars on an exercise, the target bars on Today — because they are said by
 * the chart, wherever it stands.
 */
export const graphs = {
  /* ------------------------------------------------------------ the page */
  title: 'Graphs',
  subtitle: 'A closer look at your progress across the day, week, month and year',
  browse: 'Browse',
  dayDetails: 'Day details',
  dayDetailsSub: 'Everything logged on a single day',

  /* ------------------------------------------------- what sections share */
  /** "Totals · 7 days" — what the goals underneath are the sum of. */
  totals: (days: number) => (days > 1 ? `Totals · ${days} days` : 'Totals'),
  nothingToChart: 'Nothing to chart yet',
  switchToWeek: 'Switch to Week to see it charted.',
  logWorkout: 'Log a workout from Today.',
  /** "7.5" — a figure with a fixed number of decimals. */
  fixed,

  hours: {
    title: 'Hours',
    /** The rule's figure: "42 h". */
    total: (hours: number) => `${fixed(hours, 0)} h`,
    /** One per view: in the day view a bar is a category, in the year view a month. */
    chartTitle: {
      day: 'Hours per category', week: 'Hours per day', month: 'Hours per day', year: 'Hours per month',
    } satisfies Record<GraphView, string>,
    caption: (view: GraphView) =>
      `Where your ${view} went, category by category. Dashed lines are your daily goals.`,
    settings: 'Graph settings for hours',
    empty: 'Log a few days first.',
  },

  nutrition: {
    title: 'Nutrition',
    /** "By day" over the empty chart. */
    byBucket: {
      day: 'By day', week: 'By day', month: 'By day', year: 'By month',
    } satisfies Record<GraphView, string>,
    empty: 'Turn a value on under Settings → Graphs.',
    /**
     * "Energy per day" — the unit is the only thing that tells one chart from
     * the next, so it leads. A unit with no name of its own is said as itself.
     */
    chartTitle: (unit: string, view: GraphView) => {
      const name = unit === 'kcal' ? 'Energy'
        : unit === 'g' ? 'Grams'
          : unit === 'mg' ? 'Milligrams'
            : unit === 'L' ? 'Litres'
              : unit;
      return `${name} per ${view === 'year' ? 'month' : 'day'}`;
    },
    caption: (names: string[], unit: string, view: GraphView) =>
      `${names.join(', ')} — measured in ${unit}, across this ${view}.`,
    settings: 'Graph settings for nutrition',
  },

  gym: {
    title: 'Gym',
    timeAtGym: 'Time at the gym',
    /** "45m trained" — the day view, where there is nothing to chart. */
    trained: (time: string) => `${time} trained`,
    noSessions: 'No sessions here',
    planned: 'Planned session',
    extra: 'Extra',
    tapBar: 'tap a bar for that day',
    exercisesDone: 'Exercises done',
    exercises: (count: number) => `${count} ${word(count, 'exercise')}`,
    nothingLogged: 'Nothing logged here',
    /** A bar's reading on the exercises chart: "4 done". */
    done: (count: number) => `${count} done`,
    timeTrained: 'time trained',
    sessions: (count: number) => word(count, 'session'),
    volume: 'volume',
  },

  cardio: {
    title: 'Cardio',
    /** "12.4 km" — the rule's figure and a bar's reading. */
    km: (km: number) => `${fixed(km, 1)} km`,
    distance: 'Distance',
    nothingHere: 'Nothing here',
    record: 'Record a session from the Today tab.',
    kmTotal: 'km total',
    activeDays: (count: number) => `active ${word(count, 'day')}`,
    avgPace: 'avg min/km',
  },

  /* --------------------------------------------------------------- body */
  body: {
    title: 'Body',
    weight: 'Weight',
    /** "81.5 kg" — the rule's figure and a point's reading. */
    kg: (kg: number) => `${fixed(kg, 1)} kg`,
    /** The change over the period, signed: "−1.0 kg", "+0.5 kg". */
    change: (kg: number) => `${kg > 0 ? '+' : kg < 0 ? '−' : '±'}${fixed(Math.abs(kg), 1)} kg`,
    nothingHere: 'No weight in this period',
    logHint: 'Add your weight on Today, in the Body card. It counts until you add the next one.',
    latest: 'latest',
    overPeriod: 'change',
    weighIns: (count: number) => word(count, 'weigh-in'),
  },

  /* ---------------------------------------------------------- day details */
  day: {
    subtitle: 'Home · day',
    title: 'Day details',
    body: 'Body',
    weighedToday: 'weighed on this day',
    /** A reading carried forward from an earlier day. */
    stillInForce: (day: string) => `still in force from ${day}`,
    empty: 'Nothing logged on this day',
    emptyToday: 'Log something from Today.',
    emptyPast: 'Open it in Today to fill it in.',
    hours: 'Hours',
    hoursLogged: (hours: number) => `${fixed(hours, 1)} h logged`,
    /** One category's hours on the day: "7.5 h". */
    hoursValue: (hours: number) => `${fixed(hours, 1)} h`,
    nutrition: 'Nutrition',
    meal: 'meal',
    gym: 'Gym',
    workout: 'Workout',
    exercise: 'Exercise',
    cardio: 'Cardio',
    session: 'Session',
    corrections: 'Corrections',
    edit: 'Edit this day',
    editSub: 'Add or fix hours and nutrition',
    hint: 'Tap a circle above to jump to another day, or the arrows to step one at a time.',
  },

  /* ---------------------------------------------------------------- charts */
  chart: {
    /** What a line chart is read out as. */
    of: (names: string[]) => `Chart of ${names.join(', ')}`,
    /** Before each line's figure while nothing is touched: "avg 7.5 h". */
    average: 'avg ',
  },

  /** Target bars — Today's panels. */
  progress: {
    empty: 'Set a daily target and its progress shows here.',
    /** "Protein, 80 of 150 g" — one bar, read out. */
    of: (label: string, current: string, target: string, unit: string) =>
      `${label}, ${current} of ${target} ${unit}`,
  },

  /** A category's total against its goal, under the Graphs charts. */
  goal: {
    none: 'No goal set',
    /** "Goal 56 h (7 days) · reached · 2 h over". */
    reached: (goal: string, days: number | undefined, over: string | null) =>
      `Goal ${goal}${daysNote(days)} · reached${over ? ` · ${over} over` : ''}`,
    /** "Goal 56 h (7 days) · 12 h to go". */
    toGo: (goal: string, days: number | undefined, left: string) =>
      `Goal ${goal}${daysNote(days)} · ${left} to go`,
  },

  /** Every set of one exercise, as bars. */
  sets: {
    openDay: (day: string) => `Open ${day}`,
    hintDrop: 'Tap a band for its weight · a split bar is a dropped set',
    hintOpen: 'Tap a bar for its weight · a date opens that day',
    hintReps: 'Tap a bar for its weight · reps sit above',
    best: 'best',
    /** One band, read out: "8 reps at 60 kg". */
    part: (reps: number, weight: string) => `${reps} ${word(reps, 'rep')} at ${weight}`,
  },
};

/**
 * " (7 days)" — where a goal came from. A week's goal is seven daily goals
 * added up; left off for a single day, where there is nothing to explain.
 */
function daysNote(days: number | undefined): string {
  return days && days > 1 ? ` (${days} days)` : '';
}
