/**
 * Words for today's workout: the live session, the set logger, the rest
 * timer, a finished session, one session's sets, and the windows that build
 * a session — see `en/index.ts`.
 *
 * A count is a function returning the whole phrase, never a number glued to
 * a word in the screen: French agrees its own plurals ("0 série").
 */
export const workout = {
  /** The page title, before a session and during one. */
  title: "Today's workout",
  /** A session, or a template, with no name of its own. */
  untitled: 'Workout',
  /** An exercise whose row could not be found. */
  exercise: 'Exercise',
  paused: 'Paused',
  /** The sessions already finished today, above the one being built. */
  doneToday: 'Done today',
  /** What a bodyweight set lifted, where a weight would be: "12 · bodyweight". */
  bodyweight: 'bodyweight',

  sets: (count: number) => `${count} ${count === 1 ? 'set' : 'sets'}`,
  /** The word alone, under a figure: "3" over "sets". */
  setWord: (count: number): string => (count === 1 ? 'set' : 'sets'),
  reps: (count: number) => `${count} ${count === 1 ? 'rep' : 'reps'}`,
  /** The same, where room is short: a headline figure, a narrow column. */
  repsShort: (count: number) => `${count} ${count === 1 ? 'rep' : 'reps'}`,
  exercises: (count: number) => `${count} ${count === 1 ? 'exercise' : 'exercises'}`,
  /** "1,250 kg moved" — the weight already written by `format.kg`. */
  moved: (kg: string) => `${kg} moved`,
  /** One exercise's line: "2 sets · 8+4/10 · 14 kg". See `summariseEntry`. */
  entrySummary: (sets: number, reps: string, load: string) =>
    `${sets} ${sets === 1 ? 'set' : 'sets'} · ${reps} · ${load}`,

  /** The running session. */
  session: {
    inProgress: (name: string) => `${name} · in progress`,
    running: 'Session running',
    resume: 'Resume',
    pause: 'Pause',
    finish: 'Finish',
    discard: 'Discard workout',
    discardLabel: 'Discard this workout without saving it',
    start: 'Start workout',
    progress: 'Progress',
    /** After "6/6". */
    allLogged: 'all logged',
    /** After "3/6". */
    exercisesLogged: 'exercises logged',
    minutesLeft: (minutes: number) => `~${minutes} min left`,
    exercises: 'Exercises',
    doneTodayCaption: 'Already finished and filed. This one files alongside them.',
    addToToday: 'Add to today',
    /** Two buttons side by side: the words, and what a screen reader says. */
    addExercises: 'Add exercises',
    addExercisesLabel: 'Add exercises',
    addTemplate: 'Add a template',
    addTemplateLabel: 'Add a template',
    setsLogged: (count: number) => `${count} ${count === 1 ? 'set' : 'sets'} logged`,
    markedDone: 'Marked done',
    last: (summary: string) => `Last: ${summary}`,
    /** What an exercise did last time: "3×8 · 40 kg". */
    lastSummary: (sets: number, reps: number, kg: string) => `${sets}×${reps} · ${kg}`,
    tapToLog: 'Tap to log',
    removeFromToday: (name: string | undefined) => `Remove ${name ?? 'exercise'} from today`,
  },

  /** Today's workout before there is one. */
  start: {
    againTitle: 'Another one?',
    emptyTitle: 'Nothing planned yet',
    againBody:
      'Today is already logged below. Start a second session the same three ways, and it files alongside the first.',
    emptyBody:
      "Let's build today's workout. Start from a day you have saved, write a new one, or just pick the exercises you feel like doing.",
    startAnother: 'Start another',
    howToStart: 'How to start',
    useTemplate: 'Use a template',
    noTemplates: 'You have not saved any days yet',
    savedTemplates: (count: number, names: string) => `${count} saved · ${names}`,
    createTemplate: 'Create a template',
    createTemplateSub: 'Write a day you can repeat, then start it',
    pickExercises: 'Pick exercises',
    pickExercisesSub: 'Choose what you feel like doing, today only',
    note:
      "Nothing is saved as a template unless you ask for it — picking exercises builds today's session and nothing else.",
    /** A way to start, read out whole. */
    modeLabel: (title: string, sub: string) => `${title}. ${sub}`,
  },

  /** The set logger — one exercise, while you are doing it. */
  logger: {
    notInWorkout: "This exercise is not in today's workout.",
    noEquipment: 'No equipment',
    marksToBeat: 'Marks to beat',
    todayMark: (mark: string) => `today ${mark}`,
    marksCaption: 'What this exercise has done before, so you know what beats it.',
    bestEver: 'Best ever',
    lastTime: 'Last time',
    nothingYet: 'nothing logged yet',
    lastDetail: (sets: number, when: string) => `${sets} ${sets === 1 ? 'set' : 'sets'} · ${when}`,
    noPrevious: 'no previous session',
    sets: 'Sets',
    setsLogged: (done: number, total: number) => `${done}/${total} logged`,
    setsCaption: 'Add a set, then type the reps and the weight you lifted for it.',
    emptyTitle: 'No sets logged yet',
    emptyBody:
      'Do the set first, then add it here and type what it actually was — the reps you got and the weight on the bar.',
    addSet: (number: number) => `Add set ${number}`,
    markDone: (name: string) => `Mark ${name} done`,
    markNotDone: (name: string) => `Mark ${name} not done`,
    undoDone: 'Mark as not done',
    done: 'Done with this exercise',
    logFirst: 'Log a set first',
    restTimer: 'Rest timer',
    restCaption: 'Starts when you press play — racking the bar, not typing the number.',
    note: "Today's note",
    noteCaption: 'One line for the version of you that trains this again.',
    notePlaceholder: 'Felt strong — try +2.5 kg next session',
    media: 'Photos & videos',
    mediaCaption: 'Tap one to see it full size.',
    noMedia: 'No photos or videos yet',
    noMediaHint: 'Add them on the exercise page — the row at the bottom of this screen.',
    muscles: 'Target muscles',
    links: 'Links',
    noLinks: 'Add a demo video or a form check on the exercise page.',
    exercise: 'Exercise',
    exerciseCaption: 'How to do it, every set and the history — the sets here are kept.',
    openDetailsLabel: (name: string) => `Open ${name} details`,
    openDetails: 'Open exercise details',
    pastSessions: (count: number) => `${count} past ${count === 1 ? 'session' : 'sessions'}`,
    mediaCount: (count: number) => `${count} media`,
    linkCount: (count: number) => `${count} links`,
    hint: 'Sets save as you type. The timer keeps running if you leave this screen.',
    /** Under a new record. */
    previousBest: (kg: string) => `Previous best ${kg}`,
    firstSet: 'Your first logged set',
  },

  /** One set's card in the logger. */
  setCard: {
    title: (number: number) => `Set ${number}`,
    drops: (count: number) => `${count} ${count === 1 ? 'drop' : 'drops'}`,
    remove: (number: number) => `Remove set ${number}`,
    drop: (number: number) => `Drop ${number}`,
    removeDrop: (drop: number, set: number) => `Remove drop ${drop} from set ${set}`,
    /** The labels inside the two boxes. */
    repsBox: 'Rep :',
    loadBox: 'Load :',
    loadPlaceholder: '-- KG',
    repsLabel: (set: number) => `Set ${set} reps`,
    dropRepsLabel: (set: number, drop: number) => `Set ${set} drop ${drop} reps`,
    loadLabel: (set: number) => `Set ${set} weight in kilograms`,
    dropLoadLabel: (set: number, drop: number) => `Set ${set} drop ${drop} weight in kilograms`,
    /** In the load box of an exercise with no weight to type. */
    bodyweight: 'Bodyweight',
    addDropLabel: (set: number) => `Add a drop to set ${set}`,
    addAnotherDrop: 'Add another drop',
    addDrop: 'Drop the weight, same set',
    repeatLabel: 'Fill this set with the previous numbers',
    repeatReps: (reps: number) => `Repeat ${reps} reps`,
    repeatLoad: (reps: number, kg: string) => `Repeat ${reps} × ${kg}`,
  },

  /** The rest timer: the chip that follows you and the ring in the logger. */
  rest: {
    rest: 'Rest',
    start: 'Start rest timer',
    resume: 'Resume rest timer',
    pause: 'Pause rest timer',
    restart: 'Restart rest timer',
    stop: 'Stop rest timer',
    restartButton: 'Restart',
    stopButton: 'Stop',
    /** Under the ring's clock. */
    ringPaused: 'paused',
    ringResting: 'resting',
    ringIdle: 'rest timer',
    hint: 'Starts only when you press play',
    /** The notification when a rest runs out, delivered with the screen off too. */
    alert: {
      channelName: 'Rest timer',
      channelDescription: 'When a rest between sets is over.',
      title: 'Rest over',
      body: (seconds: number) => `${seconds} s of rest are up — time for the next set.`,
    },
  },

  /** A session already finished today. */
  finished: {
    sessionOf: (number: number, total: number) => `Session ${number} of ${total}`,
    unweighed:
      'Bodyweight sets here counted no load — add your weight on Today and it is scored from then on.',
  },

  /** One day of one exercise, set by set. */
  detail: {
    topSet: 'top set',
    totalReps: (count: number): string => (count === 1 ? 'total rep' : 'total reps'),
    everySet: 'Every set',
    thatSession: 'That session',
    totals: 'Totals',
    volume: 'Volume',
    volumeHint: 'reps × weight, added up',
    rest: 'Rest',
    restHint: 'between each set',
    average: 'Average',
    averageHint: 'per rep',
    note: 'What you wrote',
    /** A row's label, in a column 42 points wide. */
    setRow: (number: number) => `SET ${number}`,
    dropRow: (number: number) => `↳ DROP ${number}`,
  },

  /** The windows that put exercises into today. */
  builder: {
    addTemplate: 'Add a template',
    startFromTemplate: 'Start from a template',
    searchTemplates: 'Search templates',
    noTemplates:
      'No templates yet. Write one with the button beside the search and it becomes a day you can start in one tap.',
    noTemplateMatch: 'No templates match that.',
    newTemplate: 'New template',
    /** The group filter: its short option, and that option's full name. */
    allGroupsShort: 'All',
    allGroups: 'All groups',
    pickExercises: 'Pick exercises',
    inGroup: (count: number, group: string) => `${count} in ${group}`,
    filterLabel: 'Filter by muscle group',
    searchExercises: 'Search exercises',
    noMatch: 'Nothing matches. Add one with the button beside the search.',
    noMatchInGroup: (group: string) =>
      `Nothing in ${group} matches. Try all groups, or add one with the button beside the search.`,
    newExercise: 'New exercise',
    /** Read before the exercise's name: "Add to today, Bench press". */
    removeFromToday: 'Remove from today,',
    addToToday: 'Add to today,',
    confirm: 'Done',
    confirmCount: (count: number) => `Done · ${count}`,
  },
};
