import { useMemo, useState } from 'react';

import {
  useAddNutritionField, useFoodActions, useFoods, useMealActions, useMeals,
  useNutritionFields, useNutritionTargets, useNutritionTotals, useReadNutritionSnapshot,
  useRestoreNutritionSnapshot, useSavedMealActions, useSavedMeals,
  useSetNutritionFieldOnToday, useSetNutritionTarget, useUpdateNutritionField,
} from '@/features/nutrition';
import { useEditSession } from '@/features/editing';
import { canChangeTargetOn, parseNumber, targetOn } from '@/lib';
import type { DateKey, NutritionField } from '@/types';
import type { Ring as ActivityRing } from '../charts/progress-bars';
import type { Segment } from '../charts/stacked-bar';

/**
 * Everything the Today screen's nutrition panel runs on.
 *
 * The other half of `useHoursPanel`, for the same reason and with the same
 * shape: state and derivation here, markup on the screen, because the meals
 * sheet and the two dialogs have to render outside `Screen`'s scroll view.
 *
 * It returns the names the screen already used, so no markup moved.
 */
export function useNutritionPanel(date: DateKey) {
  const fields = useNutritionFields();
  const nutritionTotals = useNutritionTotals(date);
  const meals = useMeals(date);
  const { addMeal, updateMeal, removeMeal } = useMealActions();
  const foods = useFoods();
  const { addFood } = useFoodActions();
  const savedMeals = useSavedMeals();
  const { addSavedMeal, removeSavedMeal } = useSavedMealActions();
  const addField = useAddNutritionField();
  const updateField = useUpdateNutritionField();
  const setFieldOnToday = useSetNutritionFieldOnToday();
  const history = useNutritionTargets();
  const setNutritionTarget = useSetNutritionTarget();

  /*
    This day's goals, and whether they can be changed — the same rule as the
    hours panel, which explains it. A past day's goals are locked; its meals
    are not.
  */
  const fieldTargetOf = (fieldId: string) => targetOn(history[fieldId], date);
  const fieldTargetsLocked = !canChangeTargetOn(date);

  const readNutritionSnapshot = useReadNutritionSnapshot();
  const restoreNutrition = useRestoreNutritionSnapshot();
  const nutritionEdit = useEditSession(readNutritionSnapshot, restoreNutrition);

  /*
    Nutrition targets, while edit mode is open.

    Kept as text for the same reason hours are: a half-typed number is not a
    number, and "1." has to survive a render on its way to "1.5". There is no
    budget to check against here — grams in a day have no ceiling the way the
    24 hours in one do — so the write is unconditional.
  */
  const [fieldTargetDrafts, setFieldTargetDrafts] = useState<Record<string, string>>({});

  /* From the day on screen onward, like the hours panel's goals. */
  const editFieldTarget = (fieldId: string, text: string) => {
    if (fieldTargetsLocked) return;
    setFieldTargetDrafts((current) => ({ ...current, [fieldId]: text }));
    setNutritionTarget(fieldId, date, parseNumber(text));
  };

  /*
    Drafts are dropped whenever edit mode closes, either way out.

    They take priority over the stored value when the cell renders, so a draft
    that outlived its session kept displaying a number the store no longer
    held — Discard reverted the target correctly and the cell went on showing
    the discarded one, for the rest of the session and from every other screen
    that changed it.
  */
  const closeNutritionEdit = (finish: () => void) => {
    setFieldTargetDrafts({});
    finish();
  };

  /*
    What the panel shows, and what it shows while it is being edited.

    A value can be switched off without being archived — see `showOnToday`. So
    the panel reads the ones that are on, and edit mode brings the rest back at
    low opacity to be switched on again. Everything here follows that same
    list: a ring for a value whose cell is hidden would be a goal for something
    the screen is not reporting.
  */
  const shownFields = fields.filter((field) => field.showOnToday);
  const gridFields = nutritionEdit.editing ? fields : shownFields;

  const nutritionRings: ActivityRing[] = shownFields
    .filter((field) => (fieldTargetOf(field.id) ?? 0) > 0)
    .map((field) => ({
      id: field.id,
      label: field.name,
      color: field.color,
      current: nutritionTotals[field.id] ?? 0,
      target: fieldTargetOf(field.id) as number,
      unit: field.unit,
    }));

  /*
    Nutrition is measured in several units at once, and grams added to litres
    is not a number. So the panel draws one bar per unit rather than one bar
    for the panel.

    Every unit but kcal gets a *proportional* bar: the day's total for that
    unit, split into each field's share of it. Passing no `total` to StackedBar
    is what makes it proportional — the segments fill the track between them.

    Only units with two or more fields qualify. One field's share of itself is
    always the whole bar, which is a full-width block saying nothing the cell
    above it did not already say.
  */
  const unitBars = useMemo(() => {
    const groups = new Map<string, NutritionField[]>();
    for (const field of shownFields) {
      if (field.unit === 'kcal') continue;
      const group = groups.get(field.unit);
      if (group) group.push(field);
      else groups.set(field.unit, [field]);
    }

    return [...groups.entries()]
      .filter(([, group]) => group.length > 1)
      .map(([unit, group]) => {
        const segments: Segment[] = group.map((field) => ({
          id: field.id,
          label: field.name,
          value: nutritionTotals[field.id] ?? 0,
          color: field.color,
        }));
        const total = segments.reduce((sum, segment) => sum + segment.value, 0);
        return { unit, segments, total };
      })
      // Nothing eaten in that unit yet means an empty track and a "0 g" caption.
      .filter((bar) => bar.total > 0);
  }, [shownFields, nutritionTotals]);

  return {
    fields, nutritionTotals, meals, addMeal, updateMeal, removeMeal,
    foods, addFood, savedMeals, addSavedMeal, removeSavedMeal,
    addField, updateField, setFieldOnToday,
    nutritionEdit, fieldTargetDrafts, editFieldTarget, closeNutritionEdit,
    shownFields, gridFields, nutritionRings, unitBars,
    fieldTargetOf, fieldTargetsLocked,
  };
}

/** Everything the Nutrition panel reads and writes, as one value. See `NutritionPanel`. */
export type NutritionPanelState = ReturnType<typeof useNutritionPanel>;
