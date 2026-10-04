import { Pressable, Text, View } from 'react-native';
import { MagnifyingGlassIcon, TrashIcon } from 'phosphor-react-native';

import { TextField } from '../ui/text-field';
import { formatCount, parseNumber, round1 } from '@/lib';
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

/**
 * The portions after choosing foods in the picker.
 *
 * A food still chosen keeps the weight already typed for it — reopening the
 * picker to add a side must not reset the rice back to 100 g. A food newly
 * chosen starts at 100 g, after the ones already there; one no longer chosen
 * is dropped.
 */
export const choosePortions = (portions: Portion[], chosenIds: readonly string[]): Portion[] => [
  ...portions.filter((portion) => chosenIds.includes(portion.foodId)),
  ...chosenIds
    .filter((id) => !portions.some((portion) => portion.foodId === id))
    .map((foodId) => ({ foodId, grams: String(DEFAULT_GRAMS) })),
];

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
   * Opens the food picker — see `FoodPicker`. The window holding this editor
   * owns the picker, because it has to hide itself while the picker is up.
   */
  onChooseFoods: () => void;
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
 *
 * **Foods are chosen in the picker, not here.** This used to show every food
 * in the library as a chip, which was a wall at a thousand foods. A button
 * opens the searchable picker instead, and the chosen foods come back as the
 * cards below.
 */
export function PortionEditor({
  foods, fields, portions, onChange, totals, label = 'FROM YOUR LIBRARY',
  onChooseFoods, showTotals = true,
}: Props) {
  const styles = useStyles();

  const foodById = (id: string) => foods.find((food) => food.id === id);

  const remove = (food: Food) =>
    onChange(portions.filter((portion) => portion.foodId !== food.id));

  const setGrams = (foodId: string, text: string) =>
    onChange(
      portions.map((portion) =>
        portion.foodId === foodId ? { ...portion, grams: text } : portion,
      ),
    );

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>

      <Pressable
        style={styles.choose}
        onPress={onChooseFoods}
        accessibilityRole="button"
        accessibilityLabel={portions.length === 0 ? 'Choose foods' : 'Add or remove foods'}
      >
        <MagnifyingGlassIcon size={15} color={colors.accent} />
        <Text style={styles.chooseLabel}>
          {portions.length === 0 ? 'Choose foods' : 'Add or remove foods'}
        </Text>
      </Pressable>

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
                onPress={() => remove(food)}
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
                      {round1(value)}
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
  /* Dashed: a slot to fill, at the head of the foods it fills. */
  choose: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.accent + '66',
    backgroundColor: t.colors.inset,
  },
  chooseLabel: { ...typography.label, fontSize: 13.5, fontWeight: '600', color: t.colors.accent },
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
