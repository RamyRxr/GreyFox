
import { useEffect, useState } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { PencilSimpleIcon, PlusIcon, TrashIcon, XIcon } from 'phosphor-react-native';

import { Button } from './button';
import { EmptyState } from './empty-state';
import { parseNumber } from '@/lib';
import { scaleFood } from '@/features/nutrition';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, Meal, NutritionField } from '@/types';

interface Props {
  visible: boolean;
  date: string;
  fields: NutritionField[];
  meals: Meal[];
  /** The saved food library, so a portion needs only a weight. */
  foods: Food[];
  onClose: () => void;
  onAdd: (description: string, values: Record<string, number>) => void;
  onUpdate: (id: string, description: string, values: Record<string, number>) => void;
  onRemove: (id: string) => void;
}

/**
 * The day's meals.
 *
 * Nutrition used to be four numbers typed once at the end of the day, which
 * recorded the total and lost everything about it. A day is a handful of
 * meals; logging them individually means the totals are a sum rather than a
 * guess, and "what did I actually eat" stays answerable.
 *
 * The fields are whatever the user has defined — Kcal, Protein, anything
 * added later — so the form builds itself from the field list rather than
 * hardcoding macros.
 */
export function MealsSheet({
  visible, date, fields, meals, foods, onClose, onAdd, onUpdate, onRemove,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [composing, setComposing] = useState(false);
  /**
   * Foods chosen for the meal being composed, each with its own weight.
   *
   * A meal is usually several things at once — eggs *and* yoghurt *and* oats —
   * and asking for them one at a time meant three separate entries for one
   * breakfast. Weights stay strings because a half-typed number is not a
   * number.
   */
  const [portions, setPortions] = useState<{ food: Food; grams: string }[]>([]);

  useEffect(() => {
    if (!visible) return;
    setComposing(meals.length === 0);
    setEditingId(null);
    setDescription('');
    setValues({});
    setPortions([]);
  }, [visible, meals.length]);

  const totals: Record<string, number> = {};
  for (const meal of meals) {
    for (const [fieldId, value] of Object.entries(meal.values)) {
      totals[fieldId] = (totals[fieldId] ?? 0) + value;
    }
  }

  const beginAdd = () => {
    setEditingId(null);
    setDescription('');
    setValues({});
    setPortions([]);
    setComposing(true);
  };

  /**
   * Reopens an existing meal for correction.
   *
   * Its portions are not recoverable — only the resulting values were kept —
   * so the fields are loaded directly and the library starts empty. Editing a
   * meal is fixing a number, not rebuilding the plate.
   */
  const beginEdit = (meal: Meal) => {
    setEditingId(meal.id);
    setDescription(meal.description);
    setPortions([]);
    setValues(
      Object.fromEntries(
        Object.entries(meal.values).map(([id, value]) => [id, String(value)]),
      ),
    );
    setComposing(true);
  };

  /**
   * Adds or removes a food from the meal being composed.
   *
   * New portions default to 100 g because that is the figure the values are
   * stored against — the least surprising starting point, and one keystroke
   * from most real portions.
   */
  const togglePortion = (choice: Food) =>
    setPortions((current) =>
      current.some((portion) => portion.food.id === choice.id)
        ? current.filter((portion) => portion.food.id !== choice.id)
        : [...current, { food: choice, grams: '100' }],
    );

  const setGramsFor = (id: string, text: string) =>
    setPortions((current) =>
      current.map((portion) =>
        portion.food.id === id ? { ...portion, grams: text } : portion,
      ),
    );

  /** What the chosen portions add up to, recomputed as weights are typed. */
  const portionTotals: Record<string, number> = {};
  for (const portion of portions) {
    const weight = parseNumber(portion.grams);
    if (weight === null) continue;
    for (const [fieldId, value] of Object.entries(scaleFood(portion.food, weight))) {
      portionTotals[fieldId] = Math.round(((portionTotals[fieldId] ?? 0) + value) * 10) / 10;
    }
  }

  const save = () => {
    const parsed: Record<string, number> = {};
    for (const field of fields) {
      const typed = parseNumber(values[field.id] ?? '');
      // Anything typed by hand wins over the computed figure — a portion is
      // rarely exactly what the label says, and a form that overrides your
      // correction is worse than one that never helped.
      const computed = portionTotals[field.id];
      const value = typed ?? computed;
      if (value !== undefined && value !== null) parsed[field.id] = value;
    }
    const fromFoods = portions
      .map((portion) => `${portion.food.name} ${parseNumber(portion.grams) ?? 0} g`)
      .join(', ');
    const label = description.trim() || fromFoods || 'Meal';
    if (editingId) onUpdate(editingId, label, parsed);
    else onAdd(label, parsed);
    setComposing(false);
    setEditingId(null);
    setDescription('');
    setValues({});
    setPortions([]);
  };

  const canSave =
    portions.length > 0 ||
    description.trim().length > 0 ||
    fields.some((field) => parseNumber(values[field.id] ?? '') !== null);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheet}>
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
          keyboardDismissMode="on-drag"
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
                The library first: most meals are several saved things at once,
                so foods multi-select and each carries its own weight. The
                running total underneath is what you are about to log.
              */}
              {foods.length > 0 ? (
                <View style={styles.libraryWrap}>
                  <Text style={styles.libraryLabel}>FROM YOUR LIBRARY</Text>
                  <View style={styles.library}>
                    {foods.map((item) => {
                      const on = portions.some((portion) => portion.food.id === item.id);
                      return (
                        <Pressable
                          key={item.id}
                          style={[styles.foodChip, on && styles.foodChipOn]}
                          onPress={() => togglePortion(item)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                        >
                          <Text style={[styles.foodChipLabel, on && { color: colors.accent }]}>
                            {item.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {portions.map((portion) => (
                    <View key={portion.food.id} style={styles.portion}>
                      <Text style={styles.portionName} numberOfLines={1}>
                        {portion.food.name}
                      </Text>

                      {/*
                        A compact stepper rather than a wide text field: weights
                        are short numbers and usually a nudge from the default,
                        so the buttons do most of the work and the box only has
                        to hold three digits.
                      */}
                      <View style={styles.stepper}>
                        <Pressable
                          style={styles.stepperButton}
                          onPress={() =>
                            setGramsFor(
                              portion.food.id,
                              String(Math.max(0, (parseNumber(portion.grams) ?? 0) - 10)),
                            )
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Less ${portion.food.name}`}
                        >
                          <Text style={styles.stepperSign}>−</Text>
                        </Pressable>

                        <TextInput
                          style={styles.gramsInput}
                          value={portion.grams}
                          onChangeText={(text) => setGramsFor(portion.food.id, text)}
                          keyboardType="decimal-pad"
                          selectTextOnFocus
                          accessibilityLabel={`${portion.food.name} weight in grams`}
                        />
                        <Text style={styles.gramsUnit}>g</Text>

                        <Pressable
                          style={styles.stepperButton}
                          onPress={() =>
                            setGramsFor(
                              portion.food.id,
                              String((parseNumber(portion.grams) ?? 0) + 10),
                            )
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`More ${portion.food.name}`}
                        >
                          <Text style={styles.stepperSign}>+</Text>
                        </Pressable>
                      </View>

                      <Pressable
                        onPress={() => togglePortion(portion.food)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${portion.food.name}`}
                      >
                        <TrashIcon size={14} color={colors.textFaint} />
                      </Pressable>
                    </View>
                  ))}

                  {portions.length > 0 ? (
                    <View style={styles.runningTotals}>
                      {fields.map((field) => (
                        <View key={field.id} style={styles.runningTotal}>
                          <Text style={styles.runningValue}>
                            {Math.round(portionTotals[field.id] ?? 0)}
                          </Text>
                          <Text style={styles.runningLabel}>{field.name}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

              <TextInput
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
                    <TextInput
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

              <View style={styles.formActions}>
                <Button
                  variant="secondary"
                  label="Cancel"
                  onPress={() => { setComposing(false); setEditingId(null); }}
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
      </View>
    </Modal>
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
  form: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accent,
    gap: spacing.md,
  },
  formTitle: { ...typography.cardLabel, color: colors.accent },
  libraryWrap: { gap: spacing.sm },
  libraryLabel: { ...typography.caption, fontSize: 9.5, color: colors.textMuted },
  library: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  foodChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  foodChipOn: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  foodChipLabel: { fontSize: 12.5, color: colors.textSecondary },
  portion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  portionName: { flex: 1, ...typography.label, color: colors.text },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
    paddingHorizontal: 3,
  },
  stepperButton: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  stepperSign: { fontSize: 16, fontWeight: '600', color: colors.accent },
  gramsInput: {
    width: 46,
    textAlign: 'center',
    ...typography.value,
    fontWeight: '600',
    color: colors.text,
    paddingVertical: 5,
    fontVariant: ['tabular-nums'],
  },
  gramsUnit: { ...typography.caption, fontSize: 10, color: colors.textMuted, marginRight: 2 },
  runningTotals: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  runningTotal: { flex: 1, alignItems: 'center', gap: 1 },
  runningValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  runningLabel: { ...typography.caption, fontSize: 9.5, color: colors.textMuted },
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
  formActions: { flexDirection: 'row', gap: spacing.sm },
  formButton: { flex: 1 },
  disabled: { opacity: 0.4 },
});
