import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ForkKnifeIcon, PlusIcon, ScalesIcon, SparkleIcon } from 'phosphor-react-native';

import { Button } from '../ui/button';
import { SectionDivider } from '../layout/section-divider';
import { TextField } from '../ui/text-field';
import { WindowFrame } from '../layout/window-frame';
import { parseNumber } from '@/lib';
import { totalsForItems } from '@/features/nutrition';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, NutritionField } from '@/types';

/**
 * The weight a food starts at — the basis its values are stored on.
 *
 * Prefilled rather than left blank, because 100 g is both the commonest answer
 * and the one that makes the values card below read as the food's own label
 * before anything is typed.
 */
const DEFAULT_GRAMS = '100';

interface Props {
  visible: boolean;
  fields: NutritionField[];
  /** The library. Favourites first — the caller orders it. */
  foods: Food[];
  onClose: () => void;
  /** Logs this one food at this one weight against the day. */
  onSave: (foodId: string, grams: number) => void;
  /** Opens the food form, for something not in the library yet. */
  onAddFood: () => void;
}

/**
 * One food, one weight — the other half of logging.
 *
 * This replaces "Add a value", which logged a bare number against the day with
 * nothing behind it: 30 g of protein, from nowhere. That kept the day's total
 * honest and threw away the only thing that makes a total worth having later,
 * which is what it was made of.
 *
 * A food is the smallest thing worth recording. Logged this way it keeps its
 * link to the library, so correcting the food corrects every day it appears
 * on, and it reads back as "Banana 120 g" rather than as four orphan numbers.
 *
 * It is deliberately **not** a meal composer with one slot. A meal is several
 * foods that were eaten together and is worth naming; this is a banana. Two
 * buttons, two jobs — and anything that grows past one food has a composer
 * waiting for it next door.
 */
export function FoodEntrySheet({
  visible, fields, foods, onClose, onSave, onAddFood,
}: Props) {
  const [foodId, setFoodId] = useState<string | null>(null);
  /*
    Grams as text, not a number: a half-typed value is not one. "" and "12."
    both have to survive a render, and coercing early makes the cursor jump.
  */
  const [grams, setGrams] = useState(DEFAULT_GRAMS);

  const food = foods.find((candidate) => candidate.id === foodId) ?? null;
  const weight = parseNumber(grams);

  /*
    Scaled through the same function the meal composer uses, so a food logged
    on its own and the same food inside a meal can never disagree about what
    120 g of it comes to.
  */
  const totals = food && weight !== null
    ? totalsForItems([{ foodId: food.id, grams: weight }], foods)
    : {};
  const shown = fields.filter((field) => (totals[field.id] ?? 0) > 0);

  const canSave = food !== null && weight !== null && weight > 0;

  return (
    <WindowFrame
      visible={visible}
      title="What food did you eat?"
      subtitle="One food and its weight — the day adds it up for you."
      onClose={onClose}
      footer={
        <>
          <Button
            variant="secondary"
            label="Cancel"
            onPress={onClose}
            style={styles.action}
          />
          <Button
            label="Add it"
            onPress={() => {
              if (food && weight !== null && weight > 0) onSave(food.id, weight);
            }}
            style={[styles.action, !canSave && styles.disabled]}
          />
        </>
      }
    >
      <View style={styles.section}>
        <SectionDivider
          label="Saved foods"
          icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
          value={foods.length > 0 ? String(foods.length) : undefined}
        />

        {/*
          One choice, not several. Tapping a second food replaces the first
          rather than adding to it — two foods eaten together are a meal, and
          there is a button for that beside the one that opened this.

          "New food" is always here, never gated on the library having
          something in it: the window that adds your first food cannot be the
          one that requires you to already have one.
        */}
        <View style={styles.chips}>
          {foods.map((candidate) => {
            const on = candidate.id === foodId;
            return (
              <Pressable
                key={candidate.id}
                style={[styles.chip, on && styles.chipOn]}
                onPress={() => setFoodId(on ? null : candidate.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.chipLabel, on && styles.chipLabelOn]}>
                  {candidate.name}
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            style={[styles.chip, styles.chipNew]}
            onPress={onAddFood}
            accessibilityRole="button"
            accessibilityLabel="Add a new food"
          >
            <PlusIcon size={11} color={colors.accent} />
            <Text style={[styles.chipLabel, styles.chipLabelOn]}>New food</Text>
          </Pressable>
        </View>
      </View>

      {/*
        The weight appears only once there is something to weigh.

        An empty box asking "how much?" before a food is chosen is a question
        about nothing, and it would be the first thing on the window.
      */}
      {food ? (
        <>
          <View style={styles.section}>
            <SectionDivider
              label="How much of it"
              icon={<ScalesIcon size={13} color={colors.textSecondary} />}
            />
            <View style={styles.weightCard}>
              <Text style={styles.weightName} numberOfLines={1}>{food.name}</Text>
              <View style={styles.gramsBox}>
                <TextField
                  style={styles.gramsInput}
                  value={grams}
                  onChangeText={setGrams}
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  accessibilityLabel={`${food.name} weight in grams`}
                />
                <Text style={styles.gramsUnit}>g</Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <SectionDivider
              label="What it comes to"
              icon={<SparkleIcon size={13} color={colors.textSecondary} />}
            />
            {/*
              The same table as the meal window and the day total, at food
              scale. One shape for one kind of number, so a figure read here
              and the same figure read there are recognisably the same thing.
            */}
            {shown.length > 0 ? (
              <View style={styles.totalsCard}>
                {shown.map((field) => (
                  <View key={field.id} style={styles.totalsColumn}>
                    <Text style={styles.totalsValue}>
                      {Math.round((totals[field.id] ?? 0) * 10) / 10}
                    </Text>
                    <View style={[styles.totalsRule, { backgroundColor: field.color }]} />
                    <Text style={styles.totalsName} numberOfLines={1}>{field.name}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.totalsEmpty}>
                {weight === null
                  ? 'Type a weight and its values appear here.'
                  : 'This food has no values on it yet. Edit it in Settings to add some.'}
              </Text>
            )}
          </View>
        </>
      ) : (
        <Text style={styles.hint}>
          Pick a food above, or add one that is not in your library yet.
        </Text>
      )}
    </WindowFrame>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  chipNew: { borderStyle: 'dashed', borderColor: colors.accent + '66' },
  chipLabel: { fontSize: 12.5, color: colors.textSecondary },
  chipLabelOn: { color: colors.accent },
  weightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  weightName: { flex: 1, ...typography.row, fontWeight: '500', color: colors.text },
  /* 40pt tall: a real target, rather than something to aim at. */
  gramsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  gramsInput: {
    minWidth: 48,
    textAlign: 'right',
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  gramsUnit: { ...typography.caption, color: colors.textMuted },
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
  totalsName: { ...typography.caption, fontSize: 12, color: colors.textSecondary },
  totalsEmpty: { ...typography.caption, fontSize: 12, color: colors.textFaint, lineHeight: 17 },
  hint: {
    ...typography.caption,
    fontSize: 12.5,
    color: colors.textFaint,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
});
