import { useState } from 'react';

import {
  useAddHourCategory, useArchiveHourCategory, useHourCategories, useHourEntries,
  useHourTargets, useReadHoursSnapshot, useRestoreHoursSnapshot, useSetHourEntry,
  useSetHourTarget, useUpdateHourCategory,
} from '@/features/hours';
import { useEditSession } from '@/features/editing';
import {
  canChangeTargetOn, dayHoursWith, entryFitsDay, fitsFrom, freeTargetHours, maxTargetForNew,
  parseNumber, targetOn, targetsOn, todayKey,
} from '@/lib';
import type { DateKey } from '@/types';
import type { Ring as ActivityRing } from '../charts/progress-bars';
import type { Segment } from '../charts/stacked-bar';

/**
 * A logged value that was refused because the day would hold more than 24 hours.
 *
 * Kept with its date so it can never surface on another day, and with the
 * total it would have made so the message says what was typed rather than
 * recomputing against whatever the other cells hold by the time it is read.
 */
export interface RefusedHours {
  date: DateKey;
  categoryId: string;
  hours: number;
  dayTotal: number;
  /**
   * The refused number is still in the field. False once the field has let go
   * of it and gone back to the saved value — the message stays, the red does
   * not, because the cell is showing the truth again.
   */
  inField: boolean;
}

/**
 * Everything the Today screen's hours panel runs on.
 *
 * **Lifted out because the screen was five domains deep.** `today/index.tsx`
 * orchestrated hours, nutrition, todos, training and body weight from one
 * component — 832 lines and forty-eight commits in a year, three times the
 * next file in the tab. Any change to any one of the five opened all five.
 *
 * This is state and derivation only; the panel's markup stays on the screen,
 * because the dialogs that go with it must render *outside* `Screen`'s
 * scroll view and a component cannot put its own children in two places.
 * Moving the logic is what addresses the churn — the arithmetic for a
 * rejected target now changes here rather than in the middle of a page that
 * also draws the nutrition grid.
 *
 * It returns the names the screen already used, so the markup did not move
 * and did not have to be re-read to trust it.
 */
