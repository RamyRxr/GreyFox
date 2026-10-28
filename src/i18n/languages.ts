import type { Language, LanguageSetting } from '@/types';

/**
 * Which languages exist, and which one a setting comes to on this phone.
 *
 * Pure, so the one decision here — what `system` means — is tested rather
 * than discovered on a phone set to Arabic.
 */

/** In the order the setting offers them: the two languages, then the phone. */
export const LANGUAGE_SETTINGS: readonly LanguageSetting[] = ['en', 'fr', 'system'];

export function isLanguageSetting(value: unknown): value is LanguageSetting {
  return value === 'en' || value === 'fr' || value === 'system';
}

/**
 * The language a setting comes to, given the phone's preferred languages in
 * its own order (`['ar-DZ', 'fr-FR', 'en-US']`).
 *
 * `system` takes the **first** of the phone's languages the app is written
 * in, not only the very first one: a phone set to Arabic, then French, gets
 * French — the language its owner put next — rather than English. With none
 * of them, English.
 */
export function resolveLanguage(
  setting: LanguageSetting,
  phoneLanguages: readonly (string | null | undefined)[],
): Language {
  if (setting !== 'system') return setting;
  for (const tag of phoneLanguages) {
    const base = tag?.toLowerCase().split(/[-_]/)[0];
    if (base === 'fr' || base === 'en') return base;
  }
  return 'en';
}

/**
 * A plural category: `one` or `other`.
 *
 * The two languages disagree on where `one` ends, and the difference shows:
 *
 * - English: exactly one. `0 sets`, `1 set`, `1.5 sets`.
 * - French: anything below two. `0 série`, `1 série`, `1,5 heure` — the
 *   CLDR rule for French is "the whole part is 0 or 1".
 *
 * Written out rather than taken from `Intl.PluralRules`, which the phone's
 * JavaScript engine does not reliably provide, and which a test could not pin.
 */
export type PluralCategory = 'one' | 'other';

/**
 * The singular or the plural word for a count, by the language's own rule.
 * `oneOrOther('fr', 0, 'série', 'séries')` is `série`; in English, `sets`.
 */
export function oneOrOther(language: Language, count: number, one: string, other: string): string {
  return pluralCategory(language, count) === 'one' ? one : other;
}

export function pluralCategory(language: Language, count: number): PluralCategory {
  const size = Math.abs(count);
  if (language === 'fr') return Math.floor(size) < 2 ? 'one' : 'other';
  return size === 1 ? 'one' : 'other';
}
