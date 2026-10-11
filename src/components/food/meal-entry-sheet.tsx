import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import {
  BookmarkSimpleIcon, CheckIcon, ForkKnifeIcon, SparkleIcon, TrashIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { CentreNotice } from '../ui/centre-notice';
import { Field } from '../ui/field';
import { FoodPicker } from './food-picker';
import { PortionEditor } from './portion-editor';
import { SectionDivider } from '../layout/section-divider';
import { ValueTable, useVisibleValues } from './value-table';
import { WindowFrame } from '../layout/window-frame';

import { totalsForItems } from '@/features/nutrition';
import { colors, makeStyles } from '@/theme';
import {
  choosePortions, describeMealClash, parseNumber, round1, sameMealContents, toItems, toPortions,
  type MealClash, type Portion,
} from '@/lib';
import type { Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';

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
  /** Returns the clashing meal, or null when saved. See `MealsSheet`. */
  onSaveRecipe: (name: string, items: MealItem[]) => MealClash | null;
  /** Takes it back out of the library. The bookmark is a toggle, not a verb. */
  onUnsaveRecipe: (id: string) => void;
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
  onClose, onSave, onSaveRecipe, onUnsaveRecipe, onDelete, onAddFood,
}: Props) {
  const styles = useStyles();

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
  /**
   * The saved meal this one collided with, if saving was refused.
   *
   * **Announced in the middle of the screen, not under the name field.**
   * Inline is the right place for a message you can see while you fix it,
   * and this is not one: it fires from a button in the *header*, usually
   * with the body scrolled elsewhere, so the explanation for why nothing
   * happened landed off-screen and the press read as a dead button.
   *
   * Only a name clash can reach here now. A contents clash means this exact
   * plate is already saved, and the bookmark shows that as filled rather
   * than refusing a press you did not make.
   */
  const [clash, setClash] = useState<MealClash | null>(null);
  /* The food picker is up. This window hides while it is — one native modal at a time. */
  const [picking, setPicking] = useState(false);

  const items = toItems(portions);
  const portionTotals = totalsForItems(items, foods);

  /*
    Which of the values to show is a decision, and it is kept here.

    See `useVisibleValues`: the pencil on the card's corner turns every value
    you have ever defined on at low opacity, and tapping one adds it to this
    meal's reading with its figure coming from whichever foods carry it.
  */
  const summary = useVisibleValues(fields, portionTotals);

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
  /*
    Whether this exact plate is already saved — by its *contents*, not its
    name. The bookmark has to answer "is this in my library", and a recipe
    renamed is still the same plate; matching on the name would offer to save
    a duplicate the moment you typed a different word above.
  */
  const savedAs = items.length > 0
    ? savedMeals.find((candidate) => sameMealContents(candidate.items, items)) ?? null
    : null;

  const toggleSaved = () => {
    if (savedAs) {
      onUnsaveRecipe(savedAs.id);
      return;
    }
    setClash(onSaveRecipe(name.trim() || 'Saved meal', items));
  };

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
    <>
    <WindowFrame
      visible={visible && !picking}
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
              onPress={toggleSaved}
              hitSlop={8}
              style={[styles.headButton, savedAs && styles.headButtonOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: savedAs !== null }}
              accessibilityLabel={
                savedAs
                  ? `Remove "${savedAs.name}" from your saved meals`
                  : 'Save this as a reusable meal'
              }
            >
              <BookmarkSimpleIcon
                size={16}
                color={savedAs ? colors.onAccent : colors.accent}
                weight={savedAs ? 'fill' : 'regular'}
              />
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

        They were bare text on the background, then a variant with only a rule
        underneath. Both read as a heading and a caption rather than as
        something to type into — an underline separates two pieces of text as
        readily as it marks a field. See `Field` for why the box won.

        The name is still optional: leave it and the foods name the meal
        themselves, which is nearly always what you would have typed.
      */}
      <View style={styles.head}>
        <Field
          label="Name of the meal"
          size="title"
          value={name}
          /* Typing is the fix for a name clash, so it clears the warning. */
          onChangeText={(text) => { setName(text); setClash(null); }}
          placeholder="Usual breakfast"
        />

        <Field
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
        <ValueTable fields={summary.shown} values={portionTotals} {...summary.props} />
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
          onChooseFoods={() => setPicking(true)}
          showTotals={false}
        />
      </View>
      <CentreNotice
        visible={clash !== null}
        message={clash ? describeMealClash(clash) : ''}
        onDismiss={() => setClash(null)}
      />
    </WindowFrame>

    {/*
      Hidden with this window when the caller hides it — while a new food is
      being added, say — and back with it afterwards, still open, so the food
      just made can be ticked.
    */}
    <FoodPicker
      visible={visible && picking}
      multiple
      foods={foods}
      fields={fields}
      selectedIds={portions.map((portion) => portion.foodId)}
      onPick={(ids) => { setPortions((current) => choosePortions(current, ids)); setPicking(false); }}
      onClose={() => setPicking(false)}
      onAddFood={onAddFood}
    />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  head: { gap: t.spacing.md },
  /* Gold, not warm: nothing has gone wrong, the meal is simply already here. */
  /* A chapter break and its contents — the panel's replacement. */
  section: { gap: t.spacing.sm },
  /* 34pt with its hit slop, in a 36pt head. See `WindowFrame`. */
  headButtonOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  headButton: {
    width: 34, height: 34, borderRadius: t.radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  chipOn: { backgroundColor: t.colors.accentMuted, borderColor: t.colors.accent },
  chipLabel: { fontSize: 12.5, fontWeight: '500', color: t.colors.textSecondary },
  chipLabelOn: { color: t.colors.accent },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
}));
