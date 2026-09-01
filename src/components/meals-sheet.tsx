import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import {
  BookmarkSimpleIcon, PencilSimpleIcon, PlusIcon, TrashIcon, XIcon,
} from 'phosphor-react-native';

import { Button } from './button';
import { TextField } from './text-field';
import { FoodFormSheet } from './food-form-sheet';
import { EmptyState } from './empty-state';
import { PortionEditor, toItems, toPortions, type Portion } from './portion-editor';
import { parseNumber } from '@/lib';
import { totalsForItems } from '@/features/nutrition';
import { usePinFirst } from '@/features/pins';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';

interface Props {
  visible: boolean;
  date: string;
  fields: NutritionField[];
  meals: Meal[];
  /** The ingredient library, so a portion needs only a weight. */
  foods: Food[];
  /** Saved recipes, usable in one tap. */
  savedMeals: SavedMeal[];
  onClose: () => void;
  onAdd: (description: string, values: Record<string, number>, items: MealItem[]) => void;
  onUpdate: (
    id: string, description: string, values: Record<string, number>, items: MealItem[],
  ) => void;
  onRemove: (id: string) => void;
  /** Saves what is currently composed as a reusable recipe. */
  onSaveRecipe: (name: string, items: MealItem[]) => void;
  /** Adds a food to the library from inside the composer. */
  onAddFood: (name: string, per100g: Record<string, number>, imageUri: string | null) => void;
  /** Creates a nutrition value from inside the nested food form. */
  onAddField: (name: string, unit: string) => string;
}

/**
 * The day's meals.
 *
 * Nutrition used to be four numbers typed once at the end of the day, which
 * recorded the total and lost everything about it. A day is a handful of
 * meals; logging them individually means the totals are a sum rather than a
 * guess, and "what did I actually eat" stays answerable.
 *
 * Three ways in, in order of how often they are the right one: tap a saved
 * meal, build one from foods, or type the numbers straight in. The fields are
 * whatever the user has defined, so the form builds itself rather than
 * hardcoding macros.
 */
