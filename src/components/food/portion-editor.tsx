import { Pressable, Text, View } from 'react-native';
import { PlusIcon, TrashIcon } from 'phosphor-react-native';

import { TextField } from '../ui/text-field';
import { formatCount, parseNumber } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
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
  /**
   * Opens the food form, from the end of the chip row.
   *
   * Composing a meal is exactly when you notice the library is missing
   * something. Without this the only way out is to abandon the meal, go and
   * add the food, then start again.
   */
  onAddFood?: () => void;
  /**
   * Hide the totals strip when the caller shows a better one.
   *
   * The strip prints every field, including the ones this meal has no figure
   * for, so it reads as a row of zeroes. A caller with its own summary should
   * not have to show both.
   */
  showTotals?: boolean;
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
  onAddFood, showTotals = true,
}: Props) {
  const styles = useStyles();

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

        {/*
          A plus, not a chip that says "New food".

          It sits at the end of a row of foods, all of which are chips that
          say a name — so a chip saying "New food" read as a food called New
          Food. A round + at the end of a list is the one shape that cannot be
          mistaken for a member of it.
        */}
        {onAddFood ? (
          <Pressable
            style={styles.addFood}
            onPress={onAddFood}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Add a new food"
          >
            <PlusIcon size={14} color={colors.accent} weight="bold" />
          </Pressable>
        ) : null}
      </View>

      {portions.map((portion) => {
        const food = foodById(portion.foodId);
        if (!food) return null;

        /*
          A chosen food reads as a card, the way it does in the library.

          The weight is the only thing being edited, so it gets the input and
          nothing competes with it — the stepper's two buttons used to flank it
          and left the number in a 46pt box between them. What the card gains
          instead is the part that was missing: **what this portion actually
          contributes**, scaled live as the weight changes. Picking 60 g of oats
          without seeing what 60 g of oats is means building a meal blind.
        */
        const grams = parseNumber(portion.grams) ?? 0;
        const contribution = fields
          .map((field) => ({ field, value: (food.per100g[field.id] ?? 0) * (grams / 100) }))
          .filter((entry) => entry.value > 0);

        return (
          <View key={portion.foodId} style={styles.portion}>
            <View style={styles.portionHead}>
              <Text style={styles.portionName} numberOfLines={1}>{food.name}</Text>
              <Pressable
                onPress={() => toggle(food)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${food.name}`}
              >
                <TrashIcon size={15} color={colors.textFaint} />
              </Pressable>
            </View>

            {contribution.length > 0 ? (
              <View style={styles.contribution}>
                {contribution.map(({ field, value }) => (
                  <View key={field.id} style={styles.contributionItem}>
                    <View style={[styles.contributionDot, { backgroundColor: field.color }]} />
                    <Text style={styles.contributionValue}>
                      {Math.round(value * 10) / 10}
                    </Text>
                    <Text style={styles.contributionLabel}>{field.name}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.contributionEmpty}>
                No values on this food yet
              </Text>
            )}

            <View style={styles.gramsBox}>
              <TextField
                style={styles.gramsInput}
                value={portion.grams}
                onChangeText={(text) => setGrams(portion.foodId, text)}
                keyboardType="decimal-pad"
                accessibilityLabel={`${food.name} weight in grams`}
              />
              <Text style={styles.gramsUnit}>g</Text>
            </View>
          </View>
        );
      })}

      {showTotals && portions.length > 0 ? (
        <View style={styles.totals}>
          {fields.map((field) => (
            <View key={field.id} style={styles.total}>
              <Text style={styles.totalValue}>{formatCount(totals[field.id] ?? 0, 0)}</Text>
              <Text style={styles.totalLabel}>{field.name}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  label: { ...typography.caption, fontSize: 12, letterSpacing: 0.6, color: t.colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  chipOn: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  addFood: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.accent + '66',
  },
  chipLabel: { fontSize: 12.5, color: t.colors.textSecondary },
  contribution: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.md,
  },
  contributionItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  /* The field's own colour, so a value ties to its column on the day total. */
  contributionDot: { width: 5, height: 5, borderRadius: 3 },
  contributionValue: { ...typography.caption, color: t.colors.text, fontWeight: '500' },
  contributionLabel: { ...typography.caption, fontSize: 11, color: t.colors.textFaint },
  contributionEmpty: { ...typography.caption, fontSize: 11, color: t.colors.textFaint },
  portion: {
    gap: t.spacing.sm,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  portionHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  portionName: { flex: 1, ...typography.row, fontWeight: '500', color: t.colors.text },
  /* 40pt square: a real target, rather than something to aim at. */
  gramsBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 40,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  gramsInput: {
    minWidth: 42,
    textAlign: 'right',
    fontSize: 17,
    fontWeight: '600',
    color: t.colors.text,
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  gramsUnit: { ...typography.caption, color: t.colors.textMuted },
  totals: {
    flexDirection: 'row',
    paddingVertical: t.spacing.md,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
  },
  total: { flex: 1, alignItems: 'center', gap: 1 },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  totalLabel: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
}));
