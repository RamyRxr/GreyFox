import { StyleSheet, Text, View } from 'react-native';

import { SheetFrame } from './sheet-frame';
import { totalsForItems } from '@/features/nutrition';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, NutritionField, SavedMeal } from '@/types';

interface Props {
  /**
   * Separate from `meal` on purpose.
   *
   * Closing used to mean setting the subject to null, which emptied the sheet
   * in the same render that started its slide-out — so the animation played
   * over a blank screen with a blank title. The subject now outlives the
   * dismissal and only changes on the next open.
   */
  visible: boolean;
  meal: SavedMeal | null;
  foods: Food[];
  fields: NutritionField[];
  onClose: () => void;
}

/**
 * A meal, opened up: what it adds up to, then what it is made of.
 *
 * The totals come first because that is the question asked of a recipe, and
 * they are **computed here, never stored** — correcting the values on Oats has
 * to correct every breakfast containing oats, and a stored total would quietly
 * keep whatever was true the day it was written.
 *
 * A field only appears if some food in the meal actually carries it. That is
 * how a food with an extra value nothing else has — sodium, say — still shows
 * up: it contributes to the total for its own field, and that field earns a
 * row because the sum is not empty.
 */
export function MealDetailSheet({ visible, meal, foods, fields, onClose }: Props) {
  const totals = meal ? totalsForItems(meal.items, foods) : {};
  const present = fields.filter((field) => totals[field.id] !== undefined);

  return (
    <SheetFrame
      visible={visible}
      title={meal?.name ?? ''}
      subtitle={meal ? `${meal.items.length} ingredient${meal.items.length === 1 ? '' : 's'}` : undefined}
      onClose={onClose}
    >
      {meal ? (
        <>
          <Text style={styles.section}>WHAT IT ADDS UP TO</Text>
          {present.length === 0 ? (
            <Text style={styles.empty}>
              None of these foods carry values yet.
            </Text>
          ) : (
            <View style={styles.card}>
              {present.map((field, index) => (
                <View key={field.id} style={[styles.row, index > 0 && styles.rowDivided]}>
                  <View style={[styles.dot, { backgroundColor: field.color }]} />
                  <Text style={styles.name}>{field.name}</Text>
                  <Text style={styles.value}>
                    {Math.round(totals[field.id]).toLocaleString()}
                  </Text>
                  <Text style={styles.unit}>{field.unit}</Text>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.section}>WHAT IS IN IT</Text>
          {meal.items.map((item) => {
            const food = foods.find((candidate) => candidate.id === item.foodId);
            // A food deleted from the library leaves a visible gap rather than
            // silently shrinking the recipe.
            if (!food) {
              return (
                <View key={item.foodId} style={styles.card}>
                  <View style={styles.row}>
                    <Text style={styles.missing}>Removed food · {item.grams} g</Text>
                  </View>
                </View>
              );
            }

            // This one food at this one weight, scaled the same way the meal
            // total was — one code path, so the parts always sum to the whole.
            const scaled = totalsForItems([item], foods);
            const carried = fields.filter((field) => scaled[field.id] !== undefined);

            return (
              <View key={item.foodId} style={styles.card}>
                <View style={styles.foodHead}>
                  <Text style={styles.foodName}>{food.name}</Text>
                  <Text style={styles.grams}>{item.grams} g</Text>
                </View>
                {carried.length > 0 ? (
                  <View style={styles.foodValues}>
                    {carried.map((field) => (
                      <View key={field.id} style={styles.pill}>
                        <View style={[styles.pillDot, { backgroundColor: field.color }]} />
                        <Text style={styles.pillText}>
                          {Math.round(scaled[field.id]).toLocaleString()} {field.unit}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}

          <Text style={styles.note}>
            A meal stores its foods and weights, never its totals. Correcting a
            food corrects every meal that contains it.
          </Text>
        </>
      ) : null}
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  section: {
    ...typography.caption,
    fontSize: 9.5,
    letterSpacing: 0.6,
    color: colors.textMuted,
    paddingTop: spacing.md,
    paddingLeft: 2,
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowDivided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  dot: { width: 9, height: 9, borderRadius: 5 },
  name: { flex: 1, ...typography.row, color: colors.text },
  value: { ...typography.value, color: colors.text, fontVariant: ['tabular-nums'] },
  unit: { ...typography.caption, color: colors.textMuted, minWidth: 26 },
  foodHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  foodName: { flex: 1, ...typography.row, fontWeight: '500', color: colors.text },
  grams: {
    ...typography.label,
    fontWeight: '600',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  foodValues: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 9,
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
  missing: { ...typography.caption, color: colors.textFaint, fontStyle: 'italic' },
  empty: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  note: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingTop: spacing.md,
  },
});
