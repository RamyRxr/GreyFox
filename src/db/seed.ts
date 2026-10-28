import { isNotNull } from 'drizzle-orm';
import { useMemo } from 'react';

import { db } from './client';
import { runLibraryImport } from './library';
import type { CardioKind } from '@/types';
import { newEntity } from './entity';
import { categoryColors } from '@/theme';
import { DEFAULT_REMINDER_MINUTES } from '@/lib/reminder';
import {
  cardioTypes, hourCategories, measurementOptions, muscleGroups,
  nutritionFields, settings,
} from './schema';

/**
 * What a fresh install starts with.
 *
 * ## Why this is not a migration
 *
 * A migration describes the *shape* of the database and must apply identically
 * to every install that has not seen it, forever. Seed content is the opposite:
 * it is allowed to change between releases. Shipping the starting categories as
 * `INSERT` statements inside `0000` would freeze them into history — changing
 * them later would mean either editing a migration that has already run (which
 * the phones that ran it would never see) or adding a migration that rewrites
 * rows the user may have since renamed or deleted.
 *
 * So: migrations create tables, and this runs once afterwards.
 *
 * ## Why it is guarded on `settings.seeded_at`
 *
 * Running twice would duplicate every row. The guard is a stored fact rather
 * than a count, because "are there any categories?" answers the wrong question
 * — someone who archives all three on day one would be re-seeded on the next
 * launch, and the categories they deliberately cleared would come back.
 *
 * ## Why it is synchronous, and why that is deliberate
 *
 * `drizzle-orm/expo-sqlite` is a **sync** driver. `db.transaction()` therefore
 * takes a synchronous callback: handing it an `async` one would return a
 * promise the transaction never waits for, so it would commit an empty
 * transaction and the inserts would land outside it — with nothing reported.
 * Every call here is sync on purpose.
 *
 * The whole seed is one transaction so a kill mid-write leaves nothing behind.
 * `seeded_at` is written inside it, so a rolled-back seed is also an unseeded
 * one and the next launch retries cleanly.
 *
 * ## What is *not* seeded here, and why
 *
 * **Foods and exercises come from the starting library, not from here.** Two
 * hundred foods and fifty exercises, built from the tables in `db/` — see `library.ts`.
 * It is separate because it reaches phones this seed never runs on again:
 * a phone that had the app before is given the library once, on update, and
 * the seed is for first launches only. (Both used to be left empty on purpose,
 * on the grounds that a library is personal. The foods people actually eat,
 * with their values, are a running start rather than someone else's plan, and
 * searching them beats typing labels in by hand.)
 *
 * **Templates: nothing.** A template is a training plan, and the app cannot
 * know yours.
 *
 * **No targets.** A target is a goal, and the app cannot know yours. Seeding
 * 2,400 kcal or eight hours of sleep would present a guess as a decision you
 * had made. Structure — names, units, colours, order — is what makes the app
 * usable on launch; the numbers are yours to set.
 */

/**
 * Per `docs/data-model.md`: Dev, Gym, Sleep.
 *
 * Colours are taken from `categoryColors` by index rather than written out,
 * so a fresh install and an upgraded one end up the same. They used to be
 * literals here, which meant the palette lived in two places and the seed
 * quietly kept the old one — a new phone and an old phone showing different
 * colours for the same three categories.
 */
const HOUR_CATEGORIES = [
  { name: 'Dev', color: categoryColors[0] },
  { name: 'Gym', color: categoryColors[1] },
  { name: 'Sleep', color: categoryColors[2] },
];

const NUTRITION_FIELDS = [
  { name: 'Kcal', unit: 'kcal', color: categoryColors[0] },
  { name: 'Protein', unit: 'g', color: categoryColors[1] },
  { name: 'Carbs', unit: 'g', color: categoryColors[2] },
  { name: 'Fat', unit: 'g', color: categoryColors[3] },
];

/** The starting seven. Reorderable and renameable; more can be added. */
const MUSCLE_GROUPS = [
  'Chest', 'Back', 'Biceps', 'Triceps', 'Shoulders', 'Forearms', 'Legs',
];

/**
 * The three built-in ways to measure a set.
 *
 * **Their ids are the `MeasurementKind` strings themselves**, not UUIDs, and
 * that is load-bearing: `exercises.measurement_kind` stores this id, and the
 * three bases are what `volumeKg` branches on. A random id here would mean an
 * exercise could not be resolved back to the arithmetic it is measured by.
 */
const MEASUREMENT_OPTIONS = [
  { id: 'weight_reps', name: 'kg', hint: 'Barbell, dumbbell, machine', basis: 'weight_reps' },
  { id: 'bodyweight', name: 'Bodyweight', hint: 'Push-ups, pull-ups', basis: 'bodyweight' },
  {
    id: 'bodyweight_plus',
    name: 'Bodyweight + kg',
    hint: 'Weighted dips or pull-ups',
    basis: 'bodyweight_plus',
  },
];