export function useHoursPanel(date: DateKey) {
  const categories = useHourCategories();
  const hourEntries = useHourEntries(date);
  const setHourEntry = useSetHourEntry();
  const addCategory = useAddHourCategory();
  const archiveCategory = useArchiveHourCategory();
  const updateCategory = useUpdateHourCategory();
  const history = useHourTargets();
  const setHourTarget = useSetHourTarget();

  /*
    The goals of *this* day, not of the category.

    A category used to carry one goal, so every day on this screen showed
    whatever it had been set to most recently — lower Sleep today and every
    past day was re-judged against the new number. Each day now reads the
    goal that was in effect on it. See `lib/target-history.ts`.
  */
  const targetOf = (categoryId: string) => targetOn(history[categoryId], date);
  const categoryIds = categories.map((category) => category.id);
  const dayTargets = targetsOn(categoryIds, history, date);

  /**
   * True on a past day: its goals are locked.
   *
   * Values logged on a past day can still be corrected — a forgotten evening
   * is still worth filling in — but the goal is what that day was measured
   * against, and moving it afterwards rewrites how the day went.
   */
  const targetsLocked = !canChangeTargetOn(date);

  /*
    The most a category added from this panel may aim at. Its goal starts
    today whichever day is on screen — see `addHourCategory` — so this asks
    about today and the days after it, not about `date`.
  */
  const maxForNewCategory = maxTargetForNew(categoryIds, history, todayKey());

  /*
    Edit mode is a session, not a boolean. The panel writes straight through,
    so Discard needs something to restore to — the snapshot is taken when the
    session opens and dropped when it closes.
  */
  const readHoursSnapshot = useReadHoursSnapshot();
  const restoreHours = useRestoreHoursSnapshot();
  const hoursEdit = useEditSession(readHoursSnapshot, restoreHours);

  /*
    Targets, while edit mode is open.

    Written straight through like every other value on this screen, but
    guarded first: targets adding up to more than a day cannot be met, and a
    bar built on them can never fill. A rejected keystroke leaves the field
    text alone so the number can still be corrected rather than snapping back.
  */
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({});

  /**
   * True while the last thing typed into this category's target did not fit.
   *
   * The write is refused when the day's targets would exceed 24 hours, which
   * used to happen in silence: the draft kept the number, so edit mode showed
   * it, while the store kept the old one, so reading mode showed *that*. The
   * same figure disagreed with itself depending on which mode you were in,
   * with nothing to say why.
   */
  const [rejectedTargets, setRejectedTargets] = useState<Record<string, boolean>>({});

  /*
    A goal typed here applies from the day on screen onward, and has to fit
    the day's 24 hours on every day it covers — including a later day where
    another category's scheduled change starts. See `fitsFrom`.
  */
  const editTarget = (categoryId: string, text: string) => {
    if (targetsLocked) return;
    setTargetDrafts((current) => ({ ...current, [categoryId]: text }));
    const hours = parseNumber(text);
    const fits = fitsFrom(categoryIds, history, { id: categoryId, from: date, hours });
    setRejectedTargets((current) => ({ ...current, [categoryId]: !fits }));
    if (!fits) return;
    setHourTarget(categoryId, date, hours);
  };

  /*
    Logged hours, guarded the way targets are: a day has 24 of them.

    Refused rather than clamped. Clamping would save a number nobody typed;
    refusing saves nothing and says why, under the bar that shows the day.
    Any value that does save clears the message, because the day it described
    has changed. See `entryFitsDay` for why lowering is always allowed.
  */
  const [refused, setRefused] = useState<RefusedHours | null>(null);
  const refusal = refused !== null && refused.date === date ? refused : null;

  const enterHours = (categoryId: string, hours: number | null) => {
    if (hours !== null && !entryFitsDay(hourEntries, categoryId, hours)) {
      setRefused({
        date, categoryId, hours,
        dayTotal: dayHoursWith(hourEntries, categoryId, hours),
        inField: true,
      });
      return;
    }
    setRefused(null);
    setHourEntry(categoryId, date, hours);
  };

  /* The field gave the refused number up and shows the saved one again. */
  const releaseRefusal = () => {
    setRefused((current) => (current === null ? null : { ...current, inField: false }));
  };

  /*
    Drafts and their warnings are dropped whenever edit mode closes.

    A draft outranks the stored value when the cell renders, so one that
    outlived its session went on displaying a number the store never accepted
    — and Discard could not clear it, because it only knows about the store.
  */
  const closeHoursEdit = (finish: () => void) => {
    setTargetDrafts({});
    setRejectedTargets({});
    setRefused(null);
    finish();
  };

  const hourSegments: Segment[] = categories.map((category) => ({
    id: category.id,
    label: category.name,
    value: hourEntries[category.id] ?? 0,
    color: category.color,
  }));
  const totalHours = hourSegments.reduce((sum, segment) => sum + segment.value, 0);

  const targetSegments: Segment[] = categories
    .filter((category) => (targetOf(category.id) ?? 0) > 0)
    .map((category) => ({
      id: category.id,
      label: category.name,
      value: targetOf(category.id) ?? 0,
      color: category.color,
    }));
  const freeHours = freeTargetHours(dayTargets);

  /*
    One bar per category that has a daily target.

    These are several independent races, not slices of one whole. Five hours
    of Dev is not a portion of eight hours of Sleep — each has its own finish
    line, and the stacked bar below answers the different question of where
    the 24 went.

    A category with no target is left out rather than drawn with nothing to
    reach; an unfinishable race is not progress.
  */
  const hourRings: ActivityRing[] = categories
    .filter((category) => (targetOf(category.id) ?? 0) > 0)
    .map((category) => ({
      id: category.id,
      label: category.name,
      color: category.color,
      current: hourEntries[category.id] ?? 0,
      target: targetOf(category.id) as number,
      unit: 'h',
    }));

  return {
    categories, hourEntries, enterHours, refusal, releaseRefusal,
    addCategory, archiveCategory, updateCategory,
    hoursEdit, targetDrafts, rejectedTargets, editTarget, closeHoursEdit,
    hourSegments, totalHours, targetSegments, freeHours, hourRings,
    targetOf, targetsLocked, maxForNewCategory,
  };
}

/** Everything the Hours panel reads and writes, as one value. See `HoursPanel`. */
export type HoursPanelState = ReturnType<typeof useHoursPanel>;
