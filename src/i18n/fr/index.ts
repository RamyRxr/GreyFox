import { FRENCH_NUMBERS } from '@/lib';
import { FRENCH_DATES } from '../dates';
import type { Strings } from '../en';
import { FRENCH_FORMATS } from '../format';
import { cardio } from './cardio';
import { app, common, tabs } from './common';
import { data } from './data';
import { food } from './food';
import { graphs } from './graphs';
import { gym } from './gym';
import { reminder, settings } from './settings';
import { today } from './today';
import { ui } from './ui';
import { workout } from './workout';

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
  format: FRENCH_FORMATS,
  common,
  tabs,
  app,
  ui,
  today,
  food,
  gym,
  workout,
  cardio,
  graphs,
  settings,
  data,
  reminder,
};
