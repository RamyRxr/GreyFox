import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from './button';
import { PortionEditor, toItems, toPortions, type Portion } from './portion-editor';
import { SheetFrame } from './sheet-frame';
import { totalsForItems } from '@/features/nutrition';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, MealItem, NutritionField, SavedMeal } from '@/types';

interface Props {
  visible: boolean;
  /** Null while adding, the meal being changed while editing. */
  meal: SavedMeal | null;
  foods: Food[];
  fields: NutritionField[];
  onClose: () => void;
  onSave: (name: string, items: MealItem[]) => void;
}

/**
 * Add or edit a saved meal: a name, and foods with their weights.
 *
 * **Foods are chosen, never created here.** A meal is an arrangement of things
 * that already exist, and offering "new food" mid-recipe invites a half-filled
 * ingredient saved just to get past this screen. The library is managed one
 * section up; this picks from it.
 *
 * The running totals are computed from the current draft on every render, so
 * the numbers move as weights are nudged rather than appearing only on save.
 */
export function MealFormSheet({
  visible, meal, foods, fields, onClose, onSave,
}: Props) {
  /*
    Opened once, per meal — the caller keys this sheet on what is being edited,
    so a fresh mount does the work a reset effect otherwise would. See the same
    note on `FoodFormSheet`.
  */
  const [name, setName] = useState(meal?.name ?? '');
  const [portions, setPortions] = useState<Portion[]>(() =>
    meal ? toPortions(meal.items) : [],
  );

  const items = toItems(portions);
  const totals = totalsForItems(items, foods);
  const present = fields.filter((field) => totals[field.id] !== undefined);

  const save = () => {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      Alert.alert('Name required', 'Give the meal a name before saving.');
      return;
    }
    if (items.length === 0) {
      Alert.alert('Nothing in it', 'Add at least one food and its weight.');
      return;
    }
    onSave(trimmed, items);
  };

  return (
    <SheetFrame
      visible={visible}
      title={meal ? 'Edit meal' : 'New meal'}
      subtitle="Foods and weights"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" label="Cancel" onPress={onClose} style={styles.action} />
          <Button label={meal ? 'Save' : 'Add meal'} onPress={save} style={styles.action} />
        </>
      }
    >
      <View style={styles.nameBox}>
        <TextInput
          style={styles.nameInput}
          value={name}
          onChangeText={setName}
          placeholder="Usual breakfast"
          placeholderTextColor={colors.textFaint}
          accessibilityLabel="Meal name"
        />
      </View>

      {present.length > 0 ? (
        <View style={styles.totals}>
          {present.map((field) => (
            <View key={field.id} style={styles.pill}>
              <View style={[styles.pillDot, { backgroundColor: field.color }]} />
              <Text style={styles.pillText}>
                {Math.round(totals[field.id]).toLocaleString()} {field.unit}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.card}>
        <PortionEditor
          foods={foods}
          fields={fields}
          portions={portions}
          onChange={setPortions}
          totals={totals}
          label="WHAT IS IN IT"
        />
      </View>

      <Text style={styles.note}>
        A meal stores its foods and weights, never its totals. Correcting a food
        corrects every meal that contains it.
      </Text>
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  nameBox: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  nameInput: { ...typography.row, color: colors.text, paddingVertical: 12 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    paddingVertical: spacing.sm,
  },
  note: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingTop: spacing.sm,
  },
  action: { flex: 1 },
});
