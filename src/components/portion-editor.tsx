import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { TrashIcon } from 'phosphor-react-native';

import { parseNumber } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, MealItem, NutritionField } from '@/types';

/**
 * A portion while it is being typed.
 *
 * `grams` is a string, not a number, because a half-typed value is not one:
 * "" and "12." both have to survive a render, and coercing early makes the
 * cursor jump and the field fight the user.
 */
export interface Portion {
  foodId: string;
  grams: string;
}

/** The weight a new portion starts at — the basis the values are stored on. */
const DEFAULT_GRAMS = 100;
/** How much one tap of the stepper moves the weight. */
const STEP = 10;

export const toPortions = (items: MealItem[]): Portion[] =>
  items.map((item) => ({ foodId: item.foodId, grams: String(item.grams) }));

export const toItems = (portions: Portion[]): MealItem[] =>
  portions
    .map((portion) => ({ foodId: portion.foodId, grams: parseNumber(portion.grams) }))
    .filter((item): item is MealItem => item.grams !== null);

interface Props {
  foods: Food[];
  fields: NutritionField[];
  portions: Portion[];
  onChange: (next: Portion[]) => void;
  /** What the chosen portions add up to, so the caller computes it once. */
  totals: Record<string, number>;
  label?: string;
}

/**
 * Pick foods, give each one a weight.
 *
 * Shared by logging a meal and writing a recipe, because they are the same
 * act — a list of foods and how much of each. Two copies of this would drift,
 * and the copy that drifts is always the one nobody is looking at.
 *
 * Foods multi-select rather than being chosen one at a time: a meal is usually
 * several things at once, and one-at-a-time turned a single breakfast into
 * three separate entries.
 */
export function PortionEditor({
  foods, fields, portions, onChange, totals, label = 'FROM YOUR LIBRARY',
}: Props) {
  const foodById = (id: string) => foods.find((food) => food.id === id);

  const toggle = (food: Food) =>
    onChange(
      portions.some((portion) => portion.foodId === food.id)
        ? portions.filter((portion) => portion.foodId !== food.id)
        : [...portions, { foodId: food.id, grams: String(DEFAULT_GRAMS) }],
    );

  const setGrams = (foodId: string, text: string) =>
    onChange(
      portions.map((portion) =>
        portion.foodId === foodId ? { ...portion, grams: text } : portion,
      ),
    );

  const nudge = (foodId: string, by: number) => {
    const current = portions.find((portion) => portion.foodId === foodId);
    if (!current) return;
    const next = Math.max(0, (parseNumber(current.grams) ?? 0) + by);
    setGrams(foodId, String(next));
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>

      <View style={styles.chips}>
        {foods.map((food) => {
          const on = portions.some((portion) => portion.foodId === food.id);
          return (
            <Pressable
              key={food.id}
              style={[styles.chip, on && styles.chipOn]}
              onPress={() => toggle(food)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.chipLabel, on && { color: colors.accent }]}>
                {food.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {portions.map((portion) => {
        const food = foodById(portion.foodId);
        if (!food) return null;
        return (
          <View key={portion.foodId} style={styles.portion}>
            <Text style={styles.portionName} numberOfLines={1}>{food.name}</Text>

            {/*
              A compact stepper rather than a wide text field: weights are short
              numbers and usually a nudge from the default, so the buttons do
              most of the work and the box only has to hold three digits.
            */}
            <View style={styles.stepper}>
              <Pressable
                style={styles.stepperButton}
                onPress={() => nudge(portion.foodId, -STEP)}
                accessibilityRole="button"
                accessibilityLabel={`Less ${food.name}`}
              >
                <Text style={styles.stepperSign}>−</Text>
              </Pressable>

              <TextInput
                style={styles.gramsInput}
                value={portion.grams}
                onChangeText={(text) => setGrams(portion.foodId, text)}
                keyboardType="decimal-pad"
                selectTextOnFocus
                accessibilityLabel={`${food.name} weight in grams`}
              />
              <Text style={styles.gramsUnit}>g</Text>

              <Pressable
                style={styles.stepperButton}
                onPress={() => nudge(portion.foodId, STEP)}
                accessibilityRole="button"
                accessibilityLabel={`More ${food.name}`}
              >
                <Text style={styles.stepperSign}>+</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => toggle(food)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${food.name}`}
            >
              <TrashIcon size={14} color={colors.textFaint} />
            </Pressable>
          </View>
        );
      })}

      {portions.length > 0 ? (
        <View style={styles.totals}>
          {fields.map((field) => (
            <View key={field.id} style={styles.total}>
              <Text style={styles.totalValue}>{Math.round(totals[field.id] ?? 0)}</Text>
              <Text style={styles.totalLabel}>{field.name}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  label: { ...typography.caption, fontSize: 9.5, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  chipLabel: { fontSize: 12.5, color: colors.textSecondary },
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
  totals: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  total: { flex: 1, alignItems: 'center', gap: 1 },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  totalLabel: { ...typography.caption, fontSize: 9.5, color: colors.textMuted },
});
