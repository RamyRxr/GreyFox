
import { useEffect, useState } from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { PencilSimpleIcon, PlusIcon, TrashIcon, XIcon } from 'phosphor-react-native';

import { Button } from './button';
import { EmptyState } from './empty-state';
import { parseNumber } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { Meal, NutritionField } from '@/types';

interface Props {
  visible: boolean;
  date: string;
  fields: NutritionField[];
  meals: Meal[];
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
  visible, date, fields, meals, onClose, onAdd, onUpdate, onRemove,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [composing, setComposing] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setComposing(meals.length === 0);
    setEditingId(null);
    setDescription('');
    setValues({});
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
    setComposing(true);
  };

  const beginEdit = (meal: Meal) => {
    setEditingId(meal.id);
    setDescription(meal.description);
    setValues(
      Object.fromEntries(
        Object.entries(meal.values).map(([id, value]) => [id, String(value)]),
      ),
    );
    setComposing(true);
  };

  const save = () => {
    const parsed: Record<string, number> = {};
    for (const field of fields) {
      const value = parseNumber(values[field.id] ?? '');
      if (value !== null) parsed[field.id] = value;
    }
    const label = description.trim() || 'Meal';
    if (editingId) onUpdate(editingId, label, parsed);
    else onAdd(label, parsed);
    setComposing(false);
    setEditingId(null);
    setDescription('');
    setValues({});
  };

  const canSave =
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
                      placeholder="—"
                      placeholderTextColor={colors.textFaint}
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
