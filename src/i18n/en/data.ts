/**
 * What the data layer says: a write that failed, a backup, a restore, the
 * photo library.
 *
 * This code runs outside any screen, so it reads these through
 * `currentStrings()` at the moment it speaks — never at file level, which
 * would freeze the language the app started in.
 */
export const data = {
  /** `guard`'s alert, over the reason a write failed. */
  notSaved: 'That did not save',
  /**
   * A goal set on a day already past. Thrown as `PastGoalError`, whose message
   * is this English one, and said by `guard` in the app's language.
   */
  pastGoal: 'A past day keeps the goal it had. Goals can be changed from today on.',
  /** The spreadsheet export's column titles. */
  csv: {
    date: 'Date',
    startTime: 'Start',
    activity: 'Activity',
    movingMinutes: 'Moving time (min)',
    distanceKm: 'Distance (km)',
    calories: 'Calories (kcal)',
    speedKmh: 'Speed (km/h)',
    template: 'Template',
    exercise: 'Exercise',
    set: 'Set',
    part: 'Drop',
    reps: 'Reps',
    weightKg: 'Weight (kg)',
    note: 'Note',
    bodyKg: 'Body weight (kg)',
  },
  backup: {
    /** The share sheet's title. */
    shareTitle: 'GreyFox backup',
    notGreyFox: (missing: number) =>
      `This is not a GreyFox backup — it is missing ${missing} of the tables the app needs.`,
    nothingStaged: 'Nothing to restore — inspect a backup first.',
    /** After the reason the swap failed, which comes first. */
    restoreFailed: (reason: string) =>
      `${reason} Nothing was replaced. Close and reopen GreyFox before trying again.`,
    damagedMedia: 'This backup is damaged — one of its photos or clips is incomplete.',
  },
  media: {
    permissionTitle: 'Permission needed',
    /**
     * `reason` is the caller's ending, from its own dictionary in the same
     * language: "to add one to a food" / "pour en ajouter une à un aliment".
     */
    permissionBody: (reason: string) => `GreyFox needs access to your photos ${reason}.`,
    libraryFailed: 'Could not open your library',
  },
};
