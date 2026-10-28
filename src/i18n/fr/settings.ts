import type { Strings } from '../en';

/** See `en/settings.ts`. */
export const settings: Strings['settings'] = {
  general: {
    title: 'Général',
    appearance: 'Apparence',
    language: 'Langue',
    languages: { en: 'English', fr: 'Français', system: 'Système' },
    theme: 'Thème',
    themes: { dark: 'Sombre', light: 'Clair', system: 'Système' },
    weeksAndGraphs: 'Semaines et graphiques',
    weekStartsOn: 'Début de semaine',
    weekdays: { sunday: 'Dimanche', monday: 'Lundi' },
    defaultGraphView: 'Vue des graphiques',
    reminders: 'Rappels',
    dailyReminder: 'Rappel quotidien',
    reminderOn: (time) => `Chaque jour vers ${time}`,
    reminderOff: "Un rappel pour noter votre journée, à l'heure de votre choix.",
    time: 'Heure',
    reminderTime: "l'heure du rappel",
    note:
      'Le début de semaine compte dans tous les totaux des graphiques : le changer regroupe votre historique autrement, sans le modifier. '
      + "La vue des graphiques est la période sur laquelle s'ouvre chaque section. "
      + "Le rappel vient du téléphone lui-même : rien n'est envoyé nulle part pour le délivrer.",
    reminderFailed: "Le rappel n'a pas pu être programmé",
    expoGoTitle: 'Indisponible dans Expo Go',
    expoGoBody:
      "Expo Go ne peut pas programmer de notifications. Le rappel fonctionne dans l'application installée.",
    blockedTitle: 'Les notifications sont désactivées pour GreyFox',
    blockedBody:
      'Le téléphone ne demandera plus. Autorisez les notifications de GreyFox dans ses réglages, puis réactivez ce rappel.',
  },
};

export const reminder: Strings['reminder'] = {
  channelName: 'Rappel quotidien',
  channelDescription: "Un rappel pour noter la journée, une fois par jour à l'heure choisie.",
  title: "C'est l'heure de noter votre journée",
  body: "Heures, repas, entraînement : tout ce qu'a contenu votre journée.",
};
