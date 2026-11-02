/** Settings, page by page. */
export const settings = {
  general: {
    title: 'General',
    appearance: 'Appearance',
    language: 'Language',
    /**
     * Each language in its own words, the way every phone lists them: someone
     * who reads only French looks for "Français", not for "French".
     */
    languages: { en: 'English', fr: 'Français', system: 'System' },
    theme: 'Theme',
    themes: { dark: 'Dark', light: 'Light', system: 'System' },
    weeksAndGraphs: 'Weeks & graphs',
    weekStartsOn: 'Week starts on',
    weekdays: { sunday: 'Sunday', monday: 'Monday' },
    defaultGraphView: 'Default graph view',
    reminders: 'Reminders',
    dailyReminder: 'Daily log reminder',
    reminderOn: (time: string) => `Every day around ${time}`,
    reminderOff: 'A nudge to log the day, at a time you choose.',
    time: 'Time',
    /** What the time stepper changes, for its "Less"/"More" buttons. */
    reminderTime: 'reminder time',
    note:
      'Week start affects every total on Graphs: changing it regroups your history rather than altering it. '
      + 'Default graph view is the period each section of Graphs opens on. '
      + 'The reminder comes from the phone itself: nothing is sent anywhere to deliver it.',
    reminderFailed: 'The reminder could not be set',
    expoGoTitle: 'Not available in Expo Go',
    expoGoBody: 'Expo Go cannot schedule notifications. The reminder works in the installed app.',
    blockedTitle: 'Notifications are off for GreyFox',
    blockedBody:
      'The phone will not ask again. Allow notifications for GreyFox in its settings, then switch this on.',
  },
  /** The hub: a status card, then a row per page. */
  hub: {
    subtitle: 'Preferences',
    version: 'Version',
    streak: 'Current streak',
    streakDays: (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`,
    lastBackup: 'Last backup',
    neverExported: 'Nothing has been exported yet',
    onlyOnPhone: 'Anything logged since is only on this phone',
    app: 'App',
    generalSub: 'Language, theme, week start, reminders',
    backup: 'Backup & restore',
    backupSub: 'Export or import everything',
    about: 'About & credits',
    aboutSub: 'Where the exercises, foods and maps come from, and the licences',
    privacy: 'Privacy policy',
    privacySub: 'What stays on your phone, and what goes online',
    domains: 'Domains',
    hours: 'Hours',
    hoursSub: 'Categories, their colours and daily targets',
    nutrition: 'Nutrition',
    nutritionSub: 'The values you track, their colours and targets',
    foodsMeals: 'Foods & Meals',
    foodsMealsSub: 'Ingredients per 100 g, and the recipes built from them',
    graphs: 'Graphs',
    graphsSub: 'What the Home charts draw, across every domain',
    gym: 'Gym',
    gymSub: 'Templates, rest timer, muscle groups',
    cardio: 'Cardio',
    cardioSub: 'Activities and weekly goals',
  },
  /** Backup & restore — its title is `hub.backup`. */
  backup: {
    /** Settings → Backup & restore → Spreadsheet. */
    csv: {
      section: 'Spreadsheet',
      intro:
        'Each area as a CSV file for Excel, Numbers or Google Sheets. It is a copy to read — '
        + 'to restore the app, use the backup above.',
      hours: 'Hours',
      nutrition: 'Nutrition',
      workouts: 'Workouts',
      cardio: 'Cardio',
      body: 'Body weight',
      rows: (count: number) => (count === 1 ? '1 row' : `${count} rows`),
      nothingYet: 'Nothing logged yet',
      shareTitle: 'Share the spreadsheet',
      failed: 'The spreadsheet could not be written',
    },
    onlyCopy: 'The phone is the only copy',
    onlyCopyBody:
      'Nothing is uploaded anywhere. Uninstalling the app deletes every entry, every exercise and '
      + 'every recorded route. An export is the only way any of it survives.',
    exportSection: 'Export',
    exportRow: 'Export backup',
    exportSub: 'Everything, photos and clips included, as one file for the share sheet',
    lastExport: 'Last export',
    restoreSection: 'Restore',
    importRow: 'Import backup',
    importSub: 'Replaces everything currently on this device',
    working: 'Working…',
    exportNow: 'Export now',
    note:
      'One file holds everything: every entry, every recorded route, your food photos, and the '
      + 'photos and clips on each exercise. Keep it somewhere that is not this phone.',
    deleteSection: 'Delete',
    deleteAll: 'Delete all data',
    deleteAllSub: 'Erases everything on this phone and starts fresh',

    noShareSheet: 'No share sheet',
    noShareSheetBody: 'This device cannot share files.',
    exportFailed: 'Export failed',
    /** What a backup holds, counted, for the question before a restore. */
    holds: {
      hours: (n: number) => `${n} logged ${n === 1 ? 'hour' : 'hours'}`,
      meals: (n: number) => `${n} ${n === 1 ? 'meal' : 'meals'}`,
      workouts: (n: number) => `${n} ${n === 1 ? 'workout' : 'workouts'}`,
      cardio: (n: number) => `${n} cardio ${n === 1 ? 'session' : 'sessions'}`,
      media: (n: number) => `${n} ${n === 1 ? 'photo or clip' : 'photos and clips'}`,
    },
    replaceTitle: 'Replace everything on this device?',
    /** `holds` has at least two parts: the last joins with "and". */
    replaceBody: (holds: readonly string[]) =>
      `That backup holds ${holds.slice(0, -1).join(', ')} and ${holds[holds.length - 1]}.\n\n`
      + 'Everything currently in the app is deleted and replaced. This cannot be undone.',
    replace: 'Replace',
    restoreFailed: 'Restore failed',
    restoredTitle: 'Restored — close and reopen the app',
    restoredBody:
      'The database has been replaced. GreyFox has to be fully closed and '
      + 'reopened before it can read it; until then the screens are still '
      + 'holding the old one.',
    unreadable: 'That file could not be read',

    recordingTitle: 'A cardio session is recording',
    recordingBody: 'Finish or discard it first, then delete.',
    neverExported: 'You have never exported a backup.',
    /** `age` is `dates.backupAge`: "Yesterday", "3 days ago". */
    lastExportWas: (age: string) => `Last export: ${age}.`,
    eraseTitle: 'Delete all data?',
    eraseBody: (lastExport: string) =>
      'Every logged hour, meal, workout and cardio route, every photo and clip, and '
      + 'all your settings are erased from this phone. GreyFox then starts again as '
      + `if it had just been installed. This cannot be undone.\n\n${lastExport}`,
    exportFirst: 'Export first',
    deleteEverything: 'Delete everything',
    deleteFailed: 'Delete failed',
    erasedTitle: 'Deleted — close and reopen the app',
    erasedBody: 'Everything has been deleted. Close GreyFox fully and open it again to start fresh.',
  },
  about: {
    title: 'About',
    version: (version: string) => `Version ${version}`,
    madeBy: 'Made by',
    credits: 'Credits',
    /**
     * **The same in every language, word for word.** RepDB's licence allows its
     * exercises in an app on the condition of a visible link reading exactly
     * this. `repdbSub` under it is where a language explains it.
     */
    repdb: 'Exercise data by RepDB (repdb.co)',
    repdbSub: 'The 643 exercises in the starting library, their steps, muscles and pictures',
    usda: 'Food values: USDA FoodData Central',
    usdaSub: '184 of the 200 starting foods; the rest from home recipes or a label',
    maps: 'Maps © OpenStreetMap contributors',
    mapsSub: 'Tiles by OpenFreeMap, map style © OpenMapTiles',
    medicalNote:
      'Exercise information is for general guidance and is not medical advice. Check with a '
      + 'doctor before starting a new training programme.',
    legal: 'Legal',
    privacySub: 'What stays on your phone, and the two things that go online',
    licences: 'Open-source licences',
    licencesSub: (count: number) => `The ${count} packages GreyFox is built on`,
  },
  licences: {
    intro: (count: number) =>
      `GreyFox is built on these ${count} open-source packages, each under its own licence. `
      + 'Their Android parts also include libraries from Google (AndroidX, Firebase), Square '
      + '(OkHttp), Bumptech (Glide), Meta (Fresco, Hermes) and MapLibre, under the Apache 2.0, '
      + 'MIT and BSD licences.',
    /**
     * Said where the texts are not in the app's language: they are shown as
     * written, because the original is the version that holds. English has
     * nothing to say here.
     */
    originalLanguage: null as string | null,
  },
  /** Read out by the icon-only buttons on a row, with the row's name. */
  rows: {
    edit: (name: string) => `Edit ${name}`,
    archive: (name: string) => `Archive ${name}`,
    restore: (name: string) => `Restore ${name}`,
  },
  /** The heading over the legend that explains a page's icon buttons. */
  controlsHeading: 'What the controls do',
  /**
   * Hours — its title is `hub.hours`. Numbers arrive raw, so each language
   * writes its own decimals.
   */
  hours: {
    categories: 'Categories',
    budgetOver: (free: number, over: number) =>
      `${free.toFixed(1)} h free — over by ${over.toFixed(1)} h`,
    budgetFree: (free: number, day: number) => `${free.toFixed(1)} h of ${day} still free`,
    targetSub: (hours: number) => `Target ${hours} h/day`,
    noTarget: 'No daily target',
    name: 'Name',
    namePlaceholder: 'Reading',
    nameLabel: 'Category name',
    target: 'Target',
    targetLabel: (name: string) => `Daily target for ${name} in hours`,
    tooMuch: (max: number) => `Too much — this one can go up to ${max} h.`,
    appliesFrom: (free: number) =>
      'Applies from today; past days keep the target they had. Leave it blank for no target. '
      + `${free.toFixed(1)} h of the day are still unclaimed.`,
    noCategories: 'No categories yet',
    noCategoriesSub: 'Add one and it appears on Today',
    addCategory: 'Add category',
    archiveSection: 'Archive',
    nothingArchived: 'Nothing archived',
    nothingArchivedHint:
      'Categories you archive land here, with every hour they hold. This is the undo, so '
      + 'nothing you archive is ever really gone.',
    archivedSub: 'Hidden from Today, still in your history',
    restoreAll: (count: number) => `Restore all ${count}`,
    restoreAllLabel: (count: number) => `Restore all ${count} archived categories`,
    nameRequired: 'Name required',
    nameRequiredBody: 'A category needs a name.',
    doesNotFit: 'That does not fit in a day',
    doesNotFitBody: (day: number, max: number) =>
      `Targets across every category can add up to ${day} hours at most. This one can go up to ${max} h.`,
    editLegend:
      'Rename the category and pick its colour. The colour is what identifies it everywhere — '
      + 'the dot on Today, its band on the chart, its slice of the bar.',
    archiveLegend:
      'Hides it from Today and from pickers without touching a single hour you have logged. '
      + 'Past charts keep it, and it can be restored below. This is not delete, and there is no delete.',
  },
  /** Nutrition — its title is `hub.nutrition`. */
  nutrition: {
    subtitle: (settings: string, count: number) =>
      `${settings} · ${count} ${count === 1 ? 'value' : 'values'} tracked`,
    valuesTracked: 'Values tracked',
    editLegend:
      'Rename the value, choose its unit, set a daily target and pick its colour. The colour is '
      + 'what identifies it everywhere — the dot on Today, its slice of the bar, its line on the chart.',
    archiveLegend:
      'Hides it from Today and from foods without touching a single meal you have logged. Past '
      + 'charts keep it, and it can be restored above. This is not delete, and there is no delete.',
    note:
      'Foods and saved meals live under Settings → Foods & Meals. A food is a row of numbers '
      + 'under these values, so these come first.',
  },
  /** Graphs — its title is `hub.graphs`, its sections `hub.hours` and `hub.nutrition`. */
  graphs: {
    subtitle: (settings: string) => `${settings} · what the Home charts draw`,
    everythingAtOnce: 'Everything at once',
    showHoursChart: 'Show the hours chart',
    everyCategoryDrawn: 'Every category is drawn',
    someCategoriesHidden: 'Some categories are hidden',
    showEveryTarget: 'Show every target line',
    everyGoalDrawn: 'Every goal is drawn',
    someGoalsHidden: 'Some goals are hidden',
    goalsDrawn: 'The goals you are drawing',
    claimed: (claimed: number, day: number, unclaimed: number) =>
      `${claimed.toFixed(1)} h of ${day} claimed · ${unclaimed.toFixed(1)} h unclaimed`,
    noCategoriesHint: 'Add one under Settings → Hours and it appears here.',
    hourTarget: (hours: number) => `${hours} h/day`,
    noTarget: 'No target',
    showNutritionCharts: 'Show the nutrition charts',
    everyValueDrawn: 'Every value is drawn',
    someValuesHidden: 'Some values are hidden',
    noValues: 'No values yet',
    noValuesHint: 'Add one under Settings → Nutrition and it appears here.',
    /** `amount` is already written as a number: `format.count`. */
    fieldTarget: (amount: string, unit: string) => `${amount} ${unit}/day`,
    noTargetUnit: (unit: string) => `No target · ${unit}`,
    line: 'Line',
    targetLine: 'Target line',
    editLegend:
      'Rename the series and pick its colour. One colour serves both marks — the line and its '
      + 'dashed target — because they are the same series said twice.',
    lineLegend:
      'Whether it is drawn at all. Turning it off changes nothing about the data; the series stays '
      + 'live on Today and in every total. It just stops competing for space on a chart that only '
      + 'carries a few lines legibly.',
    targetLineLegend:
      'Whether its goal is drawn as a dashed line across the chart. Greyed out when the series has '
      + 'no target — set one on Hours or on Nutrition first. Turning the line off takes its target '
      + 'with it: a goal floating over a series you cannot see means nothing.',
    everythingLegend:
      'The two switches at the top of each section are the same switches, written across every '
      + 'row. They read as on only when every row is on, so a single row turned off turns the '
      + 'master off with it.',
    note:
      'Nothing here changes what is recorded. It only decides what the Home tab draws — the '
      + 'numbers are the same either way.',
    drawLine: (name: string) => `Draw ${name} on the chart`,
    drawTarget: (name: string) => `Draw ${name}'s target line`,
  },
  /** Gym — its title is `hub.gym`. */
  gym: {
    subtitle: (settings: string, templates: number, exercises: number) =>
      `${settings} · ${templates} ${templates === 1 ? 'template' : 'templates'} · `
      + `${exercises} ${exercises === 1 ? 'exercise' : 'exercises'}`,
    templates: 'Workout templates',
    noTemplates: 'No templates yet',
    noTemplatesHint: 'A template is a session you repeat — the exercises, the order, and how long you rest.',
    seeAllTemplates: (count: number) => `See all ${count} templates`,
    addTemplate: 'Add template',
    restTimer: 'Rest timer',
    muscleGroups: 'Muscle groups',
    groupsCaption: 'Tap one to see its exercises. The arrows set the order the Gym tab shows them in.',
    note:
      'These groups are a starting point, not a fixed list. Deleting one takes its exercises out '
      + 'of the library with it; the sets you have already logged against them stay in your history.',
    allTemplates: 'All templates',
    searchTemplates: 'Search templates or exercises',
    newGroup: 'New muscle group',
    groupPlaceholder: 'Calves',
    /** Named in the delete question when the group has gone from the list. */
    thisGroup: 'this group',
    /** The undo bar, after an exercise is taken out of the library. */
    removed: (name: string) => `${name} removed`,
  },
  /** Foods & Meals — its title is `hub.foodsMeals`. */
  foodsMeals: {
    subtitle: (settings: string, foods: number, meals: number) =>
      `${settings} · ${foods} ${foods === 1 ? 'food' : 'foods'} · ${meals} ${meals === 1 ? 'meal' : 'meals'}`,
    foods: 'Foods',
    noFoods: 'No foods yet',
    noFoodsHint: 'Save what you eat often, with its values per 100 g, and logging becomes a weight.',
    /** `count` is already written as a number: `format.count`. */
    seeAllFoods: (count: string) => `See all ${count} foods`,
    addFood: 'Add food',
    savedMeals: 'Saved meals',
    addFoodsFirst: 'Add some foods first',
    addFoodsFirstHint: 'A meal is foods and weights, so the library has to have something in it.',
    noMeals: 'No saved meals yet',
    noMealsHint: 'Save what you eat regularly and logging it becomes one tap.',
    seeAllMeals: (count: number) => `See all ${count} meals`,
    addMeal: 'Add meal',
    allFoods: 'All foods',
    /** `count` written as a number, `n` the same count for the plural. */
    foodCount: (count: string, n: number) => `${count} ${n === 1 ? 'food' : 'foods'}`,
    searchFoods: (count: string) => `Search ${count} foods`,
    allMeals: 'All meals',
    searchMeals: 'Search meals or ingredients',
    /** The undo bar, after a food or a meal is deleted. */
    deleted: (name: string) => `${name} deleted`,
    morePortions: (count: number) => `  ·  +${count} more`,
    details: (name: string) => `${name} details`,
  },
};

/** The daily reminder as the phone shows it, and its channel in the phone's settings. */
export const reminder = {
  channelName: 'Daily reminder',
  channelDescription: 'A nudge to log the day, once a day at the time you set.',
  title: 'Time to log today',
  body: 'Hours, meals, training — whatever today held.',
};
