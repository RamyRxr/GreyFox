import type { GraphView } from '@/types';

/**
 * Words the shared controls and windows say themselves — the parts every tab
 * uses. A label a screen hands one of them is that screen's, not this file's.
 */
export const ui = {
  /* ------------------------------------------------------------- frames */
  /** A sheet's back arrow, read out. */
  back: 'Back',

  /** The period bar on Graphs and on a cardio activity. */
  periodNav: {
    previous: {
      day: 'Previous day', week: 'Previous week', month: 'Previous month', year: 'Previous year',
    } satisfies Record<GraphView, string>,
    next: {
      day: 'Next day', week: 'Next week', month: 'Next month', year: 'Next year',
    } satisfies Record<GraphView, string>,
    /** The way home, read out. */
    backToThis: {
      day: 'Back to this day', week: 'Back to this week', month: 'Back to this month', year: 'Back to this year',
    } satisfies Record<GraphView, string>,
    /** The way home, as the button says it. */
    backTo: {
      day: 'Back to today', week: 'Back to this week', month: 'Back to this month', year: 'Back to this year',
    } satisfies Record<GraphView, string>,
  },

  /** A titled panel's edit controls. */
  panel: {
    /** What the controls call a panel with no title. */
    thisPanel: 'this panel',
    discard: 'Discard',
    discardChanges: (name: string) => `Discard changes to ${name}`,
    settingsFor: (name: string) => `Settings for ${name}`,
    /** The edit pill, read out: "Edit Hours", "Done editing Hours". */
    edit: (edit: string, name: string) => `${edit} ${name}`,
    doneEditing: (done: string, name: string) => `${done} editing ${name}`,
  },

  /** The searchable list every picker is. */
  browse: {
    nothingMatches: 'Nothing matches that.',
    createNew: 'Create a new one',
    /** A search that matched no name, so the contents were searched instead. */
    widened: (query: string) => `No name matches “${query}”. Showing what contains it instead.`,
  },

  /* ----------------------------------------------------------- controls */
  search: {
    clear: 'Clear search',
  },

  /** A card's pin, inspect, edit and delete buttons, read out with the card's name. */
  cardActions: {
    pin: (name: string) => `Pin ${name}`,
    unpin: (name: string) => `Unpin ${name}`,
    inspect: (name: string) => `See what is in ${name}`,
    edit: (name: string) => `Edit ${name}`,
    /** The delete button: the verb a caller chose, or "Delete", then the name. */
    act: (verb: string, name: string) => `${verb} ${name}`,
  },

  undo: {
    /** The button, read out with what it takes back: "Undo. Chicken deleted". */
    label: (message: string) => `Undo. ${message}`,
  },

  /** The small up-or-down chip beside a total. */
  delta: {
    noChange: 'no change',
    percent: (value: number) => `${value.toFixed(0)}%`,
  },

  notice: {
    dismiss: 'Dismiss',
    gotIt: 'Got it',
    alreadySaved: 'Already saved',
  },

  /* ------------------------------------------------------------ dialogs */
  color: {
    title: 'Color',
    hexCode: 'Colour hex code',
    hint: 'Tap a colour, or type a hex code to match one you already use.',
  },

  /** The unit a nutrition value is measured in. */
  unit: {
    title: 'Measured in',
    unit: 'Unit',
    measureIn: (unit: string) => `Measure in ${unit}`,
  },

  newCategory: {
    title: 'New hours category',
    subtitle: 'Give it a name and choose its color',
    name: 'Category name',
    placeholder: 'Reading, Sleep, Work…',
    target: 'Daily target',
    optional: '(optional)',
    targetHours: 'Daily target hours',
    /** Past what the day has left. `limit` is how much of it is still free. */
    overBudget: (day: number, limit: number) =>
      `Too much — targets across every category can add up to ${day} h, so this one can go up to ${limit} h.`,
    full: (day: number) =>
      `Your other targets already fill all ${day} h. Leave this blank, or lower another target first.`,
    free: (limit: number) => `Applies from today. Up to ${limit} h of the day is still free to aim at.`,
  },

  newField: {
    title: 'New nutrition field',
    subtitle: 'Give it a name, a unit and a color',
    name: 'Field name',
    placeholder: 'Fibre, Sugar…',
    target: 'Target',
    dailyTarget: 'Daily target',
    optional: 'A target is optional',
  },

  /** Renaming and recolouring one line of a chart, from Settings → Graphs. */
  editSeries: {
    title: { Category: 'Edit category', Value: 'Edit value' },
    subtitle: 'The colour marks its line and its target line alike',
    name: 'Name',
    nameOf: { Category: 'Category name', Value: 'Value name' },
    colour: 'Colour',
  },
};
