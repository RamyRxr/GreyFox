/**
 * The app in more than one language.
 *
 * - `en/` is the source: every string, and the shape every language must have.
 * - `fr/` is French, checked against that shape by the compiler.
 * - `useStrings()` gives a screen its words in the current language.
 * - `languages.ts`: which language a setting comes to, and plural categories.
 * - `dates.ts`: how each language writes a day.
 *
 * `npm run check:i18n` fails on English written straight into a screen.
 */
export { type Strings } from './en';
export { ENGLISH_FORMATS, FRENCH_FORMATS, type Formats } from './format';
export { ENGLISH_DATES, FRENCH_DATES, type DateFormats } from './dates';
export {
  LANGUAGE_SETTINGS, isLanguageSetting, oneOrOther, pluralCategory, resolveLanguage, type PluralCategory,
} from './languages';
export { LanguageProvider, phoneStrings, stringsFor, useStrings } from './provider';
