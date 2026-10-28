import { ENGLISH_NUMBERS, type NumberStyle } from '@/lib';
import type { Language } from '@/types';
import { ENGLISH_DATES, type DateFormats } from '../dates';
import { app, common, tabs } from './common';
import { reminder, settings } from './settings';

/**
 * Everything the app says, in English.
 *
 * **This is the source.** Its shape is the type every other language must
 * have (`Strings`, below), so French cannot miss a key: a string added here
 * and not there is a compile error, not an English word on a French screen.
 *
 * A string that depends on a number or a name is a function, so each
 * language builds the whole sentence in its own order and with its own
 * plurals — see `pluralCategory`.
 */
export const en = {
  language: 'en' as Language,
  numbers: ENGLISH_NUMBERS as NumberStyle,
  dates: ENGLISH_DATES as DateFormats,
  common,
  tabs,
  app,
  settings,
  reminder,
};

export type Strings = typeof en;
