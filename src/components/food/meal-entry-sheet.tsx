import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  BookmarkSimpleIcon, ForkKnifeIcon, PlusIcon, SparkleIcon, XIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { NUTRITION_UNITS } from '../ui/add-field-dialog';
import { PortionEditor, toItems, toPortions, type Portion } from './portion-editor';
import { SectionDivider } from '../layout/section-divider';
import { TextField } from '../ui/text-field';
import { parseNumber } from '@/lib';
import { totalsForItems } from '@/features/nutrition';
import { categoryColors, colors, layout, radius, spacing, typography } from '@/theme';
import type { Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';

interface Props {
  visible: boolean;
  /** Null while adding, the meal being corrected while editing. */
  meal: Meal | null;
  fields: NutritionField[];
  foods: Food[];
  /** Recipes, usable in one tap. Favourites first. */
  savedMeals: SavedMeal[];
  onClose: () => void;
  onSave: (name: string, description: string, items: MealItem[]) => void;
  /** Saves what is composed here as a reusable recipe. */
  onSaveRecipe: (name: string, items: MealItem[]) => void;
  /** Opens the food form, from the end of the chip row. */
  onAddFood: () => void;
  /** Creates a nutrition value without leaving this window. */
  onAddField: (
    name: string, unit: string, color: string, dailyTarget: number | null,
  ) => string;
}

/**
 * Logging one meal — a window, not a panel.
 *
 * It used to unfold inside the meals list, which pushed the meals it was
 * about down the screen and left you composing in a form with no edges. A
 * meal is a task with a beginning and an end; it gets its own surface and a
 * Save that closes it.
 *
 * **A name and a description, not one field doing both.** The name is how you
 * recognise it in the list; the description is what was actually in it. One
 * field meant every logged meal was titled with its own ingredient list.
 */
export function MealEntrySheet({
  visible, meal, fields, foods, savedMeals,
  onClose, onSave, onSaveRecipe, onAddFood, onAddField,
}: Props) {
  /*
    Seeded on mount. The caller keys this window on what is being logged, so
    each open is a fresh one — see the same note on `FoodFormSheet`.
  */
  const [name, setName] = useState(meal?.name ?? '');
  const [description, setDescription] = useState(meal?.description ?? '');
  const [portions, setPortions] = useState<Portion[]>(() =>
    meal ? toPortions(meal.items) : [],
  );
  const [values, setValues] = useState<Record<string, string>>(() =>
    meal
      ? Object.fromEntries(
          Object.entries(meal.values).map(([id, value]) => [id, String(value)]),
        )
      : {},
  );

  const [addingField, setAddingField] = useState(false);

  const [fieldName, setFieldName] = useState('');
  const [fieldUnit, setFieldUnit] = useState<string>('g');
  const [fieldTarget, setFieldTarget] = useState('');

  /**
   * Loads a saved recipe into the form.
   *
   * Its items are copied in, not referenced: what gets logged is a record of
   * this day, and editing the recipe next month must not rewrite it. Only an
   * empty name is filled, so choosing a second recipe cannot quietly rename a
   * meal you have already described.
   *
   * Named `apply`, not `use` — the React Compiler treats a `use*` function
   * called from an onPress as an illegal hook call, and once crashed this very
   * sheet for it.
   */
  const applySavedMeal = (saved: SavedMeal) => {
    setPortions(toPortions(saved.items));
    setName((current) => (current.trim().length > 0 ? current : saved.name));
    setValues({});
  };

  const items = toItems(portions);
  const portionTotals = totalsForItems(items, foods);
  /*
    Only the values this meal's foods actually carry.

    Listing every field in the app put a column of dashes under a meal of oats
    for sodium, water and everything else it has nothing to say about. A field
    appears when something in the meal contributes to it — which is also what
    makes "New value" meaningful: it adds a field to the library, and the
    moment a food carries it, it shows up here on its own.
  */
  const shown = fields.filter((field) => (portionTotals[field.id] ?? 0) > 0);

  const commitField = () => {
    const trimmed = fieldName.trim();
    if (trimmed.length === 0) return;
    onAddField(
      trimmed,
      fieldUnit,
      categoryColors[fields.length % categoryColors.length],
      parseNumber(fieldTarget),
    );
    setFieldName('');
    setFieldUnit('g');
    setFieldTarget('');
    setAddingField(false);
  };

  /*
    A meal is saved as its foods. Nothing else.

    This used to assemble a `values` map, letting a hand-typed figure beat the
    computed one. That is gone: a meal's totals *are* the sum of what is in it,
    so correcting a food corrects every meal containing it. A value with no
    food behind it is a different record — "Add a value" on the meals screen,
    which writes to `nutrition_entries`.

    An unnamed meal takes the names of its foods, which is nearly always what
    you would have typed anyway.
  */
  const save = () => {
    const fromFoods = items
      .map((item) => foods.find((food) => food.id === item.foodId)?.name)
      .filter(Boolean)
      .join(', ');
    onSave(name.trim() || fromFoods || 'Meal', description.trim(), items);
  };

  const canSave =
    name.trim().length > 0 || portions.length > 0
    || fields.some((field) => parseNumber(values[field.id] ?? '') !== null);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/*
          A medium window: wide margins, capped at most of the screen. Tapping
          the backdrop does not dismiss it — there is typing in here, and a
          mistimed tap should not throw it away. The X does that.
        */}
        <View style={styles.sheet}>
          <View style={styles.head}>
            <View style={styles.headText}>
              <Text style={styles.title}>{meal ? 'Edit meal' : 'New meal'}</Text>
              <Text style={styles.subtitle}>What you ate, and what was in it</Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <XIcon size={16} color={colors.neutral300} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
            showsVerticalScrollIndicator={false}
          >
            {/*
              A title and a subtitle, not two form fields.

              These used to be labelled boxes stacked in a panel, which made
              naming a meal feel like filling in a record. It is not — it is
              writing a heading. So the name takes the weight it will be read
              at in the list, the description sits under it in the voice of a
              caption, and neither is boxed: a border around a title says
              "enter data here" when the placeholder has already said it.

              The name is also optional. Leave it and the foods name it
              themselves, which is nearly always what you would have typed.
            */}
            <View style={styles.titleBlock}>
              <TextField
                style={styles.titleInput}
                value={name}
                onChangeText={setName}
                placeholder="Usual breakfast"
                placeholderTextColor={colors.textFaint}
                accessibilityLabel="Meal name"
              />
              <TextField
                style={styles.subtitleInput}
                value={description}
                onChangeText={setDescription}
                placeholder="Add a note — what was in it, where it was from"
                placeholderTextColor={colors.textFaint}
                multiline
                accessibilityLabel="What was in it"
              />
            </View>

            {savedMeals.length > 0 ? (
              <View style={styles.section}>
                <SectionDivider
                  label="Start from a recipe"
                  icon={<SparkleIcon size={13} color={colors.textSecondary} />}
                />
                <View style={styles.savedRow}>
                  {savedMeals.map((saved) => (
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

            {/*
              Always shown, never gated on the library having something in it.

              This used to be wrapped in `foods.length > 0`, which hid the
              editor *and the "New food" button inside it* on a fresh install —
              so the one screen that can add your first food was unreachable
              until you already had one. `PortionEditor` renders that button
              from `onAddFood` alone, so an empty library simply shows the way
              out of being empty.
            */}
            <View style={styles.section}>
              <SectionDivider
                label="What is in it"
                icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
              />
              <PortionEditor
                foods={foods}
                fields={fields}
                portions={portions}
                onChange={setPortions}
                totals={portionTotals}
                onAddFood={onAddFood}
                showTotals={false}
              />
            </View>

            <View style={styles.section}>
              <View style={styles.labelRow}>
                <SectionDivider
                  label="What it comes to"
                  icon={<SparkleIcon size={13} color={colors.textSecondary} />}
                />
                {addingField ? null : (
                  <Pressable
                    style={styles.newValue}
                    onPress={() => setAddingField(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Add a new value"
                  >
                    <PlusIcon size={11} color={colors.accent} />
                    <Text style={styles.newValueLabel}>New value</Text>
                  </Pressable>
                )}
              </View>

              {addingField ? (
                <View style={styles.newField}>
                  <View style={styles.pairRow}>
                    <View style={[styles.inputBox, styles.grow]}>
                      <TextField
                        style={styles.input}
                        value={fieldName}
                        onChangeText={setFieldName}
                        placeholder="Fibre, Sodium…"
                        placeholderTextColor={colors.textFaint}
                        accessibilityLabel="New value name"
                      />
                    </View>
                    <View style={[styles.inputBox, styles.targetBox]}>
                      <TextField
                        style={[styles.input, styles.numeric]}
                        value={fieldTarget}
                        onChangeText={setFieldTarget}
                        placeholder="—"
                        placeholderTextColor={colors.textFaint}
                        keyboardType="decimal-pad"
                        accessibilityLabel="Daily target for the new value"
                      />
                      <Text style={styles.unit}>{fieldUnit}</Text>
                    </View>
                  </View>

                  <View style={styles.units}>
                    {NUTRITION_UNITS.map((option) => {
                      const selected = option === fieldUnit;
                      return (
                        <Pressable
                          key={option}
                          style={[styles.unitChip, selected && styles.unitChipOn]}
                          onPress={() => setFieldUnit(option)}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Measure in ${option}`}
                        >
                          <Text style={[styles.unitLabel, selected && styles.unitLabelOn]}>
                            {option}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.newFieldActions}>
                    <Button
                      variant="secondary"
                      label="Cancel"
                      onPress={() => setAddingField(false)}
                      style={styles.action}
                    />
                    <Button
                      label="Create"
                      onPress={commitField}
                      style={[
                        styles.action,
                        fieldName.trim().length === 0 && styles.disabled,
                      ]}
                    />
                  </View>
                </View>
              ) : null}

              {/*
                What this meal comes to — read, not typed.

                These used to be editable boxes with the computed figure as a
                placeholder, so a meal's totals looked like something you enter.
                They are not: a meal's totals *are* the sum of its foods, which
                is why correcting a food corrects every meal containing it. The
                number moves when the weights above move, and nowhere else.

                A value with nothing behind it is a different record — "Add a
                value" on the meals screen, which logs against the day itself.
              */}
              {shown.length > 0 ? (
                <View style={styles.totalsCard}>
                  {shown.map((field) => (
                    <View key={field.id} style={styles.totalsColumn}>
                      <Text style={styles.totalsValue}>
                        {Math.round((portionTotals[field.id] ?? 0) * 10) / 10}
                      </Text>
                      <View style={[styles.totalsRule, { backgroundColor: field.color }]} />
                      <Text style={styles.totalsName} numberOfLines={1}>{field.name}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.totalsEmpty}>
                  Add a food above and its values appear here.
                </Text>
              )}
            </View>

            {items.length > 0 ? (
              <Pressable
                style={styles.saveRecipe}
                onPress={() => onSaveRecipe(name.trim() || 'Saved meal', items)}
                accessibilityRole="button"
              >
                <BookmarkSimpleIcon size={13} color={colors.accent} />
                <Text style={styles.saveRecipeLabel}>Save this as a meal</Text>
              </Pressable>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Button
              variant="secondary"
              label="Cancel"
              onPress={onClose}
              style={styles.action}
            />
            <Button
              label={meal ? 'Save meal' : 'Add meal'}
              onPress={() => canSave && save()}
              style={[styles.action, !canSave && styles.disabled]}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    // Wider margins than a dialog: full-bleed fields inside a window with 10pt
    // of air read as a form pressed against the glass.
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  sheet: {
    maxHeight: '100%',
    // Capped so the fields do not stretch across a tablet.
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
    borderRadius: radius.xl,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  headText: { flex: 1, gap: 1 },
  title: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  close: {
    width: 36, height: 36, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  body: { flexGrow: 0 },
  bodyContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  /*
    The title block. No borders, because a border around a heading tells you to
    enter data into something the placeholder has already explained.
  */
  titleBlock: { gap: 2, paddingHorizontal: spacing.xs },
  titleInput: {
    ...typography.row,
    fontSize: 19,
    fontWeight: '600',
    color: colors.text,
    paddingVertical: spacing.xs,
  },
  subtitleInput: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
    paddingVertical: 2,
  },
  /* A chapter break and its contents — the panel's replacement. */
  section: { gap: spacing.sm },
  panel: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  label: {
    ...typography.caption,
    fontSize: 12,
    letterSpacing: 0.7,
    color: colors.textMuted,
    paddingLeft: 1,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  savedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  savedChipLabel: { fontSize: 12.5, fontWeight: '500', color: colors.accent },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  /* One height for every field on the form. See `layout.fieldHeight`. */
  input: {
    flex: 1,
    ...typography.row,
    fontSize: 15.5,
    color: colors.text,
    height: layout.fieldHeight,
  },
  multiline: { height: 96, textAlignVertical: 'top', paddingTop: 14 },
  numeric: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  pairRow: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
  targetBox: { width: 104 },
  /*
    The day-total table, at meal scale.

    Columns rather than boxed chips, each value over a rule in its own colour —
    boxing every figure made eight values read as eight separate things instead
    of one reading. Matches the day total on the meals screen deliberately: the
    same shape means the same kind of number.
  */
  totalsCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  totalsColumn: { gap: 4, minWidth: 54 },
  totalsValue: { ...typography.row, color: colors.text, fontWeight: '600' },
  totalsRule: { height: 2, borderRadius: 1 },
  totalsName: { ...typography.caption, fontSize: 11, color: colors.textFaint },
  totalsEmpty: { ...typography.caption, fontSize: 12, color: colors.textFaint },
  newValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '66',
  },
  newValueLabel: { fontSize: 12, fontWeight: '600', color: colors.accent },
  newField: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  newFieldActions: { flexDirection: 'row', gap: spacing.sm },
  units: { flexDirection: 'row', gap: 6 },
  unitChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  unitChipOn: { backgroundColor: colors.accentMuted, borderColor: colors.accent },
  unitLabel: { ...typography.label, fontWeight: '600', color: colors.textSecondary },
  unitLabelOn: { color: colors.accent },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  dot: { width: 9, height: 9, borderRadius: 5 },
  valueName: { flex: 1, ...typography.row, color: colors.text },
  valueBox: {
    width: 84,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  valueInput: { height: 46 },
  unit: { ...typography.caption, fontSize: 12, color: colors.textMuted, width: 28 },
  saveRecipe: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
  },
  saveRecipeLabel: { ...typography.label, color: colors.accent },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
});