/**
 * The four activities a fresh install starts with, one per calorie model.
 *
 * `0010` adds the same four to an install that was seeded before it existed
 * — skipping any kind the user already has — so a fresh install and an
 * upgraded one end up with the same list. Keep the two in step.
 */
const CARDIO_TYPES: { name: string; kind: CardioKind; description: string }[] = [
  { name: 'Walking', kind: 'walking', description: 'Easy pace on flat ground' },
  { name: 'Running', kind: 'running', description: 'Road or track, flat ground' },
  { name: 'Trail running', kind: 'trail', description: 'Rough ground: forest, rocks, sand, hills' },
  { name: 'Cycling', kind: 'cycling', description: 'Bike rides, road or path' },
];

/**
 * Writes the starting rows, once, or returns immediately if it already has.
 *
 * Throws if the write fails. The caller turns that into a visible screen —
 * carrying on would mean an app whose pickers are empty for a reason nothing
 * states.
 */
export function runFirstRunSeed(): void {
  const alreadySeeded = db
    .select({ id: settings.id })
    .from(settings)
    .where(isNotNull(settings.seededAt))
    .limit(1)
    .all();

  if (alreadySeeded.length > 0) return;

  // One timestamp for the whole seed: these rows were written together, and
  // staggering them by a few microseconds would suggest an order that is not
  // real.
  const now = new Date().toISOString();
  const entity = () => newEntity(now);

  db.transaction((tx) => {
    tx.insert(hourCategories).values(
      HOUR_CATEGORIES.map((category, index) => ({
        ...entity(),
        name: category.name,
        color: category.color,
        showOnGraph: true,
        showTargetOnGraph: true,
        sortOrder: index,
        archivedAt: null,
      })),
    ).run();

    tx.insert(nutritionFields).values(
      NUTRITION_FIELDS.map((field, index) => ({
        ...entity(),
        name: field.name,
        unit: field.unit,
        color: field.color,
        showOnGraph: true,
        showTargetOnGraph: true,
        sortOrder: index,
        archivedAt: null,
      })),
    ).run();

    tx.insert(muscleGroups).values(
      MUSCLE_GROUPS.map((name, index) => ({ ...entity(), name, sortOrder: index })),
    ).run();

    tx.insert(measurementOptions).values(
      MEASUREMENT_OPTIONS.map((option) => ({
        ...entity(),
        id: option.id,
        name: option.name,
        hint: option.hint,
        basis: option.basis,
        builtIn: true,
      })),
    ).run();

    tx.insert(cardioTypes).values(
      CARDIO_TYPES.map(({ name, kind, description }, index) => ({
        ...entity(),
        name,
        description,
        kind,
        isDefault: true,
        weeklyDistanceGoalM: null,
        weeklySessionGoal: null,
        sortOrder: index,
        archivedAt: null,
      })),
    ).run();

    tx.insert(settings).values({
      ...entity(),
      theme: 'dark',
      // Follows the phone until a language is chosen in Settings.
      language: 'system',
      startOfWeek: 1,
      defaultGraphView: 'week',
      todoMode: 'simple',
      showHourTargets: true,
      restTimerSeconds: 90,
      // Off until it is asked for: a fresh install notifies nobody.
      reminderEnabled: false,
      reminderMinutes: DEFAULT_REMINDER_MINUTES,
      seededAt: now,
    }).run();
  });
}

interface SeedState {
  done: boolean;
  error: Error | null;
}

/**
 * Runs the seed, then the starting library, once migrations have finished, and
 * reports when it is safe to render.
 *
 * The library goes second because it needs what the seed writes — the fields
 * its values belong to and the groups its exercises go in — and on every
 * launch after the first, the seed returns at once and only the library's own
 * version check runs.
 *
 * `ready` is the migration gate's own success flag. Seeding before the tables
 * exist would fail on the one launch it matters — the very first — so the
 * dependency is explicit rather than assumed from ordering.
 *
 * The caller must keep the gate closed until `done`. A screen mounted first
 * would query tables that are still empty and read that as "nothing logged",
 * which is indistinguishable from a working app with no data in it.
 *
 * **Why `useMemo` and not an effect.** Effects run *after* render, so the app
 * would paint once against a database that has been created but not filled —
 * the exact frame this gate exists to prevent. The work is synchronous, so it
 * can simply happen before the render that depends on it. Re-running is safe:
 * `runFirstRunSeed` guards itself, so a second call is one indexed `SELECT`.
 */
export function useFirstRunSeed(ready: boolean): SeedState {
  return useMemo<SeedState>(() => {
    if (!ready) return { done: false, error: null };
    try {
      runFirstRunSeed();
      runLibraryImport();
      return { done: true, error: null };
    } catch (cause) {
      return {
        done: false,
        error: cause instanceof Error ? cause : new Error(String(cause)),
      };
    }
  }, [ready]);
}
