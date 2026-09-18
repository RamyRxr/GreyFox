import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BookmarkSimpleIcon, CheckIcon, ForkKnifeIcon, PencilSimpleIcon, SparkleIcon, TrashIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { LineField } from '../ui/line-field';
import { PortionEditor, toItems, toPortions, type Portion } from './portion-editor';
import { SectionDivider } from '../layout/section-divider';
import { ValueTable } from './value-table';
import { WindowFrame } from '../layout/window-frame';
import { parseNumber } from '@/lib';
import { totalsForItems } from '@/features/nutrition';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';

/** Rounds a weight to the tenth of a gram a kitchen scale actually gives. */
const round1 = (value: number) => Math.round(value * 10) / 10;

interface Props {
  visible: boolean;
  /** Null while adding, the meal being corrected while editing. */
  meal: Meal | null;
  fields: NutritionField[];
  foods: Food[];
  /** Recipes, usable in one tap. Favourites first. */
  savedMeals: SavedMeal[];
  onClose: () => void;
  onSave: (name: string, description: string, items: MealItem[]) => void;
  /** Saves what is composed here as a reusable recipe. */
  onSaveRecipe: (name: string, items: MealItem[]) => void;
  /**
   * Removes this meal from the day's log. Only given when editing one.
   *
   * It lives here rather than on the card because deleting is something you
   * decide *after* looking at what is in a meal, and the card deliberately
   * shows only three of its foods.
   */
  onDelete?: () => void;
  /** Opens the food form, from the end of the chip row. */
  onAddFood: () => void;
}

/**
 * Logging one meal — a window, not a panel.
 *
 * It used to unfold inside the meals list, which pushed the meals it was about
 * down the screen and left you composing in a form with no edges. A meal is a
 * task with a beginning and an end; it gets its own surface and a Save that
 * closes it.
 *
 * The order below is the order the questions are asked in: what is this, what
 * does it come to, where do I start from, what is in it. Saving it as a recipe
 * and deleting it are in the head, because they are things done *to* the meal
 * rather than steps in filling it in.
 */
