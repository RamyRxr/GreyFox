import { dayOfWeek, WEEKDAY_SHORT, type AlertWords } from '@/lib';
import type { DateKey } from '@/types';
import { ENGLISH_FORMATS } from '../format';

const sessions = (count: number) => `${count} ${count === 1 ? 'session' : 'sessions'}`;

/** Words for the cardio area — see `en/index.ts`. */
export const cardio = {
  /* ------------------------------------------------------------ shared */

  /** The figures every cardio card and window names. */
  figures: {
    distance: 'Distance',
    duration: 'Duration',
    speed: 'Speed',
    calories: 'Calories',
    caloriesBurned: 'Calories burned',
    target: 'Target',
    sessions: 'Sessions',
    averageSpeed: 'Average speed',
    /** The activity window's header, where four figures share one row. */
    avgSpeed: 'Avg speed',
    longest: 'Longest',
  },
  /** "1 session", "12 sessions". */
  sessionCount: sessions,
  noSessionsYet: 'No sessions yet',
  noTarget: 'No target',
  details: 'Details',
  seeMore: 'See more',
  noRouteRecorded: 'No route recorded',

  /** The four calorie models, where an activity's kind is chosen. */
  kinds: {
    labels: { walking: 'Walking', running: 'Running', trail: 'Rough ground', cycling: 'Cycling' },
    hints: {
      walking: 'On foot at a walking pace',
      running: 'Running on a road or track',
      trail: 'On foot over forest, rocks, sand or hills',
      cycling: 'On a bike',
    },
  },

  /** Activities offered when adding one — suggestions that fill the form, not data. */
  presets: {
    rideBike: 'Ride Bike',
    sandBeachRunning: 'Sand Beach Running',
    walking: 'Walking',
    hiking: 'Hiking',
    swimming: 'Swimming',
    jumpRope: 'Jump Rope',
  },

  /* ------------------------------------------------------------ pages */

  /** The Cardio tab. */
  tab: {
    nothingThisWeek: 'Nothing logged this week',
    thisWeek: (count: number) => `${sessions(count)} this week`,
    all: 'All',
    allActivities: 'All activities',
    averagePerDay: 'Average per cardio day',
    activities: 'Activities',
    recent: 'Recent',
    empty: 'No sessions yet. Start one from Today, and it shows up here.',
    seeAll: 'See all cardio sessions',
  },

  /** Today → Cardio. */
  today: {
    title: "Today's workout",
    inProgress: 'Session in progress',
    anotherOne: 'Another one?',
    nothingStarted: 'Nothing started yet',
    introActive: 'Your session is still recording. Open it to pause, check your route, or finish.',
    introDone: 'Today is already logged below. Start another the same way and it files beside the first.',
    introEmpty:
      "Let's get today's cardio going. Pick how you're moving (a walk, a run, a trail or a ride), set a target if you want one, and press Start.",
    backToSession: 'Back to your session',
    pick: 'Pick cardio workout type',
    stillRecording: (activity: string) => `${activity} is still recording`,
    pickHint: 'Walk, run, trail or ride',
    history: 'History',
    historyEmpty: 'Earlier sessions will appear here.',
    seeAll: 'See all',
    seeAllLabel: 'See all sessions on the Cardio tab',
    addByHand: 'Add a session by hand',
    addByHandHint: 'Treadmill, indoor bike, or a run you forgot to record',
  },

  /** Settings → Cardio. */
  settings: {
    activities: 'Activities',
    addActivity: 'Add activity',
    recording: 'Recording',
    accuracyFilter: 'GPS accuracy filter',
    accuracyHint: (metres: number) => `Discards fixes worse than ${metres} m so distance is not inflated`,
    keepRoutes: 'Keep route data',
    keepRoutesHint: 'Every session stores its full track for the map',
    on: 'On',
    note: 'Distances are kilometres and pace is min/km throughout — the app is metric only.',
    distanceGoal: (distance: string) => `${distance}/week`,
    sessionGoal: (count: number) => `${sessions(count)}/week`,
    noGoal: 'No weekly goal',
  },

  /** The fields of an activity, shared by Add activity and its edit page. */
  typeForm: {
    details: 'Details',
    name: 'Name',
    namePlaceholder: 'Running',
    description: 'Description',
    descriptionPlaceholder: 'Easy pace, usually evenings.',
    kindOfMovement: 'Kind of movement',
    kindNote: 'Decides how calories are estimated',
    weeklyGoals: 'Weekly goals',
    optional: 'Optional',
    distance: 'Distance',
    sessions: 'Sessions',
    perWeek: 'per week',
    nameRequired: 'Name required',
  },
  newType: {
    title: 'Add activity',
    presets: 'Presets',
    presetsNote: 'Start from one of these',
    nameMissing: 'Give the activity a name before saving.',
    save: 'Save activity',
  },
  editType: {
    subtitle: 'Activity',
    nameMissing: 'An activity needs a name.',
    save: 'Save changes',
    notFound: 'Not found',
    gone: 'This activity no longer exists.',
  },

  /* ------------------------------------------------------------ cards */

  weekStrip: {
    previous: 'Previous week',
    next: 'Next week',
    backToThisWeek: 'Back to this week',
    /** What a lit day means, for the screen reader. */
    lit: (count: number) => (count === 1 ? 'one cardio session' : `${count} cardio sessions`),
  },
  activityCard: {
    average: (distance: string) => `avg ${distance}`,
    lastSession: 'Last session',
    bestDuration: 'Best duration',
    bestDistance: 'Best distance',
    open: (activity: string, summary: string) => `${activity}. ${summary}. Open the activity.`,
  },
  inProgress: {
    inProgress: 'In progress',
    paused: 'Paused',
    open: (activity: string, running: boolean) =>
      `${activity}, ${running ? 'in progress' : 'paused'}. Open the session.`,
  },
  sessionCard: {
    open: (activity: string, when: string) => `Details of the ${activity} session, ${when}`,
  },
  records: {
    longestDistance: 'Longest distance',
    longestDuration: 'Longest duration',
    highestSpeed: 'Highest speed',
    over: (count: number) => `over ${sessions(count)}`,
    describe: (label: string, value: string, note: string) => `${label}, ${value}, ${note}`,
    describeOpen: (label: string, value: string, note: string) =>
      `${label}, ${value}, ${note}. Open that session.`,
  },
  carousel: {
    position: (page: number, total: number) => `${page} of ${total}`,
  },
  /** Inside Expo Go, where the map cannot be drawn. */
  mapInExpoGo: 'The map shows in the installed app. Expo Go cannot draw it.',

  /* ------------------------------------------------------------ windows */

  windows: {
    startFailed: 'The session could not be started',
    allOf: (activity: string) => `All ${activity} Sessions`,
    all: 'All Cardio Sessions',
  },
  start: {
    title: 'Pick cardio workout',
    count: (count: number) => `${count} in total`,
    empty: 'No activities yet. Add one in Settings → Cardio, then come back here.',
    chooseTarget: 'Choose a target',
    back: 'Back to the activities',
    start: 'Start',
  },
  target: {
    options: {
      calories: { name: 'Calories burned', hint: 'Stop when you have burned this much' },
      distance: { name: 'Distance', hint: 'Go this far' },
      duration: { name: 'Duration', hint: 'Go for this long' },
      none: { name: 'No target', hint: 'Just record' },
    },
    caloriesLabel: 'Calories to burn',
    distanceLabel: 'Distance in kilometres',
    hoursLabel: 'Hours',
    minutesLabel: 'Minutes, 0 to 59',
    /** "Target · 5.00 km" — the live window's subtitle. */
    line: (amount: string) => `Target · ${amount}`,
    reached: (amount: string) => `Target reached · +${amount}`,
    left: (amount: string) => `${amount} left`,
  },
  live: {
    saveFailed: 'The session could not be saved',
    saveFailedBody: (message: string) => `${message}\n\nIt is still open. Try Finish again.`,
    discardFailed: 'The session could not be discarded',
    pause: 'Pause',
    resume: 'Resume',
    finish: 'Finish',
    saveFailing:
      'Your route is not being saved: the phone refused the last write. It is kept in memory and saved on Finish — finish soon if this stays.',
    alertsExpoGo:
      'Alerts show and speak in the app only: Expo Go cannot post notifications. The installed app can.',
    alertsBlocked:
      "Alerts show and speak in the app only: GreyFox cannot post notifications on this phone. Allow them in the phone's settings to hear them with the screen off.",
    foregroundExpoGo: 'Keep the screen on: Expo Go cannot record in the background. The installed app can.',
    foregroundOnly: 'Keep the screen on: this phone would not let GreyFox record in the background.',
    defaultWeight: 'Calories assume 70 kg. Log your weight on Today for an estimate that is yours.',
    confirmDiscard: 'Throw this session away? Its time and route are deleted.',
    keep: 'Keep it',
    discard: 'Discard',
    discardLabel: 'Discard this session',
    discardSession: 'Discard session',
    waiting: {
      requesting: { title: 'Asking for location', hint: 'Answer the prompt to record a route' },
      denied: {
        title: 'No location permission',
        hint: 'Time still records. Distance and route need location access.',
      },
      unavailable: {
        title: 'Location is unavailable',
        hint: 'Time still records. Check that location is switched on.',
      },
      paused: { title: 'Paused', hint: 'Resume to carry on recording' },
      finding: 'Finding you',
      firstFix: 'Waiting for the first fix',
      accuracy: (now: number, needed: number) => `Accurate to ${now} m — needs ${needed} m or better`,
    },
  },
  summary: {
    saving: 'Saving…',
    finished: (activity: string) => `${activity} · finished`,
    openDetails: "Open this session's details",
  },
  detailsWindow: {
    splits: 'Time per km',
    tooShort: 'Too short for a split: under 10 m of route.',
    speedAndSplits: 'Speed and splits',
    noRouteCharts:
      'None for this session. Speed per minute and time per km are measured from the route, and this session has none.',
    noRouteHint: 'Added by hand, or location was not available while it ran.',
    edit: 'Edit',
    editLabel: 'Edit this session',
    delete: 'Delete',
    deleteLabel: 'Delete this session',
    deleteTitle: 'Delete this session?',
    deleteBody: 'It is removed from your totals, records and graphs, with its route.',
  },
  /** One session written by hand, or a finished one corrected. */
  sessionForm: {
    newTitle: 'Add a session',
    newSubtitle: 'For a treadmill, an indoor bike, or a run the phone did not record',
    editTitle: 'Edit session',
    activity: 'Activity',
    day: 'Day',
    previousDay: 'Previous day',
    nextDay: 'Next day',
    startTime: 'Started at',
    duration: 'Moving time',
    hours: 'h',
    minutes: 'min',
    seconds: 's',
    distance: 'Distance',
    calories: 'Calories',
    caloriesHint: 'Worked out from the activity, the time, the distance and your weight on that day.',
    recordedNote:
      'A recorded route stays as it was. Totals, records and graphs use the figures set here.',
    problems: {
      duration: 'Enter how long it lasted. Minutes and seconds go up to 59.',
      distance: 'Enter the distance, above 0 km.',
      speed: 'That is faster than anyone moves. Check the distance and the time.',
      time: 'Enter the start time as 07:30.',
    },
  },
  activityWindow: {
    since: (count: number, month: string) => `${sessions(count)} since ${month}`,
    records: 'Records',
    routes: 'Routes',
    noRoutes: (activity: string) => `No ${activity.toLowerCase()} sessions yet. Their routes will be here.`,
    seeAll: (count: number, activity: string) => `See all ${count} ${activity} sessions`,
  },
  sessionsWindow: {
    empty: 'No sessions yet.',
  },

  /* ------------------------------------------------------------ charts */

  /** An activity's distance chart. */
  chart: {
    /** A week's bar label: "Mon". */
    weekday: (date: DateKey) => WEEKDAY_SHORT[dayOfWeek(date)] as string,
    summary: (distance: string, period: string) => `${distance} in ${period}`,
    perDay: 'km per day · tap a bar for its day',
    perMonth: 'km per month · tap a bar for its day',
    empty: 'Nothing recorded in this period.',
  },
  /** A session's three charts. */
  charts: {
    speedSummary: (fastest: string, minute: number) =>
      `Speed per minute of moving time. Fastest ${fastest}, in minute ${minute}.`,
    speedTooltip: (minute: number, speed: string) => `min ${minute} · ${speed}`,
    speedCaption: 'km/h · minutes of moving time',
    calorieSummary: (kcal: number) => `Calories burned over the session, reaching ${kcal} kcal.`,
    calorieCaption: 'kcal so far · minutes of moving time',
    splitKm: (km: number) => `km ${km}`,
    /** The last, partial km — its distance already written: "the last 0.45 km". */
    splitPartial: (distance: string) => `the last ${distance} km`,
    splitTook: (split: string, time: string) => `${split} took ${time}`,
    splitsCaption: 'minutes per km',
    splitsPartialNote: ' · the pale bar is the last, partial km',
  },

  /* ------------------------------------------------------------ outside a screen */

  /**
   * The run alerts, as the notification shows them and the voice reads them —
   * what `lib/cardio-alerts.ts` builds each alert from.
   */
  alerts: {
    km: (metres) => ENGLISH_FORMATS.km(metres),
    kcal: ENGLISH_FORMATS.kcal,
    duration: ENGLISH_FORMATS.duration,
    kmLine: (km, total, split) => `${km} km · ${total} · last km ${split}`,
    targetLine: (amount) => `Target reached · ${amount}`,
    kilometres: (count) => `${count} ${count === 1 ? 'kilometre' : 'kilometres'}`,
    calories: (count) => `${count} ${count === 1 ? 'calorie' : 'calories'}`,
    hours: (count) => `${count} ${count === 1 ? 'hour' : 'hours'}`,
    minutes: (count) => `${count} ${count === 1 ? 'minute' : 'minutes'}`,
    seconds: (count) => `${count} ${count === 1 ? 'second' : 'seconds'}`,
    kmSpeech: (distance, total, split) => `${distance}. ${total}. Last kilometre, ${split}.`,
    targetSpeech: (amount) => (amount === null ? 'Target reached.' : `Target reached. ${amount}.`),
  } satisfies AlertWords,
  /** The language the alerts are read aloud in, as the speech engine names it. */
  speechLanguage: 'en',
  /** The run alerts' channel, as the phone's own notification settings list it. */
  alertChannel: {
    name: 'Run alerts',
    description: 'Each kilometre, and a reached target, while a cardio session records.',
  },
  /** What the recorder writes and shows outside any screen. */
  recorder: {
    /** The notification that keeps the recording alive with the screen off. */
    serviceTitle: (activity: string) => `${activity} in progress`,
    serviceBody: 'GreyFox is recording your route.',
    /** The title a new session's row is saved with. */
    sessionTitle: (activity: string) => `${activity} session`,
    recoveryFailed: 'An unfinished cardio session could not be restored',
  },
};
