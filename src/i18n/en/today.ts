/** The English plural: exactly one is singular, as `plural()` has always said. */
const s = (n: number, one: string, other: string) => (n === 1 ? one : other);

/** Words for the today area — see `en/index.ts`. */
export const today = {
  /** A weight as it was recorded: `82.4 kg`. */
  kg: (kg: number) => `${kg} kg`,
  /** A figure as it was recorded, with no unit: `82.4`. */
  figure: (value: number) => String(value),

  /** The Today page itself. */
  screen: {
    subtitleFuture: 'Planning ahead',
    subtitlePast: 'Catching up',
    greeting: {
      morning: 'Good morning',
      afternoon: 'Good afternoon',
      evening: 'Good evening',
    },
    /** The title on any day but today: the weekday, taken from the full date. */
    dayTitle: (fullDate: string) => fullDate.split(',')[0],
    streakStart: 'Log anything today to start a streak',
    activeDays: (n: number) => `${n} of 7 days active this week`,
    futureNote:
      'Planning ahead. Entries here stay put, and the streak picks them up when the day arrives.',
    pastNote: 'Filling in a past day. Clearing a field removes the entry rather than storing a zero.',
    plan: 'Plan',
    planMatrix: 'Sort the day by what is urgent and what actually matters.',
    planSimple: 'Give the day a direction by writing down what you mean to do.',
    body: 'Body',
    bodyDone: 'Done editing body',
    bodyEdit: 'Edit weight and height',
    training: 'Training',
    workoutTitle: "Today's workout",
    inProgress: 'In progress',
    workoutProgress: (name: string, done: number, total: number) =>
      `${name} · ${done}/${total} done`,
    sessionsLogged: (n: number) => `${n} ${s(n, 'session', 'sessions')} logged. Go again?`,
    workoutNothing: 'Nothing yet. Pick a day and get under the bar.',
    cardioTitle: 'Cardio',
    recordingState: (name: string, paused: boolean) =>
      `${name} · ${paused ? 'paused' : 'in progress'}`,
    cardioNothing: 'Nothing yet. Get out the door?',
    /** `distance` is already formatted: "5.2 km". */
    cardioSessions: (n: number, distance: string) =>
      `${n} ${s(n, 'session', 'sessions')} · ${distance}`,
  },

  /** The day strip and its circles — shared with the Cardio tab's week. */
  strip: {
    previousDay: 'Previous day',
    nextDay: 'Next day',
    jumpToday: 'Jump to today',
    /** What a lit day means on Today, for the screen reader. */
    logged: 'logged',
    completed: (isToday: boolean, lit: string) => `${isToday ? 'today, ' : ''}${lit}`,
    todayEmpty: 'today, nothing logged yet',
    pastEmpty: (isToday: boolean) => `${isToday ? 'today, ' : ''}nothing logged`,
    future: 'in the future',
  },

  /** The streak at the top of the page. */
  streak: {
    unit: (n: number) => s(n, 'day', 'days'),
  },

  /** Body weight and height. */
  body: {
    empty: 'Add your weight and height, to start following your progress.',
    fresh: 'Nice, keep updating your weight value to get better tracking of your progress.',
    ageing: (days: number) =>
      `Your last weight update was ${days} ${s(days, 'day', 'days')} ago — enter the new one to notice the progress.`,
    weightA11y: 'Weight in kilograms',
    heightA11y: 'Height in centimetres',
    history: 'Every weigh-in',
    recorded: (n: number) => `${n} recorded`,
    older: (n: number) => `and ${n} older`,
  },

  /** "Which category?" before a new exercise. */
  categoryPicker: {
    title: 'Which category?',
    subtitle: 'Where the new exercise is filed',
    exercises: (n: number) => `${n} ${s(n, 'exercise', 'exercises')}`,
    noExercises: 'No exercises yet',
    newCategory: 'New category',
    name: 'Name',
    placeholder: 'Calves',
  },

  /** The personal-record burst. */
  celebration: {
    badge: 'PERSONAL RECORD',
  },

  /** One cell of a Today grid. */
  grid: {
    name: 'Name',
    cellA11y: (label: string, value: string) => `${label}, ${value || 'nothing logged'}`,
    remove: (label: string) => `Remove ${label}`,
    show: (label: string) => `Show ${label} on Today`,
    hide: (label: string) => `Hide ${label} from Today`,
    lockedHint: 'Past days keep the goal they had. Goals can be changed from today on.',
    targetA11y: (label: string, unit?: string) =>
      `${label} daily target${unit ? ` in ${unit}` : ''}`,
    unitA11y: (label: string, unit: string) =>
      `${label} unit, currently ${unit}. Tap to choose another.`,
    hoursTargetA11y: (label: string) => `${label} daily target in hours`,
  },

  /** Shown in edit mode on a past day, above each grid whose goals it locks. */
  lockedGoals:
    'A past day keeps the goals it had. What you logged can still be changed — to change a goal, open today or a later day.',

  /** The Hours section. */
  hours: {
    title: 'Hours',
    total: (hours: number) => `${hours.toFixed(1)} h`,
    caption: 'Give the day a shape by setting a target for what matters.',
    progressTitle: 'Your progress in each category',
    progressEmpty: 'Add a category with a daily target and its progress shows here.',
    unaccounted: (hours: number) => `${hours.toFixed(1)} h unaccounted`,
    /** The stopwatch under the grid. */
    timer: {
      title: 'Stopwatch',
      hint: 'Start one when you begin. Stopping logs the time on the days it ran.',
      start: (name: string) => `Start the stopwatch for ${name}`,
      running: (name: string) => `${name} running`,
      stop: 'Stop',
      stopLabel: (name: string) => `Stop ${name} and log the time`,
      lostTitle: 'Not all of it fitted',
      lostBody: (hours: number) =>
        `${hours.toFixed(2)} h did not fit in the day's 24 hours and were not logged.`,
    },
    freeToAim: (free: number, day: number) => `${free.toFixed(1)} h of ${day} still free to aim at`,
    addCategory: 'Add category',
    /** `hours` and `total` are already rounded to a tenth. */
    refused: (name: string | undefined, hours: number, total: number, day: number) =>
      `${name ?? 'That value'} wasn't saved: ${hours} h would make this day ${total} h, and a day only has ${day}. Lower it, or free up time in another category.`,
  },

  /** The Nutrition section. */
  nutrition: {
    title: 'Nutrition',
    caption: 'Set a target for each value and the day tells you where it stands.',
    meals: (n: number) => `${n} ${s(n, 'meal', 'meals')}`,
    progressTitle: 'Your progress in each value',
    progressEmpty: 'Add a value with a daily target and its progress shows here.',
    /** `total` is already formatted. */
    tracked: (total: string, unit: string) => `${total} ${unit} tracked`,
    addField: 'Add field',
    allHidden: 'Every value is hidden. Open edit to bring one back.',
    addMeal: 'Add meal',
  },

  /** The day's task list. */
  todo: {
    heading: 'TO DO',
    headingCount: (done: number, total: number) => `${done}/${total} done`,
    nothingYet: 'Nothing planned yet. Write the first thing down.',
    quadrants: {
      'urgent-important': { title: 'Urgent · Important', hint: 'Do these first' },
      'urgent-only': { title: 'Urgent · Not important', hint: 'Get them out of the way' },
      'important-only': { title: 'Not urgent · Important', hint: 'Give these real time' },
      neither: { title: 'Not urgent · Not important', hint: 'Only if the day allows' },
    },
    simple: 'Simple',
    matrix: 'Focus matrix',
    tabA11y: (label: string) => `${label} task list`,
    firstPlaceholder: 'What needs doing today?',
    addPlaceholder: 'Add a task',
    read: (text: string) => `Read ${text}`,
    up: (text: string) => `Move ${text} up`,
    down: (text: string) => `Move ${text} down`,
    remove: (text: string) => `Remove ${text}`,
  },

  /** One task, read in full. */
  task: {
    title: 'Task',
    fromList: 'From your list',
    done: 'Done',
    stillToDo: 'Still to do',
    quadrants: {
      'urgent-important': 'Urgent and important',
      'urgent-only': 'Urgent, not important',
      'important-only': 'Important, not urgent',
      neither: 'Neither urgent nor important',
    },
  },
};
