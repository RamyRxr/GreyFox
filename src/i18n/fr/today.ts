import type { Strings } from '../en';
import { oneOrOther } from '../languages';

/** French plural: 0 and 1 are singular. */
const s = (n: number, one: string, other: string) => oneOrOther('fr', n, one, other);

/** A number with the French decimal comma: `82,4`. */
const decimal = (value: number) => String(value).replace('.', ',');

/** One decimal, with the French comma: `7,5`. */
const tenth = (value: number) => value.toFixed(1).replace('.', ',');

/** See `en/today.ts`. */
export const today: Strings['today'] = {
  kg: (kg) => `${decimal(kg)} kg`,
  figure: decimal,

  screen: {
    subtitleFuture: 'Anticipation',
    subtitlePast: 'Rattrapage',
    greeting: {
      morning: 'Bonjour',
      afternoon: 'Bon après-midi',
      evening: 'Bonsoir',
    },
    /* "mercredi 28 octobre" → "Mercredi". */
    dayTitle: (fullDate) => {
      const weekday = fullDate.split(' ')[0];
      return weekday.charAt(0).toUpperCase() + weekday.slice(1);
    },
    streakStart: "Notez quoi que ce soit aujourd'hui pour lancer une série",
    activeDays: (n) => `${n} ${s(n, 'jour actif', 'jours actifs')} sur 7 cette semaine`,
    futureNote:
      "Vous préparez un jour à venir. Ce que vous notez ici reste en place et comptera dans vos jours d'affilée une fois ce jour arrivé.",
    pastNote:
      "Vous complétez un jour passé. Vider un champ supprime la valeur au lieu d'enregistrer un zéro.",
    plan: 'Au programme',
    planMatrix: 'Triez la journée entre ce qui est urgent et ce qui compte vraiment.',
    planSimple: 'Donnez un cap à la journée en notant ce que vous comptez faire.',
    body: 'Corps',
    bodyDone: 'Terminer la modification',
    bodyEdit: 'Modifier le poids et la taille',
    training: 'Entraînement',
    workoutTitle: 'Séance du jour',
    inProgress: 'En cours',
    workoutProgress: (name, done, total) => `${name} · ${done}/${total} ${s(done, 'fait', 'faits')}`,
    sessionsLogged: (n) => `${n} ${s(n, 'séance notée', 'séances notées')}. On remet ça ?`,
    workoutNothing: "Rien pour l'instant. Choisissez une séance et passez sous la barre.",
    cardioTitle: 'Cardio',
    recordingState: (name, paused) => `${name} · ${paused ? 'en pause' : 'en cours'}`,
    cardioNothing: "Rien pour l'instant. Et si vous sortiez ?",
    cardioSessions: (n, distance) => `${n} ${s(n, 'séance', 'séances')} · ${distance}`,
  },

  strip: {
    previousDay: 'Jour précédent',
    nextDay: 'Jour suivant',
    jumpToday: "Revenir à aujourd'hui",
    logged: 'noté',
    completed: (isToday, lit) => `${isToday ? "aujourd'hui, " : ''}${lit}`,
    todayEmpty: "aujourd'hui, rien d'enregistré pour l'instant",
    pastEmpty: (isToday) => `${isToday ? "aujourd'hui, " : ''}rien d'enregistré`,
    future: 'à venir',
  },

  streak: {
    unit: (n) => s(n, 'jour', 'jours'),
  },

  body: {
    empty: 'Ajoutez votre poids et votre taille pour commencer à suivre vos progrès.',
    fresh: 'Bien joué ! Mettez votre poids à jour régulièrement pour mieux suivre vos progrès.',
    ageing: (days) =>
      `Votre dernière pesée remonte à ${days} ${s(days, 'jour', 'jours')} : notez la nouvelle pour voir vos progrès.`,
    weightA11y: 'Poids en kilogrammes',
    heightA11y: 'Taille en centimètres',
    history: 'Toutes les pesées',
    recorded: (n) => `${n} ${s(n, 'enregistrée', 'enregistrées')}`,
    older: (n) => `et ${n} ${s(n, 'plus ancienne', 'plus anciennes')}`,
  },

  categoryPicker: {
    title: 'Quelle catégorie ?',
    subtitle: 'Où ranger le nouvel exercice',
    exercises: (n) => `${n} ${s(n, 'exercice', 'exercices')}`,
    noExercises: "Aucun exercice pour l'instant",
    newCategory: 'Nouvelle catégorie',
    name: 'Nom',
    placeholder: 'Mollets',
  },

  celebration: {
    badge: 'RECORD PERSONNEL',
  },

  grid: {
    name: 'Nom',
    cellA11y: (label, value) => `${label}, ${value || "rien d'enregistré"}`,
    remove: (label) => `Retirer ${label}`,
    show: (label) => `Afficher ${label} dans Aujourd'hui`,
    hide: (label) => `Masquer ${label} dans Aujourd'hui`,
    lockedHint:
      "Les jours passés gardent leur objectif. Les objectifs se modifient à partir d'aujourd'hui.",
    targetA11y: (label, unit) => `${label}, objectif quotidien${unit ? ` en ${unit}` : ''}`,
    unitA11y: (label, unit) =>
      `${label}, unité actuelle : ${unit}. Touchez pour en choisir une autre.`,
    hoursTargetA11y: (label) => `${label}, objectif quotidien en heures`,
  },

  lockedGoals:
    "Un jour passé garde ses objectifs. Ce que vous avez noté reste modifiable ; pour changer un objectif, ouvrez aujourd'hui ou un jour suivant.",

  hours: {
    title: 'Heures',
    total: (hours) => `${tenth(hours)} h`,
    caption: 'Structurez la journée en fixant un objectif pour ce qui compte.',
    progressTitle: 'Vos progrès par catégorie',
    progressEmpty: "Ajoutez une catégorie avec un objectif quotidien et sa progression s'affichera ici.",
    unaccounted: (hours) => `${tenth(hours)} h non attribuées`,
    timer: {
      title: 'Chronomètre',
      hint: "Lancez-le en commençant. L'arrêter note le temps sur les jours où il a tourné.",
      start: (name) => `Lancer le chronomètre pour ${name}`,
      running: (name) => `${name} en cours`,
      stop: 'Arrêter',
      stopLabel: (name) => `Arrêter ${name} et noter le temps`,
      lostTitle: "Tout n'a pas pu être noté",
      lostBody: (hours) =>
        `${hours.toFixed(2).replace('.', ',')} h ne tenaient pas dans les 24 heures de la journée et n'ont pas été notées.`,
    },
    freeToAim: (free, day) => `${tenth(free)} h sur ${day} encore libres pour vos objectifs`,
    addCategory: 'Nouvelle catégorie',
    refused: (name, hours, total, day) =>
      `${name ? `${name} : valeur` : 'Valeur'} non enregistrée. ${decimal(hours)} h porteraient cette journée à ${decimal(total)} h, et une journée n'en compte que ${day}. Baissez-la ou libérez du temps dans une autre catégorie.`,
  },

  nutrition: {
    title: 'Nutrition',
    caption: 'Fixez un objectif pour chaque valeur et la journée vous dit où vous en êtes.',
    meals: (n) => `${n} repas`,
    progressTitle: 'Vos progrès par valeur',
    progressEmpty: "Ajoutez une valeur avec un objectif quotidien et sa progression s'affichera ici.",
    tracked: (total, unit) => `${total} ${unit} suivis`,
    addField: 'Nouvelle valeur',
    allHidden: 'Toutes les valeurs sont masquées. Passez en mode modification pour en réafficher une.',
    addMeal: 'Ajouter un repas',
  },

  todo: {
    heading: 'À FAIRE',
    headingCount: (done, total) => `${done}/${total} ${s(done, 'faite', 'faites')}`,
    nothingYet: "Rien de prévu pour l'instant. Notez la première chose à faire.",
    quadrants: {
      'urgent-important': { title: 'Urgent · Important', hint: 'À faire en premier' },
      'urgent-only': { title: 'Urgent · Pas important', hint: 'À expédier rapidement' },
      'important-only': { title: 'Pas urgent · Important', hint: 'Accordez-leur du vrai temps' },
      neither: { title: 'Pas urgent · Pas important', hint: 'Seulement si la journée le permet' },
    },
    simple: 'Simple',
    matrix: 'Priorités',
    tabA11y: (label) => `Liste de tâches : ${label}`,
    firstPlaceholder: "Qu'y a-t-il à faire aujourd'hui ?",
    addPlaceholder: 'Ajouter une tâche',
    read: (text) => `Lire ${text}`,
    up: (text) => `Monter ${text}`,
    down: (text) => `Descendre ${text}`,
    remove: (text) => `Supprimer ${text}`,
  },

  task: {
    title: 'Tâche',
    fromList: 'De votre liste',
    done: 'Terminée',
    stillToDo: 'À faire',
    quadrants: {
      'urgent-important': 'Urgent et important',
      'urgent-only': 'Urgent, pas important',
      'important-only': 'Important, pas urgent',
      neither: 'Ni urgent ni important',
    },
  },
};
