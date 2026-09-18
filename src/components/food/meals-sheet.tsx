import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BowlFoodIcon, CaretRightIcon, ForkKnifeIcon, PlusIcon,
} from 'phosphor-react-native';

import { EmptyState } from '../ui/empty-state';
import { FoodEntrySheet } from './food-entry-sheet';
import { FoodFormSheet } from './food-form-sheet';
import { MealEntrySheet } from './meal-entry-sheet';
import { SectionDivider } from '../layout/section-divider';
import { WindowFrame } from '../layout/window-frame';
import { usePinFirst } from '@/features/pins';
import { formatFieldValue, formatFullDate, todayKey } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';

/**
 * How many of a meal's foods a card spells out.
 *
 * Three is what fits on one line at this width, and it is also enough to
 * recognise the meal — the fourth ingredient has never been the one that tells
 * two lunches apart. The rest are one tap away in the window behind Details.
 */
const PER_CARD = 3;

/** How many values a card shows before the rest move into the details window. */
const VALUES_PER_CARD = 4;

interface Props {
  visible: boolean;
  date: string;
  fields: NutritionField[];
  meals: Meal[];
  /** The ingredient library, so a portion needs only a weight. */
  foods: Food[];
  /** Saved recipes, usable in one tap. */
  savedMeals: SavedMeal[];
  onClose: () => void;
  onAdd: (name: string, description: string, items: MealItem[]) => void;
  onUpdate: (id: string, name: string, description: string, items: MealItem[]) => void;
  onRemove: (id: string) => void;
  /** Saves what is currently composed as a reusable recipe. */
  onSaveRecipe: (name: string, items: MealItem[]) => void;
  /** Adds a food to the library from inside the composer. */
  onAddFood: (
    name: string, per100g: Record<string, number>,
    imageUri: string | null, note: string,
  ) => void;
  /** Creates a nutrition value from inside the nested food form. */
  onAddField: (
    name: string, unit: string, color: string, dailyTarget: number | null,
  ) => string;
}

/**
 * The day's meals and foods — the window nutrition is actually logged in.
 *
 * Nutrition used to be four numbers typed once at the end of the day, which
 * recorded the total and lost everything about it. A day is a handful of
 * meals; logging them individually means the totals are a sum rather than a
 * guess, and "what did I actually eat" stays answerable months later.
 *
 * **Two ways in, and they are genuinely different jobs.** A meal is several
 * foods eaten together, worth naming and worth saving as a recipe. A food is a
 * banana. Forcing the second through the meal composer meant naming a meal
 * that was never a meal — and the version before that logged a bare number
 * with no food behind it at all, which kept the total honest and threw away
 * the only thing that makes a total worth keeping.
 *
 * It is a window rather than a full-screen sheet because it is something you
 * open, do and close, not somewhere you go — and at `max` it is the same width
 * as every window that opens on top of it, so nothing changes shape on the way
 * in. See `WindowFrame`.
 */
