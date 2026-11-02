/**
 * Words for the gym library — the Gym tab, an exercise's page and form, its
 * photos and links, templates, the workout log and the muscle map — see
 * `en/index.ts`.
 *
 * A count is a function, so each language agrees its own noun with the
 * number (`1 exercise`, `0 exercice`). Muscle group and measurement names
 * come from the database and are translated where they are read
 * (`i18n/built-in.ts`), not here.
 */
const exercises = (n: number): string => (n === 1 ? 'exercise' : 'exercises');

export const gym = {
  /* ------------------------------------------------------------ counts */
  /** The word alone, under a big figure: `12` / `exercises`. */
  exerciseUnit: exercises,
  exerciseCount: (n: number) => `${n} ${exercises(n)}`,
  categoryCount: (n: number) => `${n} ${n === 1 ? 'category' : 'categories'}`,
  sessionUnit: (n: number): string => (n === 1 ? 'session' : 'sessions'),
  sessionCount: (n: number) => `${n} ${n === 1 ? 'session' : 'sessions'}`,
  setUnit: (n: number): string => (n === 1 ? 'set' : 'sets'),
  setCount: (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`,
  repCount: (n: number) => `${n} ${n === 1 ? 'rep' : 'reps'}`,
  /** Under the number of times an exercise or a template has been done. */
  timesDone: (n: number): string => `${n === 1 ? 'time' : 'times'} done`,

  /* ------------------------------------------------------ shared words */
  exercise: 'Exercise',
  exercises: 'Exercises',
  /** A finished session with no template's name to go by. */
  workout: 'Workout',
  workoutLog: 'Workout log',
  templatesTitle: 'Workout templates',
  searchExercises: 'Search exercises',
  newExercise: 'New exercise',
  newTemplate: 'New template',
  addExercise: 'Add exercise',
  name: 'Name',
  saveChanges: 'Save changes',
  nothingMatches: 'Nothing matches that.',
  nothingLogged: 'Nothing logged yet',
  noSessionsYet: 'No sessions yet',
  neverLogged: 'Never logged',
  /** Under an exercise's name when it has no equipment written. */
  noEquipment: 'No equipment',
  details: 'Details',
  doneEditing: 'Done editing',
  /** In place of an exercise archived out of the library. */
  removedExercise: 'Removed exercise',
  /** A set that moved no recorded weight. */
  bodyweight: 'bodyweight',
  /** Tile and row labels, lower case under a figure. */
  rest: 'rest',
  time: 'time',
  volume: 'volume',
  /** `1m 30s rest` — `rest` is already formatted. */
  restLine: (rest: string) => `${rest} rest`,
  detailsOf: (name: string) => `${name} details`,
  seeDetailsFor: (name: string) => `See details for ${name}`,
  openName: (name: string) => `Open ${name}`,
  editName: (name: string) => `Edit ${name}`,
  pinName: (name: string) => `Pin ${name}`,
  unpinName: (name: string) => `Unpin ${name}`,
  archiveName: (name: string) => `Archive ${name}`,
  /** Stands in for a group's name when it has none to show. */
  thisGroup: 'this group',
  deleteGroup: (name?: string) => `Delete ${name ?? 'this group'}`,

  /* --------------------------------------------------------- Gym tab */
  home: {
    categories: 'Categories',
    categorySettings: 'Category settings',
    browse: 'Browse',
    templatesEmpty: 'Build a repeatable session',
    /** `when` is a relative day: "today", "3 days ago", "Aug 14". */
    logSummary: (sessions: number, when: string) =>
      `${sessions} ${sessions === 1 ? 'session' : 'sessions'} · last ${when}`,
    recent: 'Recent',
    noSetsYet: 'No sets yet',
    libraryEmpty: 'Your library is empty. Add an exercise with the button beside the search.',
    newCategory: 'New category',
    categoryPlaceholder: 'Calves',
  },

  /* -------------------------------------------------- one muscle group */
  group: {
    title: 'Muscle Group',
    editThis: 'Edit this group',
    groupName: 'Group name',
    namePlaceholder: 'Chest',
    meta: (n: number) => `${n} ${exercises(n)} in this group`,
    library: 'Library',
    librarySub: 'Edit to pin, rename or archive',
    emptyTitle: 'Nothing here yet',
    emptyHint: 'Add the exercises you train in this group, and they appear here.',
    pinned: 'Pinned',
    allExercises: 'All exercises',
    pinnedEmpty:
      'Nothing pinned yet. Tap the pencil above, then the pin on an exercise, to keep it up here.',
    restEmpty: 'Every exercise in this group is pinned.',
    discard: 'Discard',
    note:
      'Archiving hides an exercise from the library and from templates. '
      + 'Every set you have logged against it stays in your history. Only '
      + 'the name waits for Save — pins and archives apply as you make them.',
    /** The window opened from a group's tile in Gym settings. */
    windowEmpty: 'No exercise in this group matches that.',
    windowNew: 'Add an exercise to this group',
  },

  /** The question before a group is deleted. */
  deleteGroupNotice: {
    title: 'Delete this group?',
    message: (name: string) =>
      `If you delete ${name}, every exercise in it goes `
      + 'too — they leave the library and every template. Sets you have '
      + 'already logged against them stay in your history.',
    keep: 'Keep it',
    confirm: 'Delete group',
  },

  /** The muscle groups grid in Gym settings. */
  grid: {
    addGroupLabel: 'Add a muscle group',
    addGroup: 'Add group',
    tileLabel: (name: string, count: number, position: number) =>
      `${name}, ${count} ${exercises(count)}, position ${position}`,
    moveUp: (name: string) => `Move ${name} up`,
    moveDown: (name: string) => `Move ${name} down`,
  },

  /* ----------------------------------------------------- workout log */
  history: {
    emptyHint: 'Finish a workout from the Today tab and it lands here.',
    allTime: 'All time',
    timeTrained: 'time trained',
    setsLogged: (n: number) => `${n === 1 ? 'set' : 'sets'} logged`,
    sessions: 'Sessions',
    exercises: 'exercises',
    sets: 'sets',
  },

  /** One finished session. */
  session: {
    title: 'Session',
    notFound: 'Session not found',
    notFoundHint: 'It may have been cleared when the app restarted.',
    /** A template saved from a session with no template's name. */
    savedName: (date: string) => `Session ${date}`,
    savedDescription: (date: string) => `Saved from the session on ${date}.`,
    alreadySaved: (name: string) => `Already saved as the template "${name}"`,
    saveAsTemplate: 'Save this session as a template',
    older: 'Older session',
    newer: 'Newer session',
    position: (n: number, total: number) => `Session ${n} of ${total}`,
    topSet: 'Top set',
    stepHint: 'Use the arrows above to step through previous sessions.',
    /** When a session left open past its day cannot be saved. */
    bankFailedTitle: 'An earlier workout could not be saved',
    bankFailedBody: (detail: string) => `It is still open in today's workout. ${detail}`.trim(),
    /* Correcting a finished session. */
    edit: 'Edit',
    editSets: (exercise: string) => `Edit the sets of ${exercise}`,
    editTitle: 'Edit sets',
    noteLabel: 'Note',
    noSetsLeft: 'No sets left — saving takes this exercise out of the session.',
    removeExercise: 'Remove from this session',
    removeTitle: (exercise: string) => `Remove ${exercise}?`,
    removeBody: 'Its sets are taken out of this session, its records and the graphs.',
    deleteSession: 'Delete this session',
    deleteTitle: 'Delete this session?',
    deleteBody: 'Every exercise and set in it is removed from your history, records and graphs.',
    deleted: (date: string) => `Session of ${date} deleted`,
  },

  /* ------------------------------------------------- one exercise's page */
  detail: {
    groupTitle: (group: string) => `${group} group`,
    noEquipmentSet: 'No equipment set',
    atAGlance: 'At a glance',
    repsBest: 'reps best',
    kgBest: 'kg best',
    avgReps: 'avg reps',
    everySet: 'Every set',
    chartEmptyHint: 'Log this exercise from the Today tab and every set appears here.',
    musclesWorked: 'Muscles worked',
    photosVideos: 'Photos & videos',
    links: 'Links',
    linksEmptyHint: 'Add a demo video or a form check when you edit this exercise.',
    howTo: 'How to do it',
    noCues:
      'No cues written yet. Tap the pencil above and add what you keep '
      + 'forgetting between sessions — where the bar sits, how far to '
      + 'descend, what the last rep should feel like.',
    history: 'History',
    historyEmptyHint: 'Every day you log this exercise gets a row here.',
    note:
      'Tap any day to see that session set by set. The flame marks the heaviest '
      + 'you have ever gone on this exercise.',
    best: 'Best',
  },

  /** An exercise's links, and the library card's figures. */
  links: {
    none: 'No links yet',
    couldNotOpen: 'Could not open that link',
  },
  libraryCard: {
    max: 'Max',
  },

  /* ---------------------------------------------------- exercise form */
  form: {
    newSubtitle: 'Add one to your library',
    editTitle: 'Edit exercise',
    nameRequired: 'Name required',
    nameRequiredBody: 'Give the exercise a name before saving.',
    identity: 'Identity',
    identityTitle: 'What is it called?',
    namePlaceholder: 'Weighted Dips',
    equipment: 'Equipment',
    equipmentPlaceholder: 'Bodyweight + belt',
    equipmentHint:
      'Equipment shows under the name everywhere the exercise appears, so '
      + 'write what you actually reach for — EZ bar, cable at the mid pulley, '
      + 'the leg press by the window.',
    group: 'Group',
    groupTitle: 'Which muscle group?',
    newGroup: '+ New group',
    groupName: 'Group name',
    groupPlaceholder: 'Calves',
    addGroup: 'Add group',
    measurement: 'Measurement',
    measurementTitle: 'How is a set measured?',
    /** The tag on a measurement option the user made. */
    yours: 'yours',
    measureNamePlaceholder: 'Bodyweight + kg',
    explanation: 'Explanation',
    explanationPlaceholder: 'Weighted dips or pull-ups',
    basisQuestion: 'WHEN YOU LOG A SET, WHAT IS THE NUMBER?',
    /** What a new measurement option is filed under — see `MeasurementOption`. */
    bases: {
      weight_reps: {
        label: 'The weight is the whole load',
        hint: 'A barbell, dumbbells, a machine stack. Type 80 and 80 kg moved.',
      },
      bodyweight: {
        label: 'There is no weight to type',
        hint: 'Push-ups, pull-ups, sit-ups. You log reps, and the load is you.',
      },
      bodyweight_plus: {
        label: 'The weight is added on top of you',
        hint: 'Weighted dips, a belt on pull-ups. Type 20 and it means you plus 20.',
      },
    },
    basisNote:
      'This is the arithmetic, not the wording. Volume is reps times the '
      + 'load, so the app has to know whether the load is what you typed, '
      + 'what you weigh, or both added together. Get it wrong and the '
      + 'number is wrong for months with nothing to point at — the two '
      + 'bodyweight answers use the weight you record on the Today screen.',
    addIt: 'Add it',
    addYourOwn: 'Add your own',
    technique: 'Technique',
    techniqueTitle: 'How do you do it?',
    description: 'Description',
    descriptionPlaceholder: 'Lean forward, elbows ~45°, full depth.',
    descriptionHint:
      'Form cues are the thing you forget between sessions. This shows on the '
      + 'exercise page and beside you while you log a set.',
    links: 'Links',
    linksTitle: 'Where to watch it',
    removeLink: (link: string) => `Remove ${link}`,
    linkPlaceholder: 'youtube.com/watch?v=…',
    newLink: 'New link',
    addLink: 'Add link',
    linksHint:
      'A demo video, a form check, an article — as many as you like. Tapping '
      + 'one on the exercise page opens it in your browser.',
    media: 'Media',
    photosVideos: 'Photos & videos',
    mediaHint: 'These are attached the moment the exercise is saved.',
  },

  /** Picking several exercises from the library at once. */
  picker: {
    title: 'Add exercises',
    subtitle: 'Tap a name to read it first',
    selectSome: 'Select some exercises',
    addN: (n: number) => `Add ${n} ${exercises(n)}`,
    select: (name: string) => `Select ${name}`,
    noMatch: 'Nothing matches',
    noMatchHint: 'Try a different search.',
    nothingLeft: 'Nothing left to add',
    nothingLeftHint: 'Every exercise in your library is already here.',
  },

  /* ------------------------------------------------- photos and clips */
  media: {
    /** Finishes "GreyFox needs access to your photos …" when access is refused. */
    pickReason: 'to attach them to an exercise',
    attachFailed: (n: number) => `${n} ${n === 1 ? 'file' : 'files'} could not be attached`,
    attachFailedBody: (reason: string) =>
      `It may still be downloading from the cloud, or the phone may be out of space.\n\n${reason}`,
    open: (kind: 'image' | 'video') => `Open this ${kind}`,
    remove: (kind: 'image' | 'video') => `Remove this ${kind}`,
    photo: 'Photo',
    video: 'Video',
    more: 'More',
    addPhoto: 'Add a photo',
    addVideo: 'Add a video',
    addMore: 'Add photos or videos',
    tapFullScreen: 'Tap the frame for full screen',
    unavailableTitle: 'Video needs a new build',
    unavailableBody:
      'Playback is a native module, so it only appears in a development build '
      + 'made after it was added. Run `npx expo run:android` once and clips play '
      + 'here. Photos are unaffected.',
    speed: 'SPEED',
    /** A playback speed: `0.5×`. */
    rate: (rate: number) => `${rate}×`,
    playAt: (rate: number) => `Play at ${rate} times speed`,
  },

  /** The "Muscles worked" map's legend. */
  muscles: {
    main: 'Main',
    helps: 'Helps',
    /** The whole map, read out: "Muscles worked. Main: Chest. Helps: Triceps". */
    describe: (main: readonly string[], helpers: readonly string[]) => {
      const parts = [
        main.length > 0 ? `Main: ${main.join(', ')}` : '',
        helpers.length > 0 ? `Helps: ${helpers.join(', ')}` : '',
      ];
      return `Muscles worked. ${parts.filter(Boolean).join('. ')}`;
    },
  },

  /** The default rest, in Gym settings. */
  restSetting: {
    label: 'Rest time between sets :',
    /** What its stepper changes, for its "Less"/"More" buttons. */
    stepper: 'rest',
  },

  /* -------------------------------------------------------- templates */
  templates: {
    search: 'Search templates',
    empty:
      'No templates yet. Build one with the button beside the search and it becomes a day you can start in one tap.',
    more: (n: number) => `+${n} more`,
    noExercises: 'No exercises yet — tap to add some',
    deleted: (name: string) => `${name} deleted`,
    removedFrom: (exercise: string | undefined, template: string) =>
      `${exercise ?? 'Exercise'} removed from ${template}`,
    planned: 'planned',
    restCustom: 'rest · custom',
    whatFor: 'What it is for',
    editDetailsLabel: 'Edit name, rest and planned length',
    editDetails: 'Name, rest & length',
    overriding: (rest: string) => `Overriding the global rest with ${rest}`,
    following: (rest: string) => `Following the global rest of ${rest}`,
    emptyTitle: 'Nothing in this template yet',
    emptyEditing: 'Add exercises from your library below.',
    emptyReading: 'Tap the pencil above to add exercises from your library.',
    /** Read out before an exercise's name on its remove button. */
    removeVerb: 'Remove from this template,',
    missing: (n: number) =>
      `${n} ${exercises(n)} in this template ${n === 1 ? 'is' : 'are'} no longer in your library.`,
  },

  templateForm: {
    editTitle: 'Edit template',
    newSubtitle: 'A repeatable session',
    addTemplate: 'Add template',
    theDay: 'The day',
    whatCalled: 'What it is called',
    namePlaceholder: 'Push day',
    descriptionPlaceholder: 'Heavy chest, light triceps',
    descriptionHint:
      "The description shows under the name on this day's own page. One "
      + 'line about what it is for is usually enough.',
    pacing: 'Pacing',
    pacingLabel: 'How the day is paced',
    restCaps: 'REST',
    durationCaps: 'DURATION',
    restStepper: 'rest',
    durationStepper: 'workout duration',
    durationHint:
      'Duration is a plan, never a measurement. Once this day has actually '
      + 'been run, its page shows the real average instead and this becomes the '
      + 'fallback. Leave it at zero for no plan at all.',
    whatsIn: 'What is in it',
    emptyHint:
      'Nothing in it yet. A day needs at least one exercise before it can '
      + 'start a session.',
    removeChosen: (name?: string) => `Remove ${name ?? 'exercise'}`,
    choose: 'Choose exercises',
    change: 'Change what is in it',
    libraryEmpty:
      'Your library is empty. Create an exercise with the button beside the search, and it can go in this day.',
    noMatch:
      'Nothing matches that. Try a different search, or create it with the button beside the search.',
  },
};
