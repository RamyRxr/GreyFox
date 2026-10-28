import { getLocales } from 'expo-localization';

import { readSettings } from '@/db/repositories/settings';
import type { LanguageSetting } from '@/types';
import type { Strings } from './en';
import { resolveLanguage } from './languages';
import { stringsFor } from './provider';

/**
 * The app's words for code that runs outside a screen — saving, a backup,
 * the run recorder, a notification — where `useStrings` cannot be called.
 *
 * Read fresh on every call, from the settings row and the phone, so it is
 * never a language the app has since left. Before the database is readable
 * it follows the phone.
 *
 * Not exported from `@/i18n`: it reads the database, and the dictionaries
 * must stay importable without one.
 */
export function currentStrings(): Strings {
  let setting: LanguageSetting = 'system';
  try {
    setting = readSettings().language;
  } catch {
    // No database yet: the phone's language, as the gate screen speaks.
  }
  return stringsFor(resolveLanguage(setting, getLocales().map((locale) => locale.languageTag)));
}
