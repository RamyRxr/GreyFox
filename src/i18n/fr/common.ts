import type { Strings } from '../en';

/** See `en/common.ts`. */
export const common: Strings['common'] = {
  back: 'Retour',
  close: 'Fermer',
  cancel: 'Annuler',
  save: 'Enregistrer',
  done: 'Terminé',
  delete: 'Supprimer',
  edit: 'Modifier',
  add: 'Ajouter',
  remove: 'Retirer',
  undo: 'Annuler',
  create: 'Créer',
  search: 'Rechercher',
  archive: 'Archiver',
  restore: 'Restaurer',
  pin: 'Épingler',
  unpin: 'Désépingler',
  ok: 'OK',
  today: "Aujourd'hui",
  yesterday: 'Hier',
  never: 'Jamais',
  none: 'Aucun',
  deleted: 'Supprimé',
  notNow: 'Plus tard',
  openSettings: 'Ouvrir les réglages',
  tryAgain: 'Réessayer',
  less: (what) => `Diminuer ${what}`,
  more: (what) => `Augmenter ${what}`,
  periods: { day: 'Jour', week: 'Semaine', month: 'Mois', year: 'Année' },
};

export const tabs: Strings['tabs'] = {
  today: "Aujourd'hui",
  gym: 'Muscu',
  graphs: 'Graphiques',
  cardio: 'Cardio',
  settings: 'Réglages',
};

export const app: Strings['app'] = {
  preparing: 'Préparation de vos données…',
  databaseFailed: "La base de données n'a pas pu être ouverte",
  seedFailed: "Vos données de départ n'ont pas pu être enregistrées",
  readFailed: 'Un problème est survenu en lisant vos données',
};
