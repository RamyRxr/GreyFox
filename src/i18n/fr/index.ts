import { FRENCH_NUMBERS } from '@/lib';
import { FRENCH_DATES } from '../dates';
import type { Strings } from '../en';
import { app, common, tabs } from './common';
import { reminder, settings } from './settings';

/**
 * Everything the app says, in French.
 *
 * Typed as `Strings` — the English dictionary's shape — so a key missing
 * here, or one English no longer has, fails to compile. Written with
 * "vous", as phone apps in French are.
 */
export const fr: Strings = {
  language: 'fr',
  numbers: FRENCH_NUMBERS,
  dates: FRENCH_DATES,
  common,
  tabs,
  app,
  settings,
  reminder,
};
