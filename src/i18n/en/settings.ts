/** Settings, page by page. */
export const settings = {
  general: {
    title: 'General',
    appearance: 'Appearance',
    language: 'Language',
    /**
     * Each language in its own words, the way every phone lists them: someone
     * who reads only French looks for "Français", not for "French".
     */
    languages: { en: 'English', fr: 'Français', system: 'System' },
    theme: 'Theme',
    themes: { dark: 'Dark', light: 'Light', system: 'System' },
    weeksAndGraphs: 'Weeks & graphs',
    weekStartsOn: 'Week starts on',
    weekdays: { sunday: 'Sunday', monday: 'Monday' },
    defaultGraphView: 'Default graph view',
    reminders: 'Reminders',
    dailyReminder: 'Daily log reminder',
    reminderOn: (time: string) => `Every day around ${time}`,
    reminderOff: 'A nudge to log the day, at a time you choose.',
    time: 'Time',
    /** What the time stepper changes, for its "Less"/"More" buttons. */
    reminderTime: 'reminder time',
    note:
      'Week start affects every total on Graphs: changing it regroups your history rather than altering it. '
      + 'Default graph view is the period each section of Graphs opens on. '
      + 'The reminder comes from the phone itself: nothing is sent anywhere to deliver it.',
    reminderFailed: 'The reminder could not be set',
    expoGoTitle: 'Not available in Expo Go',
    expoGoBody: 'Expo Go cannot schedule notifications. The reminder works in the installed app.',
    blockedTitle: 'Notifications are off for GreyFox',
    blockedBody:
      'The phone will not ask again. Allow notifications for GreyFox in its settings, then switch this on.',
  },
};

/** The daily reminder as the phone shows it, and its channel in the phone's settings. */
export const reminder = {
  channelName: 'Daily reminder',
  channelDescription: 'A nudge to log the day, once a day at the time you set.',
  title: 'Time to log today',
  body: 'Hours, meals, training — whatever today held.',
};
