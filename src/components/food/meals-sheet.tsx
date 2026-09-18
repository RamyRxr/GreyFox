import { useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import {
  BowlFoodIcon, CheckIcon, ForkKnifeIcon, PencilSimpleIcon, PlusIcon, TrashIcon, XIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { FoodFormSheet } from './food-form-sheet';
import { EmptyState } from '../ui/empty-state';
import { MealEntrySheet } from './meal-entry-sheet';
import { SectionDivider } from '../layout/section-divider';
import { UnitInput } from '../ui/unit-input';
import { usePinFirst } from '@/features/pins';
import { parseNumber } from '@/lib';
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
  onAdd: (name: string, description: string, items: MealItem[]) => void;
  onUpdate: (id: string, name: string, description: string, items: MealItem[]) => void;
  /** Logs a value against the day itself, with no meal behind it. */
  onAddValue: (fieldId: string, amount: number) => void;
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
  onClose, onAdd, onUpdate, onAddValue, onRemove, onSaveRecipe, onAddFood, onAddField,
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
  /*
    Logging one value on its own, without a meal behind it.

    An inline panel rather than a third window. Two of the three surfaces here
    are already `Modal`s and the file's own note explains why a third would
    fight them on Android — and this is two controls and a button, which does
    not need a window of its own anyway.
  */
  const [valueEntry, setValueEntry] = useState<{
    open: boolean; fieldId: string | null; amount: string;
  }>({ open: false, fieldId: null, amount: '' });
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

  const valueField = fields.find((field) => field.id === valueEntry.fieldId) ?? null;
  const valueAmount = parseNumber(valueEntry.amount);
  const canSaveValue = valueField !== null && valueAmount !== null;

  /**
   * Logs a value against the day, with nothing pretending to be a meal.
   *
   * This used to fabricate a meal named after the field with no ingredients in
   * it, on the reasoning that one kind of record keeps the sums honest. It did
   * the opposite: a meal whose numbers came from nowhere is exactly what made
   * a meal's totals look like something you type rather than something the
   * food adds up to.
   *
   * `nutrition_entries` is where these belong and always was — the day's total
   * is its meals *plus* these, which is what the data model said before either
   * half was built.
   */
  const saveValue = () => {
    if (!valueField || valueAmount === null) return;
    onAddValue(valueField.id, valueAmount);
    setValueEntry({ open: false, fieldId: null, amount: '' });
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
        {/*
          The date leads and the title follows, the way every page header in
          the app is built. It used to be a centred title with the date under
          it in the middle of the bar, which gave a sheet about one day a
          heading that said neither which day nor what you could do to it.
        */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.kicker}>{date.toUpperCase()}</Text>
            <Text style={styles.title}>What you ate</Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <XIcon size={17} color={colors.neutral300} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listBody}
          keyboardShouldPersistTaps="handled"
          // Not `on-drag` — see SheetFrame for why that flickers while typing.
          keyboardDismissMode="none"
        >
          <SectionDivider
            label="Day total"
            icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
          />

          {/*
            A table: the names across the top, each day's sum underneath its
            own name, separated by a rule in that value's colour.

            Boxed chips put a border around every figure, which made eight
            values read as eight separate things rather than as one day's
            reading. A shared header line is what says "these are columns of
            the same table" — and putting the colour in the rule keeps the tie
            back to the same value's cell on Today without spending a border
            on it.

            Four to a row rather than one long line: at eight values a single
            row gives each column about a dozen points, which is narrower than
            the word "Protein".
          */}
          <View style={styles.totals}>
            {fields.map((field) => (
              <View key={field.id} style={styles.totalColumn}>
                <Text style={styles.totalName} numberOfLines={1}>{field.name}</Text>
                <View style={[styles.totalRule, { backgroundColor: field.color }]} />
                <Text style={styles.totalValue} numberOfLines={1}>
                  {Math.round(totals[field.id] ?? 0).toLocaleString()}
                  <Text style={styles.totalUnit}> {field.unit}</Text>
                </Text>
              </View>
            ))}
          </View>

          <SectionDivider
            label="Logged"
            icon={<BowlFoodIcon size={13} color={colors.textSecondary} />}
            value={meals.length > 0 ? String(meals.length) : undefined}
          />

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

          {/*
            Two ways in, because they are genuinely different jobs. A meal is
            built from foods and weights and carries several values at once; a
            value is one number you know — the protein in a shake — with no
            plate behind it. Forcing the second through the meal composer meant
            inventing a meal that was never eaten.
          */}
          <View style={styles.addRow}>
            <Pressable
              style={styles.addButton}
              onPress={beginAdd}
              accessibilityRole="button"
            >
              <PlusIcon size={14} color={colors.accent} />
              <Text style={styles.addLabel}>Add a meal</Text>
            </Pressable>

            <Pressable
              style={styles.addButton}
              onPress={() =>
                setValueEntry((current) => ({ ...current, open: !current.open }))
              }
              accessibilityRole="button"
              accessibilityState={{ expanded: valueEntry.open }}
            >
              <PlusIcon size={14} color={colors.accent} />
              <Text style={styles.addLabel}>Add a value</Text>
            </Pressable>
          </View>

          {valueEntry.open ? (
            <View style={styles.valuePanel}>
              <Text style={styles.valueTitle}>Which value?</Text>

              <View style={styles.chips}>
                {fields.map((field) => {
                  const picked = field.id === valueEntry.fieldId;
                  return (
                    <Pressable
                      key={field.id}
                      style={[
                        styles.chip,
                        picked && { borderColor: field.color, backgroundColor: colors.inset },
                      ]}
                      onPress={() =>
                        setValueEntry((current) => ({ ...current, fieldId: field.id }))
                      }
                      accessibilityRole="button"
                      accessibilityState={{ selected: picked }}
                      accessibilityLabel={field.name}
                    >
                      {picked ? (
                        <CheckIcon size={11} color={field.color} weight="bold" />
                      ) : (
                        <View style={[styles.chipDot, { backgroundColor: field.color }]} />
                      )}
                      <Text style={[styles.chipLabel, picked && { color: field.color }]}>
                        {field.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.valueRow}>
                <Text style={styles.valueHint}>
                  {valueField ? `How much ${valueField.name.toLowerCase()}?` : 'Pick one first'}
                </Text>
                <UnitInput
                  value={valueEntry.amount}
                  onChangeText={(text) =>
                    setValueEntry((current) => ({ ...current, amount: text }))
                  }
                  unit={valueField?.unit ?? ''}
                  digits={valueField?.unit === 'kcal' ? 4 : 3}
                  accessibilityLabel={`Amount of ${valueField?.name ?? 'the value'}`}
                />
              </View>

              <View style={styles.valueActions}>
                <Button
                  variant="secondary"
                  label="Cancel"
                  onPress={() => setValueEntry({ open: false, fieldId: null, amount: '' })}
                  style={styles.valueAction}
                />
                <Button
                  label="Add it"
                  onPress={saveValue}
                  style={[styles.valueAction, !canSaveValue && styles.disabled]}
                />
              </View>
            </View>
          ) : null}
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
      onSave={(mealName, mealDescription, mealItems) => {
        if (composer.subject) {
          onUpdate(composer.subject.id, mealName, mealDescription, mealItems);
        } else {
          onAdd(mealName, mealDescription, mealItems);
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
  headerText: { flex: 1, gap: 2 },
  kicker: { ...typography.kicker, color: colors.accent },
  title: { fontSize: 21, fontWeight: '700', letterSpacing: -0.4, color: colors.text },
  totals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  /* Four to a row. `flexBasis` decides the count; `flexGrow` fills a short row. */
  totalColumn: { flexGrow: 1, flexBasis: '25%', alignItems: 'center', gap: 4 },
  totalName: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  totalRule: { width: 22, height: 2, borderRadius: 1 },
  totalValue: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  totalUnit: { ...typography.caption, fontSize: 12, fontWeight: '400', color: colors.textMuted },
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
  addRow: { flexDirection: 'row', gap: spacing.sm },
  addButton: {
    flex: 1,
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
  addLabel: { ...typography.label, fontSize: 13, color: colors.accent },

  valuePanel: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  valueTitle: { ...typography.cardLabel, fontSize: 12, color: colors.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  chipLabel: { ...typography.caption, fontSize: 12, color: colors.textSecondary },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  valueHint: { flex: 1, ...typography.caption, fontSize: 12, color: colors.textMuted },
  valueActions: { flexDirection: 'row', gap: spacing.sm },
  valueAction: { flex: 1 },
  disabled: { opacity: 0.4 },
});
