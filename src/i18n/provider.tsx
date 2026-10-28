import { getLocales, useLocales } from 'expo-localization';
import { createContext, useContext, type ReactNode } from 'react';

import type { Language, LanguageSetting } from '@/types';
import { en, type Strings } from './en';
import { fr } from './fr';
import { resolveLanguage } from './languages';

const STRINGS: Record<Language, Strings> = { en, fr };

const LanguageContext = createContext<Strings | null>(null);

/**
 * The app's language, for everything below it.
 *
 * Mounted below the database gate, beside the theme, because the setting
 * lives in the settings row. `useLocales` re-renders it when the phone's own
 * language changes, so `system` follows the phone without a restart.
 *
 * **Every screen reads its words through `useStrings`, never at file level.**
 * A string read once at import would keep the language the app opened in —
 * the same trap a colour read at import fell into before light mode.
 */
export function LanguageProvider({
  setting, children,
}: {
  setting: LanguageSetting;
  children: ReactNode;
}) {
  const locales = useLocales();
  const language = resolveLanguage(setting, locales.map((locale) => locale.languageTag));
  return <LanguageContext.Provider value={STRINGS[language]}>{children}</LanguageContext.Provider>;
}

/**
 * Everything the app says, in its current language.
 *
 * Outside the provider — the screen shown before the database opens, which
 * cannot read the setting yet — it follows the phone.
 */
export function useStrings(): Strings {
  return useContext(LanguageContext) ?? phoneStrings();
}

/** The phone's language, for anything that runs before or outside the provider. */
export function phoneStrings(): Strings {
  return STRINGS[resolveLanguage('system', getLocales().map((locale) => locale.languageTag))];
}

/** The words for a language the caller already resolved — notifications, scheduled ahead. */
export function stringsFor(language: Language): Strings {
  return STRINGS[language];
}
