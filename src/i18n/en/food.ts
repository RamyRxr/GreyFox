import { formatFieldValue } from '@/lib';

/** Words for the food area — see `en/index.ts`. */
export const food = {
  /** A weight in grams as it was typed: `120 g`, `37.5 g`. */
  grams: (grams: number) => `${grams} g`,
  /** One food of a meal on its card: "Oats 60 g". */
  portion: (name: string, grams: number) => `${name} ${grams} g`,
  /** A value on a pill: `142 kcal`, `25g P` — see `formatFieldValue`. */
  fieldValue: (field: { name: string; unit: string }, value: number) =>
    formatFieldValue(field, value),
  perHundred: 'per 100 g',
  /** The same, as a section heading. */
  perHundredTitle: 'Per 100 g',
  /** A food deleted from the library, in a meal that still lists it. */
  removedFood: 'Removed food',
  noValuesOnFood: 'No values on this food yet',
  /** "Edit Oats" — the pencil on a food or a meal, for a screen reader. */
  edit: (name: string) => `Edit ${name}`,
  /** "Remove Oats" — taking a food out of a meal. */
  removeFood: (name: string) => `Remove ${name}`,
  /** The weight box beside a food, for a screen reader. */
  weightInGrams: (name: string) => `${name} weight in grams`,
  /** A unit chip, for a screen reader: "Measure in g". */
  measureIn: (unit: string) => `Measure in ${unit}`,
  /** The note under a meal: why its totals are never stored. */
  mealStoresFoods:
    'A meal stores its foods and weights, never its totals. Correcting a food corrects every meal that contains it.',

  /** A food's card, in the library and in the picker. */
  card: {
    details: (name: string) => `${name} details`,
    choose: (name: string) => `Choose ${name}`,
  },

  /** One food, opened up. */
  detail: {
    title: 'Food',
    editFood: 'Edit food',
    valuesPerHundred: 'Values per 100 g',
    noValues: 'No values yet',
    noValuesHint: 'Tap the pencil above to add what is on the label.',
    note:
      'Stored per 100 g, the way a label is written. Logging a portion needs only its weight — the arithmetic happens on read.',
  },

  /** Logging one food at one weight. */
  entry: {
    title: 'What food did you eat?',
    subtitle: 'One food and its weight — the day adds it up for you.',
    addIt: 'Add it',
    food: 'Food',
    changeFood: (name: string) => `${name}. Change the food`,
    change: 'Change',
    chooseFood: 'Choose a food',
    howMuch: 'How much of it',
    comesTo: 'What it comes to',
    typeWeight: 'Type a weight and its values appear here.',
    noValuesOnIt: 'This food has no values on it yet. Edit it in Settings to add some.',
    hint: 'Choose a food, or add one that is not in your library yet.',
  },

  /** Adding or editing a food. */
  form: {
    nameRequired: 'Name required',
    nameRequiredBody: 'Give the food a name before saving.',
    editTitle: 'Edit food',
    newTitle: 'New food',
    subtitle: 'A name, a photo if you want one, and what is on the label',
    saveChanges: 'Save changes',
    addFood: 'Add food',
    nameLabel: 'What is it called',
    namePlaceholder: 'Chicken breast',
    nameA11y: 'Food name',
    replacePhoto: 'Replace the photo',
    addPhoto: 'Add a photo',
    photo: 'Photo',
    removePhoto: 'Remove the photo',
    noteLabel: 'Note — optional',
    notePlaceholder: 'Brand, shop, how it is cooked…',
    noteA11y: 'Note about this food',
    carries: 'Which values it carries',
    carried: (name: string, on: boolean) => `${name}${on ? ', carried' : ', not carried'}`,
    addValue: 'Add a new nutrition value',
    newValueTitle: 'NEW NUTRITION',
    cancelNewValue: 'Cancel new nutrition',
    newValuePlaceholder: 'Sodium, Fibre…',
    newValueA11y: 'New nutrition name',
    measuredIn: (unit: string) => `Measured in ${unit}. Tap to change.`,
    colourHint:
      'The colour is what identifies it on Today and on the chart. Its daily goal, if it gets one, is set in Settings.',
    createValue: 'Create nutrition',
    perHundredCaption: 'As written on the label. Every portion is scaled from these.',
    pickOne: 'Pick at least one value above, or this food adds nothing to a meal.',
    perHundredGrams: (name: string) => `${name} per 100 grams`,
    /** Ends the photo permission message: "GreyFox needs access to your photos …". */
    pickReason: 'to add one to a food',
  },

  /** Choosing one food, or several for a meal. */
  picker: {
    chooseFoods: 'Choose foods',
    chooseFood: 'Choose a food',
    /** `count` is already formatted: "1,204". */
    subtitle: (count: string, n: number) =>
      `${count} ${n === 1 ? 'food' : 'foods'} · pinned and recent first`,
    search: (count: string) => `Search ${count} foods`,
    noMatchAdd: 'No food matches that. Add it with the + beside the search.',
    noMatch: 'No food matches that.',
    newFood: 'New food',
    doneCount: (n: number) => `Done · ${n}`,
  },

  /** A saved meal, opened up. */
  mealDetail: {
    title: 'Meal',
    subtitle: 'Saved recipe',
    editMeal: 'Edit meal',
    ingredients: (n: number) => `${n} ${n === 1 ? 'ingredient' : 'ingredients'}`,
    addsUpTo: 'What it adds up to',
    noValues: 'None of these foods carry values yet.',
    inIt: 'What is in it',
    removed: (grams: number) => `Removed food · ${grams} g`,
  },

  /** Logging one meal. */
  mealEntry: {
    /** The name a meal saved with no name of its own is given. */
    defaultSavedName: 'Saved meal',
    /** The name a logged meal with no name and no foods is given. */
    defaultName: 'Meal',
    deleteTitle: 'Delete this meal?',
    deleteBody: 'It comes off the day. The foods in it stay in your library.',
    editTitle: 'Edit meal',
    newTitle: 'New meal',
    subtitle: 'What you ate, and what was in it',
    unsave: (name: string) => `Remove "${name}" from your saved meals`,
    save: 'Save this as a reusable meal',
    deleteFromDay: 'Delete this meal from the day',
    saveChanges: 'Save changes',
    addMeal: 'Add meal',
    nameLabel: 'Name of the meal',
    namePlaceholder: 'Usual breakfast',
    noteLabel: 'Note',
    notePlaceholder: 'Where it was from, how it went…',
    comesTo: 'What it comes to',
    fromRecipe: 'Start from a recipe',
    recipeChip: (name: string, on: boolean) => `${name}${on ? ', added' : ''}`,
    inIt: 'What is in it',
  },

  /** Adding or editing a saved meal, from Settings. */
  mealForm: {
    nameRequiredBody: 'Give the meal a name before saving.',
    emptyTitle: 'Nothing in it',
    emptyBody: 'Add at least one food and its weight.',
    subtitle: 'Foods and weights',
    calledHeading: 'WHAT IS IT CALLED?',
    nameA11y: 'Meal name',
    addsUpHeading: 'IT ADDS UP TO',
    inItHeading: 'WHAT IS IN IT',
  },

  /** The day's meals and foods. */
  meals: {
    titleToday: "Today's Meals & Foods",
    title: 'Meals & Foods',
    subtitleToday: 'Eating better starts with knowing what you actually ate.',
    addMeal: 'Add a meal',
    addFood: 'Add a food',
    dayTotal: 'Day total',
    logged: 'Logged',
    emptyTitle: 'Nothing logged yet',
    emptyHint: 'Add what you ate and the totals add themselves up.',
    /** The name a food logged on its own takes if it has since vanished. */
    defaultFoodName: 'Food',
    details: 'Details',
    mealDetails: (name: string) => `${name}, details`,
    more: (n: number) => `+${n} more`,
  },

  /** The values nutrition is measured in, under the food library in Settings. */
  fields: {
    name: 'Name',
    namePlaceholder: 'Fibre',
    nameA11y: 'Field name',
    target: 'Target',
    targetFor: (name: string) => `Daily target for ${name}`,
    hint:
      'Leave the target blank for no goal. A target applies from today; past days keep the one they had. It shows beside the value on Today and as a dashed line on the Graphs chart.',
    addField: 'Add field',
    tracked: 'Values tracked',
    /** `target` is already formatted. */
    targetPerDay: (target: string, unit: string) => `Target ${target} ${unit} per day`,
    noTarget: (unit: string) => `No daily target · ${unit}`,
    archiveName: (name: string) => `Archive ${name}`,
    noValues: 'No values yet',
    noValuesSub: 'Add one and it appears on Today',
    addValue: 'Add a value',
    archive: 'Archive',
    nothingArchived: 'Nothing archived',
    archiveHint:
      'Values you archive land here, with every meal that carries them. This is the undo, so nothing you archive is ever really gone.',
    archivedSub: 'Hidden from Today and from foods, still in your history',
    restoreName: (name: string) => `Restore ${name}`,
    restoreAllA11y: (n: number) => `Restore all ${n} archived values`,
    restoreAll: (n: number) => `Restore all ${n}`,
  },

  /** Picking foods and their weights, in a meal. */
  portions: {
    fromLibrary: 'FROM YOUR LIBRARY',
    chooseFoods: 'Choose foods',
    addOrRemove: 'Add or remove foods',
  },

  /** The table a day, a meal or a portion is read in. */
  values: {
    toggle: (name: string, hidden: boolean) =>
      `${name}, ${hidden ? 'hidden' : 'shown'}. Tap to change.`,
    doneChoosing: 'Done choosing values',
    choose: 'Choose which values to show',
    hint: 'Tap a value to show or hide it here. This changes the reading, not what was eaten.',
  },

  /** When a food's photo cannot be copied into the app. */
  photo: {
    notSaved: 'The photo could not be saved',
    keptPrevious: 'The food kept its previous photo.',
    savedWithout: 'The food was saved without one.',
    notMoved: 'Some food photos could not be moved into the app',
  },

  /** Why a meal could not be saved — see `describeMealClash`. */
  clash: {
    nameTaken: (name: string) =>
      `You already have a saved meal called "${name}". Give this one a different name.`,
    sameContents: (name: string) =>
      `This is the same food and the same weights as "${name}", which is already saved. Use that one instead.`,
  },
};
