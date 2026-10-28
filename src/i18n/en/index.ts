import { ENGLISH_NUMBERS, type NumberStyle } from '@/lib';
import type { Language } from '@/types';
import { ENGLISH_DATES, type DateFormats } from '../dates';
import { ENGLISH_FORMATS, type Formats } from '../format';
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
 * Everything the app says, in English.
 *
 * **This is the source.** Its shape is the type every other language must
 * have (`Strings`, below), so French cannot miss a key: a string added here
 * and not there is a compile error, not an English word on a French screen.
 *
 * A string that depends on a number or a name is a function, so each
 * language builds the whole sentence in its own order and with its own
 * plurals — see `oneOrOther`.
 *
 * One file per area of the app, so each can grow without the others.
 */
export const en = {
  language: 'en' as Language,
  numbers: ENGLISH_NUMBERS as NumberStyle,
  dates: ENGLISH_DATES as DateFormats,
  format: ENGLISH_FORMATS as Formats,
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

export type Strings = typeof en;
