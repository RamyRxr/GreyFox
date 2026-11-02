import { FRENCH_NUMBERS, formatCount } from '@/lib';
import type { Strings } from '../en';
import { oneOrOther } from '../languages';

const word = (count: number, one: string, other: string) => oneOrOther('fr', count, one, other);

/** "7,5" — the same fixed decimals as English, with a decimal comma. */
const fixed = (value: number, decimals: number) => value.toFixed(decimals).replace('.', ',');

/** The span a chart covers, as "this …" — French agrees it with the noun. */
const THIS = { day: 'ce jour', week: 'cette semaine', month: 'ce mois', year: 'cette année' };

/** See `en/graphs.ts`. */
export const graphs: Strings['graphs'] = {
  title: 'Graphiques',
  subtitle: "Un regard plus précis sur vos progrès, au jour, à la semaine, au mois et à l'année",
  browse: 'Parcourir',
  dayDetails: 'Détails du jour',
  dayDetailsSub: 'Tout ce qui a été noté sur une journée',

  totals: (days) => (days > 1 ? `Totaux · ${days} jours` : 'Totaux'),
  nothingToChart: "Rien à afficher pour l'instant",
  switchToWeek: 'Passez en Semaine pour le voir en graphique.',
  logWorkout: "Notez une séance depuis Aujourd'hui.",
  fixed,

  hours: {
    title: 'Heures',
    // Thousands apart, as French writes them: "2 920 h".
    total: (hours) => `${formatCount(hours, 0, FRENCH_NUMBERS)} h`,
    chartTitle: {
      day: 'Heures par catégorie', week: 'Heures par jour', month: 'Heures par jour', year: 'Heures par mois',
    },
    caption: (view) => {
      const where = {
        day: 'Où est passée votre journée',
        week: 'Où est passée votre semaine',
        month: 'Où est passé votre mois',
        year: 'Où est passée votre année',
      }[view];
      return `${where}, catégorie par catégorie. Les pointillés sont vos objectifs quotidiens.`;
    },
    settings: 'Réglages du graphique des heures',
    empty: "Notez d'abord quelques jours.",
  },

  nutrition: {
    title: 'Nutrition',
    byBucket: { day: 'Par jour', week: 'Par jour', month: 'Par jour', year: 'Par mois' },
    empty: 'Activez une valeur dans Réglages → Graphiques.',
    chartTitle: (unit, view) => {
      const name = unit === 'kcal' ? 'Énergie'
        : unit === 'g' ? 'Grammes'
          : unit === 'mg' ? 'Milligrammes'
            : unit === 'L' ? 'Litres'
              : unit;
      return `${name} par ${view === 'year' ? 'mois' : 'jour'}`;
    },
    caption: (names, unit, view) => `${names.join(', ')} — en ${unit}, sur ${THIS[view]}.`,
    settings: 'Réglages des graphiques de nutrition',
  },

  gym: {
    title: 'Muscu',
    timeAtGym: 'Temps à la salle',
    trained: (time) => `${time} d'entraînement`,
    noSessions: 'Aucune séance ici',
    planned: 'Séance prévue',
    extra: 'Libre',
    tapBar: 'touchez une barre pour voir ce jour',
    exercisesDone: 'Exercices faits',
    exercises: (count) => `${count} ${word(count, 'exercice', 'exercices')}`,
    nothingLogged: 'Rien de noté ici',
    done: (count) => `${count} ${word(count, 'fait', 'faits')}`,
    timeTrained: "temps d'entraînement",
    sessions: (count) => word(count, 'séance', 'séances'),
    volume: 'volume',
  },

  cardio: {
    title: 'Cardio',
    km: (km) => `${fixed(km, 1)} km`,
    distance: 'Distance',
    nothingHere: 'Rien ici',
    record: "Enregistrez une séance depuis l'onglet Aujourd'hui.",
    kmTotal: 'km au total',
    activeDays: (count) => word(count, 'jour actif', 'jours actifs'),
    avgPace: 'min/km moy.',
  },

  body: {
    title: 'Corps',
    weight: 'Poids',
    kg: (kg) => `${fixed(kg, 1)} kg`,
    change: (kg) => `${kg > 0 ? '+' : kg < 0 ? '−' : '±'}${fixed(Math.abs(kg), 1)} kg`,
    nothingHere: 'Aucun poids sur cette période',
    logHint: "Ajoutez votre poids sur Aujourd'hui, dans la carte Corps. Il compte jusqu'au suivant.",
    latest: 'dernier',
    overPeriod: 'évolution',
    weighIns: (count) => word(count, 'pesée', 'pesées'),
  },

  day: {
    subtitle: 'Graphiques · jour',
    title: 'Détails du jour',
    body: 'Corps',
    weighedToday: 'pesée de ce jour',
    stillInForce: (day) => `pesée du ${day}, toujours valable`,
    empty: 'Rien de noté ce jour-là',
    emptyToday: "Notez quelque chose depuis Aujourd'hui.",
    emptyPast: "Ouvrez-le dans Aujourd'hui pour le compléter.",
    hours: 'Heures',
    hoursLogged: (hours) => `${fixed(hours, 1)} h ${word(hours, 'notée', 'notées')}`,
    hoursValue: (hours) => `${fixed(hours, 1)} h`,
    nutrition: 'Nutrition',
    meal: 'repas',
    gym: 'Muscu',
    workout: 'Séance',
    exercise: 'Exercice',
    cardio: 'Cardio',
    session: 'Séance',
    corrections: 'Corrections',
    edit: 'Modifier ce jour',
    editSub: 'Ajouter ou corriger les heures et la nutrition',
    hint: "Touchez un cercle ci-dessus pour passer à un autre jour, ou les flèches pour avancer d'un jour à la fois.",
  },

  chart: {
    of: (names) => `Graphique de ${names.join(', ')}`,
    average: 'moy. ',
  },

  progress: {
    empty: "Fixez un objectif quotidien et votre progression s'affichera ici.",
    of: (label, current, target, unit) => `${label}, ${current} sur ${target} ${unit}`,
  },

  goal: {
    none: "Pas d'objectif",
    reached: (goal, days, over) =>
      `Objectif ${goal}${daysNote(days)} · atteint${over ? ` · ${over} de plus` : ''}`,
    toGo: (goal, days, left) => `Objectif ${goal}${daysNote(days)} · encore ${left}`,
  },

  sets: {
    openDay: (day) => `Ouvrir le ${day}`,
    hintDrop: 'Touchez une bande pour sa charge · une barre divisée est une série dégressive',
    hintOpen: 'Touchez une barre pour sa charge · une date ouvre ce jour',
    hintReps: 'Touchez une barre pour sa charge · les répétitions sont au-dessus',
    best: 'record',
    part: (reps, weight) => `${reps} ${word(reps, 'répétition', 'répétitions')} à ${weight}`,
  },
};

function daysNote(days: number | undefined): string {
  return days && days > 1 ? ` (${days} jours)` : '';
}
