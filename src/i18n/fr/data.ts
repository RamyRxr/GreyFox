import type { Strings } from '../en';
import { oneOrOther } from '../languages';

/** See `en/data.ts`. */
export const data: Strings['data'] = {
  notSaved: "Échec de l'enregistrement",
  pastGoal:
    "Un jour passé garde l'objectif qu'il avait. Les objectifs se modifient à partir d'aujourd'hui.",
  csv: {
    date: 'Date',
    startTime: 'Début',
    activity: 'Activité',
    movingMinutes: 'Temps en mouvement (min)',
    distanceKm: 'Distance (km)',
    calories: 'Calories (kcal)',
    speedKmh: 'Vitesse (km/h)',
    template: 'Programme',
    exercise: 'Exercice',
    set: 'Série',
    part: 'Dégressive',
    reps: 'Répétitions',
    weightKg: 'Charge (kg)',
    note: 'Note',
    bodyKg: 'Poids (kg)',
  },
  backup: {
    shareTitle: 'Sauvegarde GreyFox',
    notGreyFox: (missing) =>
      `Ce n'est pas une sauvegarde GreyFox : il y manque ${missing} ${oneOrOther('fr', missing, 'table', 'tables')} dont l'application a besoin.`,
    nothingStaged: "Rien à restaurer : ouvrez d'abord une sauvegarde.",
    restoreFailed: (reason) =>
      `${reason} Rien n'a été remplacé. Fermez puis rouvrez GreyFox avant de réessayer.`,
    damagedMedia: 'Cette sauvegarde est endommagée : une de ses photos ou vidéos est incomplète.',
  },
  media: {
    permissionTitle: 'Autorisation requise',
    permissionBody: (reason) => `GreyFox a besoin d'accéder à vos photos ${reason}.`,
    libraryFailed: "Impossible d'ouvrir votre galerie",
  },
};
