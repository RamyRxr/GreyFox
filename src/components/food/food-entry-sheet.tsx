import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ForkKnifeIcon, ScalesIcon, SparkleIcon } from 'phosphor-react-native';

import { Button } from '../ui/button';
import { SectionDivider } from '../layout/section-divider';
import { TextField } from '../ui/text-field';
import { FoodSummary } from './food-card';
import { FoodPicker } from './food-picker';
import { ValueTable } from './value-table';
import { WindowFrame } from '../layout/window-frame';
import { parseNumber } from '@/lib';
import { totalsForItems } from '@/features/nutrition';
import { colors, makeStyles, typography } from '@/theme';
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
  /** The library, in its own order. The picker sorts it — pinned, then recent. */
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
  const styles = useStyles();

  const [foodId, setFoodId] = useState<string | null>(null);
  /*
    The picker opens first. Until a food is chosen there is nothing to do in
    this window — no weight to type, no values to show — so it would only be
    a button saying "choose a food" in front of the list that does it. The
    caller remounts this per open, so every open starts here.
  */
  const [picking, setPicking] = useState(true);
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
  /*
    The values this food carries, or all of them reading dashes.

    A food with nothing on it yet still gets a table: it says what it *will* be
    measured in, and a card that appears out of nowhere on the first keystroke
    is a worse surprise than one that was always there.
  */
  const carried = fields.filter((field) => (totals[field.id] ?? 0) > 0);
  const tableFields = carried.length > 0 ? carried : fields;

  const canSave = food !== null && weight !== null && weight > 0;

  return (
    <>
    {/*
      One window at a time: this one hides while the picker is up, rather than
      stacking two native modals — see the note on `MealsSheet`.
    */}
    <WindowFrame
      visible={visible && !picking}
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
          label="Food"
          icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        />

        {/*
          The chosen food, as the card it was chosen from. Tapping it goes back
          to the picker to change it — one food, not several: two foods eaten
          together are a meal, and there is a button for that beside the one
          that opened this.
        */}
        {food ? (
          <Pressable
            style={styles.chosen}
            onPress={() => setPicking(true)}
            accessibilityRole="button"
            accessibilityLabel={`${food.name}. Change the food`}
          >
            <View style={styles.chosenSummary}>
              <FoodSummary food={food} fields={fields} nameLines={2} />
            </View>
            <Text style={styles.change}>Change</Text>
          </Pressable>
        ) : (
          <Button
            variant="secondary"
            label="Choose a food"
            onPress={() => setPicking(true)}
          />
        )}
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
            {/*
              One phrase — "Chicken : 120 g" — in a card the size of the
              phrase. See `weightCard` for why the box wraps the content
              rather than the section.
            */}
            <View style={styles.weightCard}>
              <Text style={styles.weightName} numberOfLines={1}>{food.name} :</Text>
              <View style={styles.gramsBox}>
                <TextField
                  style={styles.gramsInput}
                  value={grams}
                  onChangeText={setGrams}
                  keyboardType="decimal-pad"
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
            <ValueTable fields={tableFields} values={totals} />
            {carried.length === 0 ? (
              <Text style={styles.totalsEmpty}>
                {weight === null
                  ? 'Type a weight and its values appear here.'
                  : 'This food has no values on it yet. Edit it in Settings to add some.'}
              </Text>
            ) : null}
          </View>
        </>
      ) : (
        <Text style={styles.hint}>
          Choose a food, or add one that is not in your library yet.
        </Text>
      )}
    </WindowFrame>

    <FoodPicker
      visible={visible && picking}
      foods={foods}
      fields={fields}
      selectedIds={foodId ? [foodId] : []}
      onPick={([picked]) => { setFoodId(picked); setPicking(false); }}
      /*
        Back to the form if a food is already chosen; otherwise closing the
        picker closes the whole thing, because a form with no food in it is
        not somewhere anyone was trying to get to.
      */
      onClose={() => (food ? setPicking(false) : onClose())}
      onAddFood={onAddFood}
    />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.sm },
  /* The chosen food, on the accent edge every chosen thing wears. */
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent,
  },
  chosenSummary: { flex: 1 },
  change: { ...typography.label, fontSize: 13, fontWeight: '600', color: t.colors.accent },
  /*
    Sized to what is in it, and centred as a whole.

    It used to stretch the full width of the section with its contents
    centred inside, which is two different ideas at once: a full-bleed card
    says "this is a region of the screen", and one short phrase in the middle
    of it says "this is one value". The result was a wide box mostly made of
    nothing, with the name and the field marooned in the centre.

    `alignSelf: 'center'` makes the border wrap the phrase instead, so the
    card *is* the thing it contains. `maxWidth` keeps a long food name from
    pushing it back out to the edges.
  */
  weightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.xl,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  /* Shrinks if the name is long; never grows to push the box off centre. */
  weightName: { flexShrink: 1, ...typography.row, fontWeight: '500', color: t.colors.text },
  /* 40pt tall: a real target, rather than something to aim at. */
  gramsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  gramsInput: {
    minWidth: 48,
    textAlign: 'right',
    fontSize: 17,
    fontWeight: '600',
    color: t.colors.text,
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  gramsUnit: { ...typography.caption, color: t.colors.textMuted },
  totalsEmpty: { ...typography.caption, fontSize: 12, color: t.colors.textFaint, lineHeight: 17 },
  hint: {
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingVertical: t.spacing.md,
  },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
}));
