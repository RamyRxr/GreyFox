import { dayOfWeek } from '@/lib';
import type { Strings } from '../en';
import { FRENCH_FORMATS } from '../format';
import { oneOrOther } from '../languages';

const sessions = (count: number) => `${count} ${oneOrOther('fr', count, 'séance', 'séances')}`;

/** "5,5", as a French voice reads it — "cinq virgule cinq", not "cinq point cinq". */
const spokenNumber = (value: number) => String(value).replace('.', ',');

/** Sunday first, as `dayOfWeek` counts — a week chart's bar labels. */
const WEEKDAY_SHORT = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

/** See `en/cardio.ts`. */
export const cardio: Strings['cardio'] = {
  figures: {
    distance: 'Distance',
    duration: 'Durée',
    speed: 'Vitesse',
    calories: 'Calories',
    caloriesBurned: 'Calories brûlées',
    target: 'Objectif',
    sessions: 'Séances',
    averageSpeed: 'Vitesse moyenne',
    avgSpeed: 'Vit. moy.',
    longest: 'Plus longue',
  },
  sessionCount: sessions,
  noSessionsYet: "Aucune séance pour l'instant",
  noTarget: 'Sans objectif',
  details: 'Détails',
  seeMore: 'Voir plus',
  noRouteRecorded: 'Aucun parcours enregistré',

  kinds: {
    labels: { walking: 'Marche', running: 'Course', trail: 'Terrain accidenté', cycling: 'Vélo' },
    hints: {
      walking: 'À pied, au pas',
      running: 'Course sur route ou sur piste',
      trail: 'À pied en forêt, sur rochers, sable ou collines',
      cycling: 'À vélo',
    },
  },

  presets: {
    rideBike: 'Vélo',
    sandBeachRunning: 'Course sur sable',
    walking: 'Marche',
    hiking: 'Randonnée',
    swimming: 'Natation',
    jumpRope: 'Corde à sauter',
  },

  tab: {
    nothingThisWeek: 'Rien de noté cette semaine',
    thisWeek: (count) => `${sessions(count)} cette semaine`,
    all: 'Toutes',
    allActivities: 'Toutes les activités',
    averagePerDay: 'Moyenne par jour de cardio',
    activities: 'Activités',
    recent: 'Récentes',
    empty: "Aucune séance pour l'instant. Lancez-en une depuis Aujourd'hui, elle apparaîtra ici.",
    seeAll: 'Voir toutes les séances de cardio',
  },

  today: {
    title: 'Séance du jour',
    inProgress: 'Séance en cours',
    anotherOne: 'Une autre ?',
    nothingStarted: "Rien de lancé pour l'instant",
    introActive:
      "Votre séance est toujours en cours d'enregistrement. Ouvrez-la pour faire une pause, voir votre parcours ou terminer.",
    introDone:
      "Aujourd'hui est déjà noté ci-dessous. Lancez-en une autre de la même façon, elle se rangera à côté de la première.",
    introEmpty:
      "C'est parti pour le cardio du jour. Choisissez comment vous bougez (marche, course, trail ou vélo), fixez un objectif si vous le souhaitez, puis appuyez sur Démarrer.",
    backToSession: 'Revenir à votre séance',
    pick: "Choisir le type d'activité",
    stillRecording: (activity) => `${activity} : enregistrement en cours`,
    pickHint: 'Marche, course, trail ou vélo',
    history: 'Historique',
    historyEmpty: 'Les séances précédentes apparaîtront ici.',
    seeAll: 'Tout voir',
    seeAllLabel: "Voir toutes les séances dans l'onglet Cardio",
    addByHand: 'Ajouter une séance à la main',
    addByHandHint: "Tapis, vélo d'appartement ou sortie oubliée",
  },

  settings: {
    activities: 'Activités',
    addActivity: 'Ajouter une activité',
    recording: 'Enregistrement',
    accuracyFilter: 'Filtre de précision GPS',
    accuracyHint: (metres) =>
      `Ignore les positions moins précises que ${metres} m, pour ne pas gonfler la distance`,
    keepRoutes: 'Conserver les parcours',
    keepRoutesHint: 'Chaque séance garde son tracé complet pour la carte',
    on: 'Activé',
    note:
      "Les distances sont en kilomètres et l'allure en min/km partout : l'application est uniquement métrique.",
    distanceGoal: (distance) => `${distance}/semaine`,
    sessionGoal: (count) => `${sessions(count)}/semaine`,
    noGoal: 'Aucun objectif hebdomadaire',
  },

  typeForm: {
    details: 'Détails',
    name: 'Nom',
    namePlaceholder: 'Course',
    description: 'Description',
    descriptionPlaceholder: 'Allure tranquille, plutôt le soir.',
    kindOfMovement: 'Type de mouvement',
    kindNote: 'Détermine le calcul des calories',
    weeklyGoals: 'Objectifs hebdomadaires',
    optional: 'Facultatif',
    distance: 'Distance',
    sessions: 'Séances',
    perWeek: 'par semaine',
    nameRequired: 'Nom obligatoire',
  },
  newType: {
    title: 'Ajouter une activité',
    presets: 'Suggestions',
    presetsNote: "Partir de l'une d'elles",
    nameMissing: "Donnez un nom à l'activité avant d'enregistrer.",
    save: "Enregistrer l'activité",
  },
  editType: {
    subtitle: 'Activité',
    nameMissing: 'Une activité doit avoir un nom.',
    save: 'Enregistrer',
    notFound: 'Introuvable',
    gone: "Cette activité n'existe plus.",
  },

  weekStrip: {
    previous: 'Semaine précédente',
    next: 'Semaine suivante',
    backToThisWeek: 'Revenir à cette semaine',
    lit: (count) => (count === 1 ? 'une séance de cardio' : `${count} séances de cardio`),
  },
  activityCard: {
    average: (distance) => `moy. ${distance}`,
    lastSession: 'Dernière séance',
    bestDuration: 'Meilleure durée',
    bestDistance: 'Meilleure distance',
    open: (activity, summary) => `${activity}. ${summary}. Ouvrir l'activité.`,
  },
  inProgress: {
    inProgress: 'En cours',
    paused: 'En pause',
    open: (activity, running) => `${activity}, ${running ? 'en cours' : 'en pause'}. Ouvrir la séance.`,
  },
  sessionCard: {
    open: (activity, when) => `${activity}, ${when} : voir les détails`,
  },
  records: {
    longestDistance: 'Plus longue distance',
    longestDuration: 'Plus longue durée',
    highestSpeed: 'Vitesse maximale',
    over: (count) => `sur ${sessions(count)}`,
    describe: (label, value, note) => `${label}, ${value}, ${note}`,
    describeOpen: (label, value, note) => `${label}, ${value}, ${note}. Ouvrir cette séance.`,
  },
  carousel: {
    position: (page, total) => `${page} sur ${total}`,
  },
  mapInExpoGo: "La carte s'affiche dans l'application installée. Expo Go ne peut pas la dessiner.",

  windows: {
    startFailed: "La séance n'a pas pu démarrer",
    allOf: (activity) => `${activity} : toutes les séances`,
    all: 'Toutes les séances de cardio',
  },
  start: {
    title: 'Choisir une activité',
    count: (count) => `${count} au total`,
    empty: "Aucune activité pour l'instant. Ajoutez-en une dans Réglages → Cardio, puis revenez ici.",
    chooseTarget: 'Choisir un objectif',
    back: 'Retour aux activités',
    start: 'Démarrer',
  },
  target: {
    options: {
      calories: { name: 'Calories brûlées', hint: 'Arrêter une fois cette quantité brûlée' },
      distance: { name: 'Distance', hint: 'Aller aussi loin' },
      duration: { name: 'Durée', hint: 'Bouger aussi longtemps' },
      none: { name: 'Sans objectif', hint: 'Simplement enregistrer' },
    },
    caloriesLabel: 'Calories à brûler',
    distanceLabel: 'Distance en kilomètres',
    hoursLabel: 'Heures',
    minutesLabel: 'Minutes, de 0 à 59',
    line: (amount) => `Objectif · ${amount}`,
    reached: (amount) => `Objectif atteint · +${amount}`,
    left: (amount) => `Encore ${amount}`,
  },
  live: {
    saveFailed: "La séance n'a pas pu être enregistrée",
    saveFailedBody: (message) => `${message}\n\nElle est toujours ouverte. Appuyez de nouveau sur Terminer.`,
    discardFailed: "La séance n'a pas pu être supprimée",
    pause: 'Pause',
    resume: 'Reprendre',
    finish: 'Terminer',
    saveFailing:
      "Votre parcours n'est pas enregistré : le téléphone a refusé la dernière écriture. Il est gardé en mémoire et sera enregistré à la fin — terminez bientôt si cela continue.",
    alertsExpoGo:
      "Les alertes s'affichent et se lisent dans l'application uniquement : Expo Go ne peut pas envoyer de notifications. L'application installée le peut.",
    alertsBlocked:
      "Les alertes s'affichent et se lisent dans l'application uniquement : GreyFox ne peut pas envoyer de notifications sur ce téléphone. Autorisez-les dans les réglages du téléphone pour les entendre écran éteint.",
    foregroundExpoGo:
      "Gardez l'écran allumé : Expo Go ne peut pas enregistrer en arrière-plan. L'application installée le peut.",
    foregroundOnly:
      "Gardez l'écran allumé : ce téléphone n'autorise pas GreyFox à enregistrer en arrière-plan.",
    defaultWeight:
      "Les calories supposent un poids de 70 kg. Notez votre poids dans Aujourd'hui pour une estimation qui vous correspond.",
    confirmDiscard: 'Supprimer cette séance ? Sa durée et son parcours seront effacés.',
    keep: 'La garder',
    discard: 'Supprimer',
    discardLabel: 'Supprimer cette séance',
    discardSession: 'Supprimer la séance',
    waiting: {
      requesting: {
        title: 'Demande de localisation',
        hint: 'Répondez à la demande pour enregistrer un parcours',
      },
      denied: {
        title: "Pas d'accès à la localisation",
        hint: 'La durée est toujours enregistrée. La distance et le parcours nécessitent la localisation.',
      },
      unavailable: {
        title: 'Localisation indisponible',
        hint: 'La durée est toujours enregistrée. Vérifiez que la localisation est activée.',
      },
      paused: { title: 'En pause', hint: "Reprenez pour continuer l'enregistrement" },
      finding: 'Recherche de votre position',
      firstFix: 'En attente de la première position',
      accuracy: (now, needed) => `Précision ${now} m — ${needed} m ou mieux requis`,
    },
  },
  summary: {
    saving: 'Enregistrement…',
    finished: (activity) => `${activity} · terminée`,
    openDetails: 'Ouvrir les détails de cette séance',
  },
  detailsWindow: {
    splits: 'Temps au km',
    tooShort: 'Trop court pour un temps au km : moins de 10 m de parcours.',
    speedAndSplits: 'Vitesse et temps au km',
    noRouteCharts:
      "Aucun pour cette séance. La vitesse par minute et le temps au km se mesurent sur le parcours, et cette séance n'en a pas.",
    noRouteHint: "Ajoutée à la main, ou la localisation n'était pas disponible pendant la séance.",
    edit: 'Modifier',
    editLabel: 'Modifier cette séance',
    delete: 'Supprimer',
    deleteLabel: 'Supprimer cette séance',
    deleteTitle: 'Supprimer cette séance ?',
    deleteBody: 'Elle est retirée de vos totaux, records et graphiques, avec son parcours.',
  },
  sessionForm: {
    newTitle: 'Ajouter une séance',
    newSubtitle: "Pour un tapis, un vélo d'appartement ou une sortie non enregistrée",
    editTitle: 'Modifier la séance',
    activity: 'Activité',
    day: 'Jour',
    previousDay: 'Jour précédent',
    nextDay: 'Jour suivant',
    startTime: 'Début',
    duration: 'Temps en mouvement',
    hours: 'h',
    minutes: 'min',
    seconds: 's',
    distance: 'Distance',
    calories: 'Calories',
    caloriesHint: "Calculées à partir de l'activité, du temps, de la distance et de votre poids ce jour-là.",
    recordedNote:
      "Un parcours enregistré reste tel quel. Les totaux, records et graphiques utilisent les valeurs saisies ici.",
    problems: {
      duration: "Indiquez la durée. Les minutes et les secondes vont jusqu'à 59.",
      distance: 'Indiquez la distance, au-dessus de 0 km.',
      speed: 'Personne ne va aussi vite. Vérifiez la distance et le temps.',
      time: "Indiquez l'heure de début, par exemple 07:30.",
    },
  },
  activityWindow: {
    since: (count, month) => `${sessions(count)} depuis ${month}`,
    records: 'Records',
    routes: 'Parcours',
    // The window's title already names the activity: no "de course" to agree or elide.
    noRoutes: () => "Aucune séance pour l'instant. Ses parcours apparaîtront ici.",
    seeAll: (count, activity) => `Voir les ${count} séances · ${activity}`,
  },
  sessionsWindow: {
    empty: "Aucune séance pour l'instant.",
  },

  chart: {
    weekday: (date) => WEEKDAY_SHORT[dayOfWeek(date)],
    summary: (distance, period) => `${distance} sur ${period}`,
    perDay: 'km par jour · touchez une barre pour le détail',
    perMonth: 'km par mois · touchez une barre pour le détail',
    empty: "Rien d'enregistré sur cette période.",
  },
  charts: {
    speedSummary: (fastest, minute) =>
      `Vitesse par minute de mouvement. Maximum ${fastest}, à la minute ${minute}.`,
    speedTooltip: (minute, speed) => `min ${minute} · ${speed}`,
    speedCaption: 'km/h · minutes en mouvement',
    calorieSummary: (kcal) => `Calories brûlées pendant la séance : ${FRENCH_FORMATS.kcal(kcal)} au total.`,
    calorieCaption: 'kcal cumulées · minutes en mouvement',
    splitKm: (km) => `km ${km}`,
    splitPartial: (distance) => `les ${distance} derniers km`,
    splitTook: (split, time) => `${split} en ${time}`,
    splitsCaption: 'minutes par km',
    splitsPartialNote: ' · la barre claire est le dernier km, incomplet',
  },

  alerts: {
    km: (metres) => FRENCH_FORMATS.km(metres),
    kcal: FRENCH_FORMATS.kcal,
    duration: FRENCH_FORMATS.duration,
    kmLine: (km, total, split) => `${km} km · ${total} · dernier km ${split}`,
    targetLine: (amount) => (amount ? `Objectif atteint · ${amount}` : 'Objectif atteint'),
    kilometres: (count) => `${spokenNumber(count)} ${oneOrOther('fr', count, 'kilomètre', 'kilomètres')}`,
    calories: (count) => `${count} ${oneOrOther('fr', count, 'calorie', 'calories')}`,
    hours: (count) => `${count} ${oneOrOther('fr', count, 'heure', 'heures')}`,
    minutes: (count) => `${count} ${oneOrOther('fr', count, 'minute', 'minutes')}`,
    seconds: (count) => `${count} ${oneOrOther('fr', count, 'seconde', 'secondes')}`,
    kmSpeech: (distance, total, split) => `${distance}. ${total}. Dernier kilomètre, ${split}.`,
    targetSpeech: (amount) => (amount === null ? 'Objectif atteint.' : `Objectif atteint. ${amount}.`),
  },
  speechLanguage: 'fr-FR',
  alertChannel: {
    name: 'Alertes cardio',
    description: "Chaque kilomètre, et l'objectif atteint, pendant l'enregistrement d'une séance de cardio.",
  },
  recorder: {
    serviceTitle: (activity) => `${activity} en cours`,
    serviceBody: 'GreyFox enregistre votre parcours.',
    sessionTitle: (activity) => `Séance : ${activity}`,
    recoveryFailed: "Une séance de cardio inachevée n'a pas pu être restaurée",
  },
};
