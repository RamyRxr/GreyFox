import { useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import {
  PencilSimpleIcon, PlusIcon, TrashIcon, XIcon,
} from 'phosphor-react-native';

import { FoodFormSheet } from './food-form-sheet';
import { EmptyState } from './empty-state';
import { MealEntrySheet } from './meal-entry-sheet';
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
  onAdd: (
    name: string, description: string,
    values: Record<string, number>, items: MealItem[],
  ) => void;
  onUpdate: (
    id: string, name: string, description: string,
    values: Record<string, number>, items: MealItem[],
  ) => void;
  onRemove: (id: string) => void;
  /** Saves what is currently composed as a reusable recipe. */
  onSaveRecipe: (name: string, items: MealItem[]) => void;
  /** Adds a food to the library from inside the composer. */
  onAddFood: (
    name: string, per100g: Record<string, number>,
    imageUri: string | null, note: string,
  ) => void;
  /** Creates a nutrition value from inside the nested food form. */
  onAddField: (
    name: string, unit: string, color: string, dailyTarget: number | null,
  ) => string;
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
  /*
    Composing happens in its own window now.

    `composer.subject` is the meal being corrected, or null for a new one;
    `opens` keys that window so each open starts from the right meal. It used
    to unfold inside this list, which pushed the meals it was about down the
    screen and left you typing in a form with no edges.
  */
  const [composer, setComposer] = useState<{
    subject: Meal | null; open: boolean; opens: number;
  }>({ subject: null, open: false, opens: 0 });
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


  const totals: Record<string, number> = {};
  for (const meal of meals) {
    for (const [fieldId, value] of Object.entries(meal.values)) {
      totals[fieldId] = (totals[fieldId] ?? 0) + value;
    }
  }

  const beginAdd = () =>
    setComposer((current) => ({ subject: null, open: true, opens: current.opens + 1 }));

  /**
   * Reopens a logged meal for correction.
   *
   * Its portions come back with it, because the meal kept the items it was
   * built from. Before that it could only be reopened as four numbers, which
   * meant fixing "a bit more rice" was impossible without redoing the sum by
   * hand. Typed values are loaded too — a hand-corrected figure has to survive
   * being reopened.
   */
  const beginEdit = (meal: Meal) =>
    setComposer((current) => ({ subject: meal, open: true, opens: current.opens + 1 }));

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
          {meals.length === 0 ? (
            <EmptyState
              title="Nothing logged yet"
              hint="Add what you ate and the totals add themselves up."
            />
          ) : (
            meals.map((meal) => (
              <View key={meal.id} style={styles.meal}>
                <View style={styles.mealHead}>
                  <Text style={styles.mealName} numberOfLines={1}>{meal.name}</Text>
                  <Pressable
                    onPress={() => beginEdit(meal)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${meal.name}`}
                  >
                    <PencilSimpleIcon size={15} color={colors.accent} />
                  </Pressable>
                  <Pressable
                    onPress={() => onRemove(meal.id)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${meal.name}`}
                  >
                    <TrashIcon size={15} color={colors.warm} />
                  </Pressable>
                </View>
                {meal.description ? (
                  <Text style={styles.mealDescription} numberOfLines={2}>
                    {meal.description}
                  </Text>
                ) : null}
                <Text style={styles.mealValues}>
                  {fields
                    .filter((field) => meal.values[field.id] !== undefined)
                    .map((field) => `${meal.values[field.id]} ${field.unit}`)
                    .join('  ·  ')}
                </Text>
              </View>
            ))
          )}

          <Pressable
            style={styles.addMeal}
            onPress={beginAdd}
            accessibilityRole="button"
          >
            <PlusIcon size={14} color={colors.accent} />
            <Text style={styles.addMealLabel}>Add a meal</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>

    {/*
      One window at a time. Both of these are Modals, and React Native does
      not reliably support two mounted at once, so the composer hides while
      the food form is up rather than unmounting — the half-typed meal waits
      underneath.
    */}
    <MealEntrySheet
      key={`meal-entry-${composer.opens}`}
      visible={composer.open && !addingFood}
      meal={composer.subject}
      fields={fields}
      foods={orderedFoods}
      savedMeals={orderedSavedMeals}
      onClose={() => setComposer((current) => ({ ...current, open: false }))}
      onSave={(mealName, mealDescription, mealValues, mealItems) => {
        if (composer.subject) {
          onUpdate(composer.subject.id, mealName, mealDescription, mealValues, mealItems);
        } else {
          onAdd(mealName, mealDescription, mealValues, mealItems);
        }
        setComposer((current) => ({ ...current, open: false }));
      }}
      onSaveRecipe={onSaveRecipe}
      onAddFood={() => { setFoodFormOpens((n) => n + 1); setAddingFood(true); }}
      onAddField={onAddField}
    />

    <FoodFormSheet
      key={`meal-food-${foodFormOpens}`}
      visible={addingFood}
      food={null}
      fields={fields}
      onClose={() => setAddingFood(false)}
      onSave={(foodName, per100g, imageUri, note) => {
        onAddFood(foodName, per100g, imageUri, note);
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
  mealDescription: { ...typography.caption, color: colors.textMuted },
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