export function MealsSheet({
  visible, date, fields, meals, foods, savedMeals,
  onClose, onAdd, onUpdate, onRemove, onSaveRecipe, onAddFood, onAddField,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [composing, setComposing] = useState(false);
  const [portions, setPortions] = useState<Portion[]>([]);
  const [addingFood, setAddingFood] = useState(false);
  /** Bumped on each open, so the nested form remounts fresh. See its key. */
  const [foodFormOpens, setFoodFormOpens] = useState(0);

  // Favourites first in both rows. This is the point of pinning: the breakfast
  // you log four times a week should not be the fifth chip along.
  const orderedSavedMeals = usePinFirst('savedMeal', savedMeals);
  const orderedFoods = usePinFirst('food', foods);

  /*
    Reset when the sheet opens — and only then.

    `meals.length` used to be a dependency, so the effect also fired whenever
    the list changed while the sheet was already open. Deleting one logged meal
    while correcting another wiped the correction: the form cleared and closed
    itself, and everything typed went with it.
  */
  useEffect(() => {
    if (!visible) return;
    setComposing(meals.length === 0);
    setEditingId(null);
    setDescription('');
    setValues({});
    setPortions([]);
    // `meals.length` is read on open and must not re-trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const totals: Record<string, number> = {};
  for (const meal of meals) {
    for (const [fieldId, value] of Object.entries(meal.values)) {
      totals[fieldId] = (totals[fieldId] ?? 0) + value;
    }
  }

  const reset = () => {
    setEditingId(null);
    setDescription('');
    setValues({});
    setPortions([]);
  };

  const beginAdd = () => {
    reset();
    setComposing(true);
  };

  /**
   * Reopens a logged meal for correction.
   *
   * Its portions come back with it, because the meal kept the items it was
   * built from. Before that it could only be reopened as four numbers, which
   * meant fixing "a bit more rice" was impossible without redoing the sum by
   * hand. Typed values are loaded too — a hand-corrected figure has to survive
   * being reopened.
   */
  const beginEdit = (meal: Meal) => {
    setEditingId(meal.id);
    setDescription(meal.description);
    setPortions(toPortions(meal.items));
    setValues(
      Object.fromEntries(
        Object.entries(meal.values).map(([id, value]) => [id, String(value)]),
      ),
    );
    setComposing(true);
  };

  /**
   * Loads a saved recipe into the composer.
   *
   * Its items are copied in, not referenced: what gets logged is a record of
   * this day, and editing the recipe next month must not rewrite it. The
   * weights stay editable because a recipe is a starting point — the same
   * breakfast with more oats is still the same breakfast.
   *
   * Named `apply`, not `use`. It was `useSavedMeal`, which reads as a hook —
   * and the React Compiler is enabled for this app, so it treated a `use*`
   * function called from an `onPress` as an illegal conditional hook call and
   * crashed the sheet on the next state update. Never prefix a plain helper
   * with `use`.
   */
  const applySavedMeal = (saved: SavedMeal) => {
    setPortions(toPortions(saved.items));
    // Only fill an empty name, so choosing a second recipe does not silently
    // rename a meal you already described.
    setDescription((current) => (current.trim().length > 0 ? current : saved.name));
    setValues({});
  };

  const items = toItems(portions);
  const portionTotals = totalsForItems(items, foods);

  const save = () => {
    /*
      Values under archived fields survive an edit.

      `fields` is the live list, so an archived value is absent from it, and
      the store replaces `values` wholesale. Rebuilding purely from `fields`
      deleted the archived figure from a day already logged — the opposite of
      what archiving promises.
    */
    const active = new Set(fields.map((field) => field.id));
    const existing = editingId
      ? meals.find((meal) => meal.id === editingId)?.values ?? {}
      : {};
    const parsed: Record<string, number> = {};
    for (const [id, value] of Object.entries(existing)) {
      if (!active.has(id)) parsed[id] = value;
    }

    for (const field of fields) {
      const typed = parseNumber(values[field.id] ?? '');
      // Anything typed by hand wins over the computed figure — a portion is
      // rarely exactly what the label says, and a form that overrides your
      // correction is worse than one that never helped.
      const computed = portionTotals[field.id];
      const value = typed ?? computed;
      if (value !== undefined && value !== null) parsed[field.id] = value;
    }
    const fromFoods = items
      .map((item) => {
        const food = foods.find((candidate) => candidate.id === item.foodId);
        return food ? `${food.name} ${item.grams} g` : null;
      })
      .filter(Boolean)
      .join(', ');
    const label = description.trim() || fromFoods || 'Meal';
    if (editingId) onUpdate(editingId, label, parsed, items);
    else onAdd(label, parsed, items);
    setComposing(false);
    reset();
  };

  const saveAsRecipe = () => {
    const name = description.trim() || 'Saved meal';
    onSaveRecipe(name, items);
  };

  const canSave =
    portions.length > 0 ||
    description.trim().length > 0 ||
    fields.some((field) => parseNumber(values[field.id] ?? '') !== null);

  return (
    /*
      Two sheets, never two open windows. React Native does not reliably
      support two mounted `Modal`s at once — on Android the one underneath can
      go blank or fight the newer one for the status bar. So the food form is a
      sibling rather than a child, and this sheet hides itself while that one
      is up. Hiding rather than unmounting keeps the half-composed meal waiting
      underneath.
    */
    <>
    <Modal visible={visible && !addingFood} animationType="slide" onRequestClose={onClose}>
      {/* See SheetFrame: a Modal does not inherit the activity's keyboard resizing. */}
      <KeyboardAvoidingView
        style={styles.sheet}
        /*
          `undefined` on Android, not 'height'.

          'height' makes KeyboardAvoidingView *shrink* its child when the
          keyboard opens. Inside a Modal — its own native window, laid out at
          full screen — that collapsed the sheet the moment a field took focus,
          which read as being thrown back to the screen underneath. Android
          resizes the window itself; it needs no help. `Screen` has always done
          it this way.
        */
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <XIcon size={17} color={colors.neutral300} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>Meals</Text>
            <Text style={styles.date}>{date}</Text>
          </View>
          <View style={styles.close} />
        </View>

        <View style={styles.totals}>
          {fields.map((field) => (
            <View key={field.id} style={styles.total}>
              <Text style={styles.totalValue}>
                {Math.round(totals[field.id] ?? 0).toLocaleString()}
              </Text>
              <Text style={styles.totalLabel}>{field.name}</Text>
            </View>
          ))}
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listBody}
          keyboardShouldPersistTaps="handled"
          // Not `on-drag` — see SheetFrame for why that flickers while typing.
          keyboardDismissMode="none"
        >
          {meals.length === 0 && !composing ? (
            <EmptyState
              title="Nothing logged yet"
              hint="Add what you ate and the totals add themselves up."
            />
          ) : (
            meals.map((meal) => (
              <View key={meal.id} style={styles.meal}>
                <View style={styles.mealHead}>
                  <Text style={styles.mealName} numberOfLines={2}>{meal.description}</Text>
                  <Pressable
                    onPress={() => beginEdit(meal)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${meal.description}`}
                  >
                    <PencilSimpleIcon size={15} color={colors.accent} />
                  </Pressable>
                  <Pressable
                    onPress={() => onRemove(meal.id)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${meal.description}`}
                  >
                    <TrashIcon size={15} color={colors.warm} />
                  </Pressable>
                </View>
                <Text style={styles.mealValues}>
                  {fields
                    .filter((field) => meal.values[field.id] !== undefined)
                    .map((field) => `${meal.values[field.id]} ${field.unit}`)
                    .join('  ·  ')}
                </Text>
              </View>
            ))
          )}

          {composing ? (
            <View style={styles.form}>
              <Text style={styles.formTitle}>
                {editingId ? 'Edit meal' : 'New meal'}
              </Text>

              {/*
                Saved meals first, because the same breakfast three times a week
                is the common case and it should cost one tap.
              */}
              {savedMeals.length > 0 ? (
                <View style={styles.savedWrap}>
                  <Text style={styles.savedLabel}>SAVED MEALS</Text>
                  <View style={styles.savedRow}>
                    {orderedSavedMeals.map((saved) => (
                      <Pressable
                        key={saved.id}
                        style={styles.savedChip}
                        onPress={() => applySavedMeal(saved)}
                        accessibilityRole="button"
                        accessibilityLabel={`Use ${saved.name}`}
                      >
                        <BookmarkSimpleIcon size={12} color={colors.accent} />
                        <Text style={styles.savedChipLabel}>{saved.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {foods.length > 0 ? (
                <PortionEditor
                  foods={orderedFoods}
                  fields={fields}
                  portions={portions}
                  onChange={setPortions}
                  totals={portionTotals}
                  onAddFood={() => { setFoodFormOpens((n) => n + 1); setAddingFood(true); }}
                />
              ) : (
                <Pressable
                  style={styles.addFood}
                  onPress={() => { setFoodFormOpens((n) => n + 1); setAddingFood(true); }}
                  accessibilityRole="button"
                >
                  <PlusIcon size={13} color={colors.accent} />
                  <Text style={styles.addFoodLabel}>Add your first food</Text>
                </Pressable>
              )}

              <TextField
                style={styles.descriptionInput}
                value={description}
                onChangeText={setDescription}
                placeholder="Eggs, Greek yoghurt, oats"
                placeholderTextColor={colors.textFaint}
                multiline
                accessibilityLabel="What you ate"
              />

              <View style={styles.fieldGrid}>
                {fields.map((field) => (
                  <View key={field.id} style={styles.field}>
                    <Text style={styles.fieldLabel}>
                      {field.name.toUpperCase()}
                      {field.unit === 'kcal' ? '' : ` (${field.unit})`}
                    </Text>
                    <TextField
                      style={styles.fieldInput}
                      value={values[field.id] ?? ''}
                      onChangeText={(text) =>
                        setValues((current) => ({ ...current, [field.id]: text }))
                      }
                      keyboardType="decimal-pad"
                      placeholder={
                        portionTotals[field.id] === undefined
                          ? '—'
                          : String(Math.round(portionTotals[field.id]))
                      }
                      placeholderTextColor={colors.accent}
                      accessibilityLabel={`${field.name} for this meal`}
                    />
                  </View>
                ))}
              </View>

              {/*
                Saving the plate as a recipe belongs here rather than on a form
                of its own: you find out a meal is worth keeping just after you
                have finished describing it, not before.
              */}
              {items.length > 0 ? (
                <Pressable
                  style={styles.saveRecipe}
                  onPress={saveAsRecipe}
                  accessibilityRole="button"
                >
                  <BookmarkSimpleIcon size={13} color={colors.accent} />
                  <Text style={styles.saveRecipeLabel}>Save this as a meal</Text>
                </Pressable>
              ) : null}

              <View style={styles.formActions}>
                <Button
                  variant="secondary"
                  label="Cancel"
                  onPress={() => { setComposing(false); reset(); }}
                  style={styles.formButton}
                />
                <Button
                  label={editingId ? 'Save meal' : 'Add meal'}
                  onPress={() => canSave && save()}
                  style={[styles.formButton, !canSave && styles.disabled]}
                />
              </View>
            </View>
          ) : (
            <Pressable
              style={styles.addMeal}
              onPress={beginAdd}
              accessibilityRole="button"
            >
              <PlusIcon size={14} color={colors.accent} />
              <Text style={styles.addMealLabel}>Add a meal</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>

    {/*
      Keyed on how many times it has been opened, so each open starts blank
      while the key stays put on the way out. It saves through the caller, so
      the new food is in the chip row above the moment it closes.
    */}
    <FoodFormSheet
      key={`meal-food-${foodFormOpens}`}
      visible={addingFood}
      food={null}
      fields={fields}
      onClose={() => setAddingFood(false)}
      onSave={(foodName, per100g, imageUri) => {
        onAddFood(foodName, per100g, imageUri);
        setAddingFood(false);
      }}
      onAddField={onAddField}
    />
    </>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg, paddingTop: spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  close: {
    width: 32, height: 32, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerText: { alignItems: 'center', gap: 1 },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  date: { ...typography.caption, color: colors.textMuted },
  totals: {
    flexDirection: 'row',
    marginHorizontal: spacing.xl,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  total: { flex: 1, alignItems: 'center', gap: 1 },
  totalValue: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  totalLabel: { ...typography.caption, fontSize: 10, color: colors.textMuted },
  list: { flex: 1 },
  listBody: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.sm },
  meal: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    gap: 5,
  },
  mealHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  mealName: { flex: 1, ...typography.row, color: colors.text },
  mealValues: {
    ...typography.caption,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  addMeal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.divider,
  },
  addMealLabel: { ...typography.row, color: colors.accent },
  addFood: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
  },
  addFoodLabel: { ...typography.label, color: colors.accent },
  form: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
    gap: spacing.md,
  },
  formTitle: { ...typography.cardLabel, color: colors.accent },
  savedWrap: { gap: spacing.sm },
  savedLabel: { ...typography.caption, fontSize: 9.5, color: colors.textMuted },
  savedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  savedChipLabel: { fontSize: 12.5, fontWeight: '500', color: colors.accent },
  descriptionInput: {
    ...typography.row,
    color: colors.text,
    minHeight: 60,
    textAlignVertical: 'top',
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  fieldGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { width: '47%', flexGrow: 1, gap: 4 },
  fieldLabel: { ...typography.caption, fontSize: 9.5, color: colors.textMuted },
  fieldInput: {
    ...typography.value,
    color: colors.text,
    textAlign: 'center',
    paddingVertical: 9,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    fontVariant: ['tabular-nums'],
  },
  saveRecipe: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
  },
  saveRecipeLabel: { ...typography.label, color: colors.accent },
  formActions: { flexDirection: 'row', gap: spacing.sm },
  formButton: { flex: 1 },
  disabled: { opacity: 0.4 },
});
