import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BowlFoodIcon, ForkKnifeIcon, PencilSimpleIcon } from 'phosphor-react-native';

import { DetailHero } from '../layout/detail-hero';
import { SectionDivider } from '../layout/section-divider';
import { SheetFrame } from '../layout/sheet-frame';
import { totalsForItems } from '@/features/nutrition';
import { plural } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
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
  /** Opens the meal form. Reading and changing are different intentions. */
  onEdit: () => void;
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
export function MealDetailSheet({
  visible, meal, foods, fields, onClose, onEdit,
}: Props) {
  const styles = useStyles();

  const totals = meal ? totalsForItems(meal.items, foods) : {};
  const present = fields.filter((field) => totals[field.id] !== undefined);

  return (
    <SheetFrame
      visible={visible}
      // The name is a hero in the body, not chrome. See `DetailHero`.
      title="Meal"
      subtitle="Saved recipe"
      onClose={onClose}
      action={
        <Pressable
          onPress={onEdit}
          style={styles.headAction}
          accessibilityRole="button"
          accessibilityLabel={meal ? `Edit ${meal.name}` : 'Edit meal'}
        >
          <PencilSimpleIcon size={17} color={colors.accent} />
        </Pressable>
      }
    >
      {meal ? (
        <>
          <DetailHero
            name={meal.name}
            meta={`${meal.items.length} ${plural(meal.items.length, 'ingredient')}`}
          />

          <SectionDivider
            label="What it adds up to"
            icon={<BowlFoodIcon size={13} color={colors.textSecondary} />}
          />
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

          <SectionDivider
            label="What is in it"
            icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
            value={String(meal.items.length)}
          />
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

const useStyles = makeStyles((t) => ({
  headAction: {
    width: 40,
    height: 40,
    borderRadius: t.radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.surface,
  },
  card: {
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
  },
  rowDivided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.divider },
  dot: { width: 9, height: 9, borderRadius: 5 },
  name: { flex: 1, ...typography.row, color: t.colors.text },
  value: { ...typography.value, color: t.colors.text, fontVariant: ['tabular-nums'] },
  unit: { ...typography.caption, color: t.colors.textMuted, minWidth: 26 },
  foodHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.md,
  },
  foodName: { flex: 1, ...typography.row, fontWeight: '500', color: t.colors.text },
  grams: {
    ...typography.label,
    fontWeight: '600',
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  foodValues: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  missing: { ...typography.caption, color: t.colors.textFaint, fontStyle: 'italic' },
  empty: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingVertical: t.spacing.lg,
  },
  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingTop: t.spacing.md,
  },
}));
