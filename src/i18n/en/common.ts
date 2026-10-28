/**
 * Words many screens share — the controls every page has, and what the app
 * says before it has a page at all.
 */
export const common = {
  back: 'Go back',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  done: 'Done',
  delete: 'Delete',
  edit: 'Edit',
  add: 'Add',
  remove: 'Remove',
  undo: 'Undo',
  create: 'Create',
  search: 'Search',
  archive: 'Archive',
  restore: 'Restore',
  pin: 'Pin',
  unpin: 'Unpin',
  ok: 'OK',
  today: 'Today',
  yesterday: 'Yesterday',
  never: 'Never',
  none: 'None',
  /** "Deleted" in the undo bar after a delete. */
  deleted: 'Deleted',
  notNow: 'Not now',
  openSettings: 'Open settings',
  tryAgain: 'Try again',
  /** A stepper's buttons, read out with what they change: "Less reminder time". */
  less: (what: string) => `Less ${what}`,
  more: (what: string) => `More ${what}`,
  /** The four periods a graph can show, wherever one is chosen. */
  periods: { day: 'Day', week: 'Week', month: 'Month', year: 'Year' },
};

/** The five tabs, read out by a screen reader — the bar itself shows icons. */
export const tabs = {
  today: 'Today',
  gym: 'Gym',
  graphs: 'Graphs',
  cardio: 'Cardio',
  settings: 'Settings',
};

/** The screen before the database is ready, and the one shown when reading it fails. */
export const app = {
  preparing: 'Preparing your data…',
  databaseFailed: 'The database could not be opened',
  seedFailed: 'Your starting data could not be written',
  readFailed: 'Something went wrong reading your data',
};