export function MealsSheet({
  visible, date, fields, meals, foods, savedMeals,
  onClose, onAdd, onUpdate, onRemove, onSaveRecipe, onAddFood, onAddField,
}: Props) {
  /*
    Composing happens in its own window.

    `composer.subject` is the meal being corrected, or null for a new one;
    `opens` keys that window so each open starts from the right meal. It used
    to unfold inside this list, which pushed the meals it was about down the
    screen and left you typing in a form with no edges.
  */
  const [composer, setComposer] = useState<{
    subject: Meal | null; open: boolean; opens: number;
  }>({ subject: null, open: false, opens: 0 });
  /** The "one food, one weight" window. Keyed the same way, for the same reason. */
  const [foodEntry, setFoodEntry] = useState<{ open: boolean; opens: number }>({
    open: false, opens: 0,
  });
  const [addingFood, setAddingFood] = useState(false);
  /** Bumped on each open, so the nested form remounts fresh. See its key. */
  const [foodFormOpens, setFoodFormOpens] = useState(0);

  // Favourites first in both rows. This is the point of pinning: the breakfast
  // you log four times a week should not be the fifth chip along.
  const orderedSavedMeals = usePinFirst('savedMeal', savedMeals);
  const orderedFoods = usePinFirst('food', foods);

  const totals: Record<string, number> = {};
  for (const meal of meals) {
    for (const [fieldId, value] of Object.entries(meal.values)) {
      totals[fieldId] = (totals[fieldId] ?? 0) + value;
    }
  }

  const beginAdd = () =>
    setComposer((current) => ({ subject: null, open: true, opens: current.opens + 1 }));

  /*
    Reopens a logged meal for correction.

    Its portions come back with it, because the meal kept the items it was
    built from. Before that it could only be reopened as four numbers, which
    meant fixing "a bit more rice" was impossible without redoing the sum by
    hand.
  */
  const beginEdit = (meal: Meal) =>
    setComposer((current) => ({ subject: meal, open: true, opens: current.opens + 1 }));

  /*
    One window at a time.

    React Native does not reliably support two mounted `Modal`s at once — on
    Android the one underneath can go blank or fight the newer one for the
    status bar — and two dimmed backdrops stacked on each other read as a
    mistake anyway. So this one hides while any of its children is up. Hiding
    rather than unmounting is what keeps a half-composed meal waiting
    underneath while you go and add a food to the library.
  */
  const busy = composer.open || foodEntry.open || addingFood;

  const isToday = date === todayKey();

  return (
    <>
    {/*
      The date is gone from the head and the title says what this is for.

      It read "2026-09-18 / What you ate", which spent the largest text on the
      screen restating the day you were already on. On any other day the title
      says so rather than claiming to be today — a window headed "Today's"
      while you fill in last Tuesday is simply wrong, and this screen has moved
      to any date since that title was written.
    */}
    <WindowFrame
      visible={visible && !busy}
      size="max"
      title={isToday ? "Today's Meals & Foods" : 'Meals & Foods'}
      subtitle={
        isToday
          ? 'Log what you eat and the day adds itself up — eating better starts with knowing what you actually ate.'
          : `${formatFullDate(date)} — log what you ate and the day adds itself up.`
      }
      onClose={onClose}
    >
      <SectionDivider
        label="Day total"
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
      />

      {/*
        A table: the names across the top, each day's sum underneath its own
        name, separated by a rule in that value's colour.

        Boxed chips put a border around every figure, which made eight values
        read as eight separate things rather than as one day's reading. A
        shared header line is what says "these are columns of the same table" —
        and putting the colour in the rule keeps the tie back to the same
        value's cell on Today without spending a border on it.

        Four to a row rather than one long line: at eight values a single row
        gives each column about a dozen points, which is narrower than the word
        "Protein".
      */}
      <View style={styles.totals}>
        {fields.map((field) => (
          <View key={field.id} style={styles.totalColumn}>
            <Text style={styles.totalName} numberOfLines={1}>{field.name}</Text>
            <View style={[styles.totalRule, { backgroundColor: field.color }]} />
            <Text style={styles.totalValue} numberOfLines={1}>
              {Math.round(totals[field.id] ?? 0).toLocaleString()}
              <Text style={styles.totalUnit}> {field.unit}</Text>
            </Text>
          </View>
        ))}
      </View>

      <SectionDivider
        label="Logged"
        icon={<BowlFoodIcon size={13} color={colors.textSecondary} />}
        value={meals.length > 0 ? String(meals.length) : undefined}
      />

      {meals.length === 0 ? (
        <EmptyState
          title="Nothing logged yet"
          hint="Add what you ate and the totals add themselves up."
        />
      ) : (
        meals.map((meal) => (
          <LoggedMeal
            key={meal.id}
            meal={meal}
            foods={foods}
            fields={fields}
            onOpen={() => beginEdit(meal)}
          />
        ))
      )}

      <View style={styles.addRow}>
        <Pressable style={styles.addButton} onPress={beginAdd} accessibilityRole="button">
          <PlusIcon size={14} color={colors.accent} />
          <Text style={styles.addLabel}>Add a meal</Text>
        </Pressable>

        <Pressable
          style={styles.addButton}
          onPress={() => setFoodEntry((current) => ({ open: true, opens: current.opens + 1 }))}
          accessibilityRole="button"
        >
          <PlusIcon size={14} color={colors.accent} />
          <Text style={styles.addLabel}>Add a food</Text>
        </Pressable>
      </View>
    </WindowFrame>

    <MealEntrySheet
      key={`meal-entry-${composer.opens}`}
      visible={composer.open && !addingFood}
      meal={composer.subject}
      fields={fields}
      foods={orderedFoods}
      savedMeals={orderedSavedMeals}
      onClose={() => setComposer((current) => ({ ...current, open: false }))}
      onSave={(mealName, mealDescription, mealItems) => {
        if (composer.subject) {
          onUpdate(composer.subject.id, mealName, mealDescription, mealItems);
        } else {
          onAdd(mealName, mealDescription, mealItems);
        }
        setComposer((current) => ({ ...current, open: false }));
      }}
      onSaveRecipe={onSaveRecipe}
      /*
        Only when there is a meal to delete. A meal being composed for the
        first time is cancelled, not deleted — there is nothing on the day yet
        to take off it.
      */
      onDelete={
        composer.subject
          ? () => {
              const { id } = composer.subject as Meal;
              onRemove(id);
              setComposer((current) => ({ ...current, open: false }));
            }
          : undefined
      }
      onAddFood={() => { setFoodFormOpens((n) => n + 1); setAddingFood(true); }}
      onAddField={onAddField}
    />

    <FoodEntrySheet
      key={`food-entry-${foodEntry.opens}`}
      visible={foodEntry.open && !addingFood}
      fields={fields}
      foods={orderedFoods}
      onClose={() => setFoodEntry((current) => ({ ...current, open: false }))}
      /*
        A single food is logged as a meal of one, named after the food.

        Not as a bare value against the day: that was the old "Add a value",
        and a number with no food behind it cannot be corrected, cannot be read
        back as anything, and cannot be scaled when the food's label turns out
        to be wrong. One shape for everything eaten means one place the
        arithmetic happens.
      */
      onSave={(pickedFoodId, grams) => {
        const picked = foods.find((candidate) => candidate.id === pickedFoodId);
        onAdd(picked?.name ?? 'Food', '', [{ foodId: pickedFoodId, grams }]);
        setFoodEntry((current) => ({ ...current, open: false }));
      }}
      onAddFood={() => { setFoodFormOpens((n) => n + 1); setAddingFood(true); }}
    />

    <FoodFormSheet
      key={`meal-food-${foodFormOpens}`}
      visible={addingFood}
      food={null}
      fields={fields}
      onClose={() => setAddingFood(false)}
      onSave={(foodName, per100g, imageUri, note) => {
        onAddFood(foodName, per100g, imageUri, note);
        setAddingFood(false);
      }}
      onAddField={onAddField}
    />
    </>
  );
}