export function MealEntrySheet({
  visible, meal, fields, foods, savedMeals,
  onClose, onSave, onSaveRecipe, onDelete, onAddFood,
}: Props) {
  /*
    Seeded on mount. The caller keys this window on what is being logged, so
    each open is a fresh one — see the same note on `FoodFormSheet`.
  */
  const [name, setName] = useState(meal?.name ?? '');
  const [description, setDescription] = useState(meal?.description ?? '');
  const [portions, setPortions] = useState<Portion[]>(() =>
    meal ? toPortions(meal.items) : [],
  );
  /** Which recipes are currently mixed in. See `toggleRecipe`. */
  const [recipes, setRecipes] = useState<string[]>([]);

  /*
    Which values the summary is showing, and whether that is being decided.

    Two lists rather than one, because the default is not a fixed set: a value
    shows when the meal actually contains it. `hidden` are the ones that
    qualify and were switched off; `extra` are the ones that do not and were
    switched on anyway — sodium on a meal of oats, so you can watch it stay at
    zero. Storing the *exceptions* means the default keeps working as the
    weights change underneath it.
  */
  const [editingValues, setEditingValues] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [extra, setExtra] = useState<string[]>([]);

  const items = toItems(portions);
  const portionTotals = totalsForItems(items, foods);

  const carries = (fieldId: string) => (portionTotals[fieldId] ?? 0) > 0;
  const shows = (fieldId: string) =>
    extra.includes(fieldId) || (carries(fieldId) && !hidden.includes(fieldId));

  const toggleValue = (fieldId: string) => {
    const on = shows(fieldId);
    if (carries(fieldId)) {
      setHidden((current) =>
        on ? [...current, fieldId] : current.filter((id) => id !== fieldId),
      );
    } else {
      setExtra((current) =>
        on ? current.filter((id) => id !== fieldId) : [...current, fieldId],
      );
    }
  };

  /*
    Every value while choosing, and before anything is picked.

    An empty meal shows the whole table reading dashes rather than nothing at
    all: it says what this meal will be measured in before it measures it, and
    a card that appears out of nowhere on the first food is a worse surprise
    than one that was always there.
  */
  const tableFields =
    editingValues || items.length === 0
      ? fields
      : fields.filter((field) => shows(field.id));
  const faded = fields.filter((field) => !shows(field.id)).map((field) => field.id);

  /**
   * Mixes a recipe in, or takes it back out.
   *
   * Recipes are ingredients here, not templates: choosing two that both
   * contain rice has to give you one line of rice at the combined weight, not
   * two lines of rice or — as it used to — the second recipe wholesale in
   * place of the first. So a recipe *adds* its weights to what is already
   * there, and unpicking it subtracts exactly what it added.
   *
   * Its items are copied, never referenced: what gets logged is a record of
   * this day, and editing the recipe next month must not rewrite it.
   *
   * Named `toggle`, not `use` — the React Compiler treats a `use*` function
   * called from an onPress as an illegal hook call, and once crashed this very
   * sheet for it.
   */
  const toggleRecipe = (saved: SavedMeal) => {
    const on = recipes.includes(saved.id);
    setRecipes((current) =>
      on ? current.filter((id) => id !== saved.id) : [...current, saved.id],
    );
    setPortions((current) => {
      const next = [...current];
      for (const item of saved.items) {
        const at = next.findIndex((portion) => portion.foodId === item.foodId);
        if (at === -1) {
          // Nothing to subtract from is not an error: the weight was edited to
          // nothing by hand, or the food was taken out of the meal.
          if (!on) next.push({ foodId: item.foodId, grams: String(item.grams) });
          continue;
        }
        const grams = parseNumber(next[at].grams) ?? 0;
        const total = round1(on ? grams - item.grams : grams + item.grams);
        if (total <= 0) next.splice(at, 1);
        else next[at] = { ...next[at], grams: String(total) };
      }
      return next;
    });
    if (!on) setName((current) => (current.trim().length > 0 ? current : saved.name));
  };

  /*
    A meal is saved as its foods. Nothing else.

    This used to assemble a `values` map, letting a hand-typed figure beat the
    computed one. That is gone: a meal's totals *are* the sum of what is in it,
    so correcting a food corrects every meal containing it.

    An unnamed meal takes the names of its foods, which is nearly always what
    you would have typed anyway.
  */
  const save = () => {
    const fromFoods = items
      .map((item) => foods.find((food) => food.id === item.foodId)?.name)
      .filter(Boolean)
      .join(', ');
    onSave(name.trim() || fromFoods || 'Meal', description.trim(), items);
  };

  /*
    The one confirmed destructive action in the app.

    Everywhere else deletes on the tap and offers an `UndoBar` for five
    seconds, which is the better trade — it costs nothing until it is needed.
    That is not available here: this button also closes the window it is in, so
    there would be nothing left on screen to hang the undo on, and a logged
    meal has no restore behind it the way an archived food does.
  */
  const confirmDelete = () => {
    if (!onDelete) return;
    Alert.alert(
      'Delete this meal?',
      'It comes off the day. The foods in it stay in your library.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: onDelete },
      ],
    );
  };

  const canSave = name.trim().length > 0 || portions.length > 0;

  return (
    <WindowFrame
      visible={visible}
      title={meal ? 'Edit meal' : 'New meal'}
      subtitle="What you ate, and what was in it"
      onClose={onClose}
      /*
        Done to the meal, not steps in making one — so they sit in the head
        beside the way out rather than in the body, where they were two more
        outlined buttons between the last section and the footer.
      */
      actions={
        <>
          {items.length > 0 ? (
            <Pressable
              onPress={() => onSaveRecipe(name.trim() || 'Saved meal', items)}
              hitSlop={8}
              style={styles.headButton}
              accessibilityRole="button"
              accessibilityLabel="Save this as a reusable meal"
            >
              <BookmarkSimpleIcon size={16} color={colors.accent} />
            </Pressable>
          ) : null}

          {onDelete ? (
            <Pressable
              onPress={confirmDelete}
              hitSlop={8}
              style={styles.headButton}
              accessibilityRole="button"
              accessibilityLabel="Delete this meal from the day"
            >
              <TrashIcon size={16} color={colors.warm} />
            </Pressable>
          ) : null}
        </>
      }
      footer={
        <>
          <Button
            variant="secondary"
            label="Cancel"
            onPress={onClose}
            style={styles.action}
          />
          <Button
            label={meal ? 'Save changes' : 'Add meal'}
            onPress={() => canSave && save()}
            style={[styles.action, !canSave && styles.disabled]}
          />
        </>
      }
    >
      {/*
        Two fields that look like fields.

        These were set as bare text on the background — no label, no border,
        only a placeholder — which read as a heading and a caption rather than
        as something to type into. The line under each one is the affordance
        the unboxed version threw away. See `LineField`.

        The name is still optional: leave it and the foods name the meal
        themselves, which is nearly always what you would have typed.
      */}
      <View style={styles.head}>
        <LineField
          label="Name of the meal"
          size="title"
          value={name}
          onChangeText={setName}
          placeholder="Usual breakfast"
        />
        <LineField
          label="Note"
          value={description}
          onChangeText={setDescription}
          placeholder="Where it was from, how it went…"
          multiline
        />
      </View>

      <View style={styles.section}>
        <SectionDivider
          label="What it comes to"
          icon={<SparkleIcon size={13} color={colors.textSecondary} />}
        />
        {/*
          Read, never typed. A meal's totals *are* the sum of its foods, which
          is why correcting a food corrects every meal containing it — the
          numbers move when the weights below move, and nowhere else.

          What you *can* decide is which of them to look at. The pencil on the
          card's corner turns every value you have ever defined on at low
          opacity; tapping one adds it to this meal's reading, and its figure
          comes from whichever foods carry it.
        */}
        <ValueTable
          fields={tableFields}
          values={portionTotals}
          faded={editingValues ? faded : undefined}
          onToggle={editingValues ? toggleValue : undefined}
          action={
            <Pressable
              onPress={() => setEditingValues((current) => !current)}
              hitSlop={10}
              style={[styles.corner, editingValues && styles.cornerOn]}
              accessibilityRole="button"
              accessibilityState={{ expanded: editingValues }}
              accessibilityLabel={
                editingValues ? 'Done choosing values' : 'Choose which values to show'
              }
            >
              {editingValues ? (
                <CheckIcon size={12} color={colors.onAccent} weight="bold" />
              ) : (
                <PencilSimpleIcon size={12} color={colors.accent} />
              )}
            </Pressable>
          }
        />
        {editingValues ? (
          <Text style={styles.hint}>
            Tap a value to show or hide it here. Hiding one changes nothing
            about the meal — the day still counts it.
          </Text>
        ) : null}
      </View>

      {savedMeals.length > 0 ? (
        <View style={styles.section}>
          <SectionDivider
            label="Start from a recipe"
            icon={<BookmarkSimpleIcon size={13} color={colors.textSecondary} />}
            value={recipes.length > 0 ? String(recipes.length) : undefined}
          />
          {/*
            Chips that stay pressed, like the food chips below them — because
            they do the same job. Choosing a second recipe used to replace the
            first, which made "toast and the usual shake" impossible to log as
            one meal.
          */}
          <View style={styles.chips}>
            {savedMeals.map((saved) => {
              const on = recipes.includes(saved.id);
              return (
                <Pressable
                  key={saved.id}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => toggleRecipe(saved)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${saved.name}${on ? ', added' : ''}`}
                >
                  {on ? (
                    <CheckIcon size={11} color={colors.accent} weight="bold" />
                  ) : (
                    <BookmarkSimpleIcon size={11} color={colors.textMuted} />
                  )}
                  <Text style={[styles.chipLabel, on && styles.chipLabelOn]}>
                    {saved.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/*
        Always shown, never gated on the library having something in it.

        This used to be wrapped in `foods.length > 0`, which hid the editor
        *and the way to add a food inside it* on a fresh install — so the one
        screen that can add your first food was unreachable until you already
        had one.
      */}
      <View style={styles.section}>
        <SectionDivider
          label="What is in it"
          icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
          value={portions.length > 0 ? String(portions.length) : undefined}
        />
        <PortionEditor
          foods={foods}
          fields={fields}
          portions={portions}
          onChange={setPortions}
          totals={portionTotals}
          onAddFood={onAddFood}
          showTotals={false}
        />
      </View>
    </WindowFrame>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.md },
  /* A chapter break and its contents — the panel's replacement. */
  section: { gap: spacing.sm },
  /* 34pt with its hit slop, in a 36pt head. See `WindowFrame`. */
  headButton: {
    width: 34, height: 34, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  /*
    Sits on the card's corner, over the border.

    Filled with the page background rather than the card's, so it reads as
    something resting on the edge rather than as a hole cut in it.
  */
  corner: {
    width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.accent + '66',
  },
  cornerOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  hint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    lineHeight: 16,
    paddingHorizontal: spacing.xs,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipOn: { backgroundColor: colors.accentMuted, borderColor: colors.accent },
  chipLabel: { fontSize: 12.5, fontWeight: '500', color: colors.textSecondary },
  chipLabelOn: { color: colors.accent },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
});
