import type { Strings } from '../en';
import { FRENCH_FORMATS } from '../format';

/** "7,5" — a figure the way French writes it. */
const number = FRENCH_FORMATS.number;

/** See `en/ui.ts`. */
export const ui: Strings['ui'] = {
  back: 'Retour',

  periodNav: {
    previous: {
      day: 'Jour précédent', week: 'Semaine précédente', month: 'Mois précédent', year: 'Année précédente',
    },
    next: {
      day: 'Jour suivant', week: 'Semaine suivante', month: 'Mois suivant', year: 'Année suivante',
    },
    backToThis: {
      day: 'Revenir à ce jour', week: 'Revenir à cette semaine', month: 'Revenir à ce mois', year: 'Revenir à cette année',
    },
    backTo: {
      day: "Revenir à aujourd'hui", week: 'Revenir à cette semaine', month: 'Revenir à ce mois', year: 'Revenir à cette année',
    },
  },

  panel: {
    thisPanel: 'ce panneau',
    discard: 'Annuler',
    discardChanges: (name) => `Annuler les modifications de ${name}`,
    settingsFor: (name) => `Réglages de ${name}`,
    edit: (edit, name) => `${edit} ${name}`,
    doneEditing: (done, name) => `${done} : modification de ${name}`,
  },

  browse: {
    nothingMatches: 'Aucun résultat.',
    createNew: 'En créer un nouveau',
    widened: (query) =>
      `Aucun nom ne correspond à « ${query} ». Voici ce qui le contient.`,
  },

  search: {
    clear: 'Effacer la recherche',
  },

  cardActions: {
    pin: (name) => `Épingler ${name}`,
    unpin: (name) => `Désépingler ${name}`,
    inspect: (name) => `Voir le contenu de ${name}`,
    edit: (name) => `Modifier ${name}`,
    act: (verb, name) => `${verb} ${name}`,
  },

  undo: {
    label: (message) => `Annuler. ${message}`,
  },

  delta: {
    noChange: 'stable',
    // French puts a no-break space before the sign: "12 %".
    percent: (value) => `${value.toFixed(0)} %`,
  },

  notice: {
    dismiss: 'Fermer',
    gotIt: "J'ai compris",
    alreadySaved: 'Déjà enregistré',
  },

  color: {
    title: 'Couleur',
    hexCode: 'Code couleur hexadécimal',
    hint: 'Touchez une couleur, ou saisissez un code hexadécimal pour reprendre une couleur que vous utilisez déjà.',
  },

  unit: {
    title: 'Mesuré en',
    unit: 'Unité',
    measureIn: (unit) => `Mesurer en ${unit}`,
  },

  newCategory: {
    title: "Nouvelle catégorie d'heures",
    subtitle: 'Donnez-lui un nom et choisissez sa couleur',
    name: 'Nom de la catégorie',
    placeholder: 'Lecture, Sommeil, Travail…',
    target: 'Objectif quotidien',
    optional: '(facultatif)',
    targetHours: 'Objectif quotidien en heures',
    overBudget: (day, limit) =>
      `Trop élevé : les objectifs de toutes les catégories peuvent totaliser ${day} h, celui-ci peut donc aller jusqu'à ${number(limit)} h.`,
    full: (day) =>
      `Vos autres objectifs occupent déjà les ${day} h. Laissez ce champ vide, ou baissez d'abord un autre objectif.`,
    free: (limit) =>
      `S'applique à partir d'aujourd'hui. Il reste jusqu'à ${number(limit)} h de la journée à viser.`,
  },

  newField: {
    title: 'Nouvelle valeur nutritionnelle',
    subtitle: 'Donnez-lui un nom, une unité et une couleur',
    name: 'Nom de la valeur',
    placeholder: 'Fibres, Sucres…',
    target: 'Objectif',
    dailyTarget: 'Objectif quotidien',
    optional: "L'objectif est facultatif",
  },

  editSeries: {
    title: { Category: 'Modifier la catégorie', Value: 'Modifier la valeur' },
    subtitle: "La couleur marque à la fois sa courbe et sa ligne d'objectif",
    name: 'Nom',
    nameOf: { Category: 'Nom de la catégorie', Value: 'Nom de la valeur' },
    colour: 'Couleur',
  },
};
