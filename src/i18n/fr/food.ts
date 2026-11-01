import { FRENCH_NUMBERS, formatCount } from '@/lib';
import type { Strings } from '../en';
import { FRENCH_FORMATS } from '../format';
import { oneOrOther } from '../languages';

/** A number as it was typed, with the French decimal comma: `37,5`. */
const decimal = (value: number) => String(value).replace('.', ',');

/** See `en/food.ts`. */
export const food: Strings['food'] = {
  grams: (grams) => `${decimal(grams)} g`,
  portion: (name, grams) => `${name} ${decimal(grams)} g`,
  fieldValue: (field, value) => (field.unit === 'kcal'
    ? FRENCH_FORMATS.kcal(value)
    : `${formatCount(value, 0, FRENCH_NUMBERS)}${field.unit} ${field.name.charAt(0).toUpperCase()}`),
  perHundred: 'pour 100 g',
  perHundredTitle: 'Pour 100 g',
  removedFood: 'Aliment supprimé',
  noValuesOnFood: "Aucune valeur sur cet aliment pour l'instant",
  edit: (name) => `Modifier ${name}`,
  removeFood: (name) => `Retirer ${name}`,
  weightInGrams: (name) => `${name}, poids en grammes`,
  measureIn: (unit) => `Mesurer en ${unit}`,
  mealStoresFoods:
    'Un repas garde ses aliments et leurs poids, jamais ses totaux. Corriger un aliment corrige tous les repas qui le contiennent.',

  card: {
    details: (name) => `${name}, détails`,
    choose: (name) => `Choisir ${name}`,
  },

  detail: {
    title: 'Aliment',
    editFood: "Modifier l'aliment",
    valuesPerHundred: 'Valeurs pour 100 g',
    noValues: "Aucune valeur pour l'instant",
    noValuesHint: "Touchez le crayon ci-dessus pour ajouter ce qui figure sur l'étiquette.",
    note:
      "Enregistré pour 100 g, comme sur une étiquette. Pour noter une portion, il suffit de son poids : le calcul se fait à l'affichage.",
  },

  entry: {
    title: 'Quel aliment avez-vous mangé ?',
    subtitle: 'Un aliment et son poids : la journée fait le total pour vous.',
    addIt: 'Ajouter',
    food: 'Aliment',
    changeFood: (name) => `${name}. Changer d'aliment`,
    change: 'Changer',
    chooseFood: 'Choisir un aliment',
    howMuch: 'Quelle quantité',
    comesTo: 'Ce que ça représente',
    typeWeight: "Saisissez un poids et ses valeurs s'affichent ici.",
    noValuesOnIt: "Cet aliment n'a encore aucune valeur. Modifiez-le dans Réglages pour en ajouter.",
    hint: "Choisissez un aliment, ou ajoutez-en un qui n'est pas encore dans votre bibliothèque.",
  },

  form: {
    nameRequired: 'Nom requis',
    nameRequiredBody: "Donnez un nom à l'aliment avant d'enregistrer.",
    editTitle: "Modifier l'aliment",
    newTitle: 'Nouvel aliment',
    subtitle: "Un nom, une photo si vous voulez, et ce qui figure sur l'étiquette",
    saveChanges: 'Enregistrer',
    addFood: 'Ajouter',
    nameLabel: 'Son nom',
    namePlaceholder: 'Blanc de poulet',
    nameA11y: "Nom de l'aliment",
    replacePhoto: 'Remplacer la photo',
    addPhoto: 'Ajouter une photo',
    photo: 'Photo',
    removePhoto: 'Retirer la photo',
    noteLabel: 'Note (facultatif)',
    notePlaceholder: 'Marque, magasin, cuisson…',
    noteA11y: 'Note sur cet aliment',
    carries: "Valeurs qu'il contient",
    carried: (name, on) => `${name}${on ? ', incluse' : ', non incluse'}`,
    addValue: 'Ajouter une valeur nutritionnelle',
    newValueTitle: 'NOUVELLE VALEUR',
    cancelNewValue: 'Annuler la nouvelle valeur',
    newValuePlaceholder: 'Sodium, fibres…',
    newValueA11y: 'Nom de la nouvelle valeur',
    measuredIn: (unit) => `Mesurée en ${unit}. Touchez pour changer.`,
    colourHint:
      "La couleur l'identifie sur Aujourd'hui et sur le graphique. Son objectif quotidien, s'il en a un, se règle dans Réglages.",
    createValue: 'Créer la valeur',
    perHundredCaption: "Comme sur l'étiquette. Chaque portion est calculée à partir de ces valeurs.",
    pickOne: "Choisissez au moins une valeur ci-dessus, sinon cet aliment n'ajoute rien à un repas.",
    perHundredGrams: (name) => `${name} pour 100 grammes`,
    pickReason: 'pour en ajouter une à un aliment',
  },

  picker: {
    chooseFoods: 'Choisir des aliments',
    chooseFood: 'Choisir un aliment',
    subtitle: (count, n) =>
      `${count} ${oneOrOther('fr', n, 'aliment', 'aliments')} · épinglés et récents d'abord`,
    search: (count) => `Rechercher un aliment (${count})`,
    noMatchAdd: 'Aucun aliment ne correspond. Ajoutez-le avec le + à côté de la recherche.',
    noMatch: 'Aucun aliment ne correspond.',
    newFood: 'Nouvel aliment',
    doneCount: (n) => `Terminé · ${n}`,
  },

  mealDetail: {
    title: 'Repas',
    subtitle: 'Repas enregistré',
    editMeal: 'Modifier le repas',
    ingredients: (n) => `${n} ${oneOrOther('fr', n, 'ingrédient', 'ingrédients')}`,
    addsUpTo: 'Au total',
    noValues: "Aucun de ces aliments n'a encore de valeur.",
    inIt: "Ce qu'il y a dedans",
    removed: (grams) => `Aliment supprimé · ${decimal(grams)} g`,
  },

  mealEntry: {
    defaultSavedName: 'Repas enregistré',
    defaultName: 'Repas',
    deleteTitle: 'Supprimer ce repas ?',
    deleteBody: 'Il est retiré de la journée. Ses aliments restent dans votre bibliothèque.',
    editTitle: 'Modifier le repas',
    newTitle: 'Nouveau repas',
    subtitle: "Ce que vous avez mangé, et ce qu'il y avait dedans",
    unsave: (name) => `Retirer « ${name} » de vos repas enregistrés`,
    save: 'Enregistrer comme repas réutilisable',
    deleteFromDay: 'Supprimer ce repas de la journée',
    saveChanges: 'Enregistrer',
    addMeal: 'Ajouter',
    nameLabel: 'Nom du repas',
    namePlaceholder: 'Petit-déjeuner habituel',
    noteLabel: 'Note',
    notePlaceholder: "D'où il venait, comment c'était…",
    comesTo: 'Ce que ça représente',
    fromRecipe: "Partir d'un repas enregistré",
    recipeChip: (name, on) => `${name}${on ? ', ajouté' : ''}`,
    inIt: "Ce qu'il y a dedans",
  },

  mealForm: {
    nameRequiredBody: "Donnez un nom au repas avant d'enregistrer.",
    emptyTitle: 'Repas vide',
    emptyBody: 'Ajoutez au moins un aliment et son poids.',
    subtitle: 'Aliments et poids',
    calledHeading: 'QUEL NOM ?',
    nameA11y: 'Nom du repas',
    addsUpHeading: 'AU TOTAL',
    inItHeading: "CE QU'IL Y A DEDANS",
  },

  meals: {
    titleToday: 'Repas et aliments du jour',
    title: 'Repas et aliments',
    subtitleToday: 'Mieux manger commence par savoir ce que vous avez vraiment mangé.',
    addMeal: 'Ajouter un repas',
    addFood: 'Ajouter un aliment',
    dayTotal: 'Total du jour',
    logged: 'Repas notés',
    emptyTitle: "Rien d'enregistré pour l'instant",
    emptyHint: 'Ajoutez ce que vous avez mangé et les totaux se calculent tout seuls.',
    defaultFoodName: 'Aliment',
    details: 'Détails',
    mealDetails: (name) => `${name}, détails`,
    more: (n) => `+${n} ${oneOrOther('fr', n, 'autre', 'autres')}`,
  },

  fields: {
    name: 'Nom',
    namePlaceholder: 'Fibres',
    nameA11y: 'Nom de la valeur',
    target: 'Objectif',
    targetFor: (name) => `Objectif quotidien pour ${name}`,
    hint:
      "Laissez l'objectif vide pour n'en fixer aucun. Un objectif s'applique à partir d'aujourd'hui ; les jours passés gardent le leur. Il s'affiche à côté de la valeur sur Aujourd'hui et en pointillés sur le graphique.",
    addField: 'Ajouter',
    tracked: 'Valeurs suivies',
    targetPerDay: (target, unit) => `Objectif ${target} ${unit} par jour`,
    noTarget: (unit) => `Pas d'objectif quotidien · ${unit}`,
    archiveName: (name) => `Archiver ${name}`,
    noValues: "Aucune valeur pour l'instant",
    noValuesSub: "Ajoutez-en une et elle apparaîtra sur Aujourd'hui",
    addValue: 'Ajouter une valeur',
    archive: 'Archives',
    nothingArchived: "Rien d'archivé",
    archiveHint:
      "Les valeurs archivées arrivent ici, avec tous les repas qui les contiennent. C'est votre filet de sécurité : rien de ce que vous archivez ne disparaît vraiment.",
    archivedSub: "Masquée d'Aujourd'hui et des aliments, toujours dans votre historique",
    restoreName: (name) => `Restaurer ${name}`,
    restoreAllA11y: (n) =>
      oneOrOther('fr', n, 'Restaurer la valeur archivée', `Restaurer les ${n} valeurs archivées`),
    restoreAll: (n) => `Tout restaurer (${n})`,
  },

  portions: {
    fromLibrary: 'DE VOTRE BIBLIOTHÈQUE',
    chooseFoods: 'Choisir des aliments',
    addOrRemove: 'Ajouter ou retirer des aliments',
  },

  values: {
    toggle: (name, hidden) => `${name}, ${hidden ? 'masquée' : 'affichée'}. Touchez pour changer.`,
    doneChoosing: 'Terminer le choix des valeurs',
    choose: 'Choisir les valeurs à afficher',
    hint: "Touchez une valeur pour l'afficher ou la masquer ici. Cela change l'affichage, pas ce qui a été mangé.",
  },

  photo: {
    notSaved: "La photo n'a pas pu être enregistrée",
    keptPrevious: "L'aliment garde sa photo précédente.",
    savedWithout: "L'aliment a été enregistré sans photo.",
    notMoved: "Certaines photos d'aliments n'ont pas pu être déplacées dans l'application",
  },

  clash: {
    nameTaken: (name) =>
      `Vous avez déjà un repas enregistré nommé « ${name} ». Donnez un autre nom à celui-ci.`,
    sameContents: (name) =>
      `Ce sont les mêmes aliments et les mêmes poids que « ${name} », déjà enregistré. Utilisez plutôt celui-là.`,
  },
};