/**
 * One logged meal, at a glance — the same card the food library uses.
 *
 * It used to be a name, an optional note, and a run-on string of every value
 * the meal carried, with a pencil and a bin beside the title. That told you
 * almost nothing: the values ran together, and what was actually *in* the meal
 * — the one thing that tells two lunches apart — was not on the card at all.
 *
 * Name, then what it comes to, then what is on the plate. The controls are
 * gone: the whole card opens the meal, because correcting a weight and
 * deleting the meal are both things you decide after looking at it, and both
 * now live in the window it opens.
 */
function LoggedMeal({
  meal, foods, fields, onOpen,
}: {
  meal: Meal;
  foods: Food[];
  fields: NutritionField[];
  onOpen: () => void;
}) {
  const shown = fields
    .filter((field) => (meal.values[field.id] ?? 0) > 0)
    .slice(0, VALUES_PER_CARD);

  const portions = meal.items.slice(0, PER_CARD).map((item) => {
    const food = foods.find((candidate) => candidate.id === item.foodId);
    // A food deleted from the library leaves a visible gap rather than
    // silently shrinking the meal.
    return `${food ? food.name : 'Removed food'} ${item.grams} g`;
  });
  const rest = meal.items.length - portions.length;

  return (
    <Pressable
      style={styles.meal}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${meal.name}, details`}
    >
      <Text style={styles.mealName} numberOfLines={1}>{meal.name}</Text>

      {/*
        The values and the way in, on one line. "Details" is text rather than a
        chevron on its own: this card is the only thing on the window that
        opens something, and a bare caret beside four numbers reads as
        decoration until you have already tapped it once.
      */}
      <View style={styles.mealRow}>
        <View style={styles.pillGrid}>
          {shown.map((field) => (
            <View key={field.id} style={styles.pill}>
              <View style={[styles.pillDot, { backgroundColor: field.color }]} />
              <Text style={styles.pillText} numberOfLines={1}>
                {formatFieldValue(field, meal.values[field.id])}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.details}>
          <Text style={styles.detailsLabel}>Details</Text>
          <CaretRightIcon size={11} color={colors.accent} />
        </View>
      </View>

      {portions.length > 0 ? (
        <Text style={styles.portions} numberOfLines={1}>
          {portions.join('  ·  ')}{rest > 0 ? `  ·  +${rest} more` : ''}
        </Text>
      ) : meal.description ? (
        <Text style={styles.portions} numberOfLines={1}>{meal.description}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  totals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  /* Four to a row. `flexBasis` decides the count; `flexGrow` fills a short row. */
  totalColumn: { flexGrow: 1, flexBasis: '25%', alignItems: 'center', gap: 4 },
  /*
    The name, at a size it can be read at.

    It was 12pt in `textMuted`, which is the size and the colour of a footnote
    — and the name is what makes the number mean anything. Protein and carbs
    are different facts; a column of unreadable labels turns the whole table
    into four numbers you have to remember the order of.
  */
  totalName: { ...typography.caption, fontSize: 13.5, color: colors.textSecondary },
  totalRule: { width: 22, height: 2, borderRadius: 1 },
  totalValue: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  totalUnit: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  meal: {
    gap: 6,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  mealName: { ...typography.row, fontWeight: '500', color: colors.text },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  /*
    Pills sized to their own contents, wrapping if they must.

    They are a label, not a column: a pill should be as wide as what it says.
    Four of them fit on one line at this width, which is the layout this is
    drawn for — wrapping is the fallback for a narrow phone, not the intent.
  */
  pillGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
  },
  pillDot: { width: 5, height: 5, borderRadius: 3 },
  pillText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  details: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  detailsLabel: { ...typography.label, fontSize: 12.5, fontWeight: '600', color: colors.accent },
  portions: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  addButton: {
    flex: 1,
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
  addLabel: { ...typography.label, fontSize: 13, color: colors.accent },
});
