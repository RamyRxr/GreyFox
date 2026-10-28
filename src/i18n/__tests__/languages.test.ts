import { isLanguageSetting, pluralCategory, resolveLanguage } from '../languages';

/**
 * The two decisions every screen leans on: which language the app speaks,
 * and when a word is singular. Both are silent when wrong — a screen in the
 * wrong language, or "0 séries" — so both are pinned.
 */

describe('resolveLanguage', () => {
  test('an explicit choice wins over the phone', () => {
    expect(resolveLanguage('fr', ['en-US'])).toBe('fr');
    expect(resolveLanguage('en', ['fr-FR'])).toBe('en');
  });

  test('system follows the phone', () => {
    expect(resolveLanguage('system', ['fr-FR'])).toBe('fr');
    expect(resolveLanguage('system', ['en-GB'])).toBe('en');
  });

  test('system takes the first of the phone languages the app is written in', () => {
    // Arabic first, French second: French, not the English fallback.
    expect(resolveLanguage('system', ['ar-DZ', 'fr-FR', 'en-US'])).toBe('fr');
    expect(resolveLanguage('system', ['ar-DZ', 'en-US', 'fr-FR'])).toBe('en');
  });

  test('reads a bare code, an underscore tag and upper case alike', () => {
    expect(resolveLanguage('system', ['fr'])).toBe('fr');
    expect(resolveLanguage('system', ['fr_CA'])).toBe('fr');
    expect(resolveLanguage('system', ['FR-be'])).toBe('fr');
  });

  test('falls back to English when the phone speaks neither', () => {
    expect(resolveLanguage('system', ['ar-DZ', 'de-DE'])).toBe('en');
    expect(resolveLanguage('system', [])).toBe('en');
    expect(resolveLanguage('system', [null, undefined])).toBe('en');
  });
});

describe('isLanguageSetting', () => {
  test('accepts the three settings', () => {
    expect(['en', 'fr', 'system'].every(isLanguageSetting)).toBe(true);
  });

  test("refuses the labels the column used to hold, so they are never read as a language", () => {
    expect(isLanguageSetting('English')).toBe(false);
    expect(isLanguageSetting('Français')).toBe(false);
    expect(isLanguageSetting(null)).toBe(false);
  });
});

describe('pluralCategory', () => {
  test('English: exactly one is singular', () => {
    expect(pluralCategory('en', 1)).toBe('one');
    expect(pluralCategory('en', 0)).toBe('other');
    expect(pluralCategory('en', 2)).toBe('other');
    expect(pluralCategory('en', 1.5)).toBe('other');
  });

  test('French: zero and anything below two are singular', () => {
    expect(pluralCategory('fr', 0)).toBe('one');
    expect(pluralCategory('fr', 1)).toBe('one');
    expect(pluralCategory('fr', 1.5)).toBe('one');
    expect(pluralCategory('fr', 2)).toBe('other');
    expect(pluralCategory('fr', 10)).toBe('other');
  });

  test('a negative count takes the category of its size', () => {
    expect(pluralCategory('en', -1)).toBe('one');
    expect(pluralCategory('fr', -1.5)).toBe('one');
  });
});
