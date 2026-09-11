import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { BowlFoodIcon, CaretRightIcon, ForkKnifeIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import {
  AddButton, BrowseSheet, Card, EmptyState, FoodDetailSheet, FoodFormSheet,
  MealDetailSheet, MealFormSheet, PinButton, Screen, ScreenHeader, SectionDivider,
  UndoBar,
} from '@/components';
import {
  totalsForItems, useAddNutritionField, useFoodActions, useFoods, useNutritionFields,
  useSavedMealActions, useSavedMeals,
} from '@/features/nutrition';
import { usePinFirst, usePinnedIds, useTogglePin } from '@/features/pins';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, MealItem, NutritionField, SavedMeal } from '@/types';

/**
 * How many of each section is shown before "See more".
 *
 * Five is enough to recognise the section and to reach the things logged most
 * often — favourites sort first — without turning a settings screen into two
 * long lists you have to scroll past to reach anything else.
 */
const PREVIEW = 5;

/**
 * One window's state: what it is showing, whether it is up, and how many
 * times it has been opened.
 *
 * `subject` outlives `open` on purpose — it is what the sheet renders while
 * it slides away. `opens` is what its `key` is built from.
 */
interface Sheet<T> {
  subject: T | null;
  open: boolean;
  opens: number;
}

const CLOSED = { subject: null, open: false, opens: 0 };

/**
 * How a card moves when it is pinned, unpinned or deleted.
 *
 * Ported from `animation.jsx`, which does it with Motion's `layout` plus a
 * spring on opacity, scale and y. Reanimated's `LinearTransition.springify()`
 * is the same idea natively: it is what animates the *reorder* when a card
 * jumps to the top of its section, which is the whole point — a list that
 * silently reshuffles leaves you hunting for what you just pinned.
 *
 * Exit is quicker than entry, as everywhere else in this app: arriving should
 * be noticed, leaving should not.
 */
const CARD_MOTION = {
  layout: LinearTransition.springify().damping(20).stiffness(380).mass(0.8),
  entering: FadeIn.duration(200),
  exiting: FadeOut.duration(140),
};

/**
 * One value as it reads on a card: `56 kcal`, `32g P`, `70g C`.
 *
 * Energy keeps its unit spelled out because "kcal" *is* the reading — there is
 * no ambiguity to resolve. Everything else is a bare number in grams or
 * millilitres, where the unit alone says nothing about which of four values
 * you are looking at, so the field's initial does the identifying and the
 * colour dot beside it confirms it.
 */
function readValue(field: NutritionField, value: number): string {
  const rounded = Math.round(value);
  if (field.unit === 'kcal') return `${rounded} kcal`;
  return `${rounded}${field.unit} ${field.name.charAt(0).toUpperCase()}`;
}

/** How many portions a meal card spells out underneath. */
const DETAILED_PORTIONS = 2;

/**
 * The library: ingredients, and the recipes built from them.
 *
 * Both used to be screens of their own — Food, and Meals — which split one
 * subject in half. A meal is foods and weights; a food only matters because
 * meals are made of it. Seeing them stacked is what explains either.
 *
 * Everything here is a **preview**. Five foods, five meals, and a way into the
 * full list. The detail of any one of them, and every form, opens as a window
 * over the top rather than expanding in place — a card that unfolds into an
 * editor pushes everything below it down the screen and loses your place.
 */
export default function FoodsMealsSettingsScreen() {
  const foods = useFoods();
  const savedMeals = useSavedMeals();
  const fields = useNutritionFields();
  const { addFood, updateFood, removeFood, restoreFood } = useFoodActions();
  const {
    addSavedMeal, updateSavedMeal, removeSavedMeal, restoreSavedMeal,
  } = useSavedMealActions();
  const addField = useAddNutritionField();
  const togglePin = useTogglePin();

  // Favourites first in both lists, and in the browse windows too. This is the
  // point of pinning: what you log four times a week should not be tenth.
  const orderedFoods = usePinFirst('food', foods);
  const orderedMeals = usePinFirst('savedMeal', savedMeals);
  const pinnedFoodIds = usePinnedIds('food');
  const pinnedMealIds = usePinnedIds('savedMeal');

  /*
    Every window carries its subject *and* whether it is open, rather than
    using "subject is null" to mean closed.

    Two reasons. A sheet whose content is `subject ? ... : null` blanked the
    instant it was dismissed, so the close animation played over an empty
    screen. And the `key` that guarantees a fresh form per open would have
    changed on the way out too, swapping the mounted sheet for a hidden one
    and cancelling the animation entirely. `opens` bumps only on opening, so
    the key is stable while closing and new on each open.
  */
  const [browsing, setBrowsing] = useState<'foods' | 'meals' | null>(null);
  const [foodView, setFoodView] = useState<Sheet<Food>>(CLOSED);
  const [mealView, setMealView] = useState<Sheet<SavedMeal>>(CLOSED);
  const [foodForm, setFoodForm] = useState<Sheet<Food | 'new'>>(CLOSED);
  const [mealForm, setMealForm] = useState<Sheet<SavedMeal | 'new'>>(CLOSED);

  const open = <T,>(
    set: (next: (current: Sheet<T>) => Sheet<T>) => void,
    subject: T,
  ) => set((current) => ({ subject, open: true, opens: current.opens + 1 }));
  const close = <T,>(set: (next: (current: Sheet<T>) => Sheet<T>) => void) =>
    set((current) => ({ ...current, open: false }));

  /*
    React Native does not reliably support two mounted `Modal`s at once, so
    the browse list hides itself whenever a window opens on top of it. Hidden,
    not unmounted: the search query and scroll position are still there when
    the window above closes.
  */
  const overlaid = foodView.open || mealView.open || foodForm.open || mealForm.open;

  /*
    Delete happens on the tap. No "are you sure?".

    A confirm dialog charges a tap on every deliberate delete to catch the rare
    accidental one, and asks before you can see what happens. Deleting and
    offering the way back for five seconds costs nothing until it is needed —
    and unlike a dialog, it is still there after you notice the mistake.
  */
  const [undo, setUndo] = useState<{ message: string; restore: () => void } | null>(null);

  const deleteFood = (food: Food) => {
    const index = foods.indexOf(food);
    removeFood(food.id);
    setUndo({
      message: `${food.name} deleted`,
      restore: () => restoreFood(food, index),
    });
  };

  const deleteMeal = (meal: SavedMeal) => {
    const index = savedMeals.indexOf(meal);
    removeSavedMeal(meal.id);
    setUndo({
      message: `${meal.name} deleted`,
      restore: () => restoreSavedMeal(meal, index),
    });
  };

  const saveFood = (
    name: string, per100g: Record<string, number>, imageUri: string | null, note: string,
  ) => {
    const target = foodForm.subject;
    if (target && target !== 'new') updateFood(target.id, name, per100g, imageUri, note);
    else addFood(name, per100g, imageUri, note);
    close(setFoodForm);
  };

  const saveMeal = (name: string, items: MealItem[]) => {
    const target = mealForm.subject;
    if (target && target !== 'new') updateSavedMeal(target.id, name, items);
    else addSavedMeal(name, items);
    close(setMealForm);
  };

  const renderFood = (food: Food) => (
    <FoodCard
      key={food.id}
      food={food}
      fields={fields}
      pinned={pinnedFoodIds.includes(food.id)}
      onOpen={() => open(setFoodView, food)}
      onTogglePin={() => togglePin('food', food.id)}
      onEdit={() => open(setFoodForm, food)}
      onDelete={() => deleteFood(food)}
    />
  );

  const renderMeal = (meal: SavedMeal) => (
    <MealCard
      key={meal.id}
      meal={meal}
      foods={foods}
      fields={fields}
      pinned={pinnedMealIds.includes(meal.id)}
      onOpen={() => open(setMealView, meal)}
      onTogglePin={() => togglePin('savedMeal', meal.id)}
      onEdit={() => open(setMealForm, meal)}
      onDelete={() => deleteMeal(meal)}
    />
  );

  return (
    <>
    <Screen>
      <ScreenHeader
        variant="page"
        title="Foods & Meals"
        subtitle={`Settings · ${foods.length} food${foods.length === 1 ? '' : 's'} · ${savedMeals.length} meal${savedMeals.length === 1 ? '' : 's'}`}
      />

      {/* ------------------------------------------------------------ foods */}

      {/*
        A rule, not a card. The heading was a Card holding nothing but its own
        label — a container with no contents, sitting above the cards it was
        supposed to be introducing. SectionDivider is the thing for this, and
        says so in its own comment: a chapter break rather than another box.
      */}
      <SectionDivider
        label="Foods"
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        value={foods.length > 0 ? String(foods.length) : undefined}
      />

      {foods.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ForkKnifeIcon size={28} color={colors.textFaint} />}
            title="No foods yet"
            hint="Save what you eat often, with its values per 100 g, and logging becomes a weight."
          />
        </Card>
      ) : null}

      {orderedFoods.slice(0, PREVIEW).map((food) => renderFood(food))}

      {foods.length > PREVIEW ? (
        <SeeMore
          label={`See all ${foods.length} foods`}
          onPress={() => setBrowsing('foods')}
        />
      ) : null}

      <AddButton label="Add food" onPress={() => open(setFoodForm, 'new')} />

      {/* ------------------------------------------------------------ meals */}

      <SectionDivider
        label="Saved meals"
        icon={<BowlFoodIcon size={13} color={colors.textSecondary} />}
        value={savedMeals.length > 0 ? String(savedMeals.length) : undefined}
      />

      {savedMeals.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BowlFoodIcon size={28} color={colors.textFaint} />}
            title={foods.length === 0 ? 'Add some foods first' : 'No saved meals yet'}
            hint={
              foods.length === 0
                ? 'A meal is foods and weights, so the library has to have something in it.'
                : 'Save what you eat regularly and logging it becomes one tap.'
            }
          />
        </Card>
      ) : null}

      {orderedMeals.slice(0, PREVIEW).map((meal) => renderMeal(meal))}

      {savedMeals.length > PREVIEW ? (
        <SeeMore
          label={`See all ${savedMeals.length} meals`}
          onPress={() => setBrowsing('meals')}
        />
      ) : null}

      {foods.length > 0 ? (
        <AddButton label="Add meal" onPress={() => open(setMealForm, 'new')} />
      ) : null}

      <Text style={styles.note}>
        A meal stores its foods and weights, never its totals. Correcting a food
        corrects every meal that contains it.
      </Text>

    </Screen>

    {/*
      Outside Screen: its ScrollView clips offscreen children away, and a
      Modal that has been clipped is open with nothing to show. See the same
      note on the Today screen.
    */}
    {/* ---------------------------------------------------------- windows */}

    <BrowseSheet
      visible={browsing === 'foods' && !overlaid}
      title="All foods"
      onClose={() => setBrowsing(null)}
      items={orderedFoods}
      keyOf={(food) => food.id}
      searchText={(food) => food.name}
      renderItem={(food) => renderFood(food)}
      placeholder="Search foods"
    />

    <BrowseSheet
      visible={browsing === 'meals' && !overlaid}
      title="All meals"
      onClose={() => setBrowsing(null)}
      items={orderedMeals}
      keyOf={(meal) => meal.id}
      // Searchable by what is in it, not only by what it is called — you
      // remember the chicken one long before you remember its name.
      nameText={(meal) => meal.name}
      searchText={(meal) =>
        [
          meal.name,
          ...meal.items.map(
            (item) => foods.find((food) => food.id === item.foodId)?.name ?? '',
          ),
        ].join(' ')
      }
      renderItem={(meal) => renderMeal(meal)}
      placeholder="Search meals or ingredients"
    />

    <FoodDetailSheet
      visible={foodView.open}
      food={foodView.subject}
      fields={fields}
      onClose={() => close(setFoodView)}
      // Straight from reading it into changing it, without going back to
      // find the same row again and press its pencil.
      onEdit={() => { if (foodView.subject) open(setFoodForm, foodView.subject); }}
    />

    <MealDetailSheet
      visible={mealView.open}
      meal={mealView.subject}
      foods={foods}
      fields={fields}
      onClose={() => close(setMealView)}
      onEdit={() => { if (mealView.subject) open(setMealForm, mealView.subject); }}
    />

    <FoodFormSheet
      key={`food-form-${foodForm.opens}`}
      visible={foodForm.open}
      food={foodForm.subject === 'new' ? null : foodForm.subject}
      fields={fields}
      onClose={() => close(setFoodForm)}
      onSave={saveFood}
      onAddField={addField}
    />

    <MealFormSheet
      key={`meal-form-${mealForm.opens}`}
      visible={mealForm.open}
      meal={mealForm.subject === 'new' ? null : mealForm.subject}
      foods={foods}
      fields={fields}
      onClose={() => close(setMealForm)}
      onSave={saveMeal}
      onSaveFood={(name, per100g, imageUri, note) => addFood(name, per100g, imageUri, note)}
      onAddField={addField}
    />


    <UndoBar
      message={undo?.message ?? null}
      onUndo={() => { undo?.restore(); setUndo(null); }}
      onDismiss={() => setUndo(null)}
    />
    </>
  );
}

/* -------------------------------------------------------------------- rows */

function SeeMore({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      style={styles.seeMore}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.seeMoreLabel}>{label}</Text>
      <CaretRightIcon size={13} color={colors.accent} />
    </Pressable>
  );
}
/**
 * A food, at a glance.
 *
 * **Content left, controls right, one row.** The controls used to sit on a
 * line of their own under the text, which gave every card a strip of empty
 * space the width of the screen and made a list of five foods twice as tall as
 * it needed to be. A column of three icons beside the text is exactly as tall
 * as the text already is.
 *
 * The values run **two per line, two lines**, for the same reason: four pills
 * on one line either overflow or shrink to nothing on a narrow phone, and four
 * on four lines is the tall card again.
 */
function FoodCard({
  food, fields, pinned, onOpen, onTogglePin, onEdit, onDelete,
}: {
  food: Food;
  fields: NutritionField[];
  pinned: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  // Four values on a card, in the order the fields are defined — usually kcal,
  // protein, carbs, fat. The rest are one tap away in the detail window.
  const shown = fields.filter((field) => food.per100g[field.id] !== undefined).slice(0, 4);

  return (
    <Animated.View {...CARD_MOTION}>
    <Card>
      <View style={styles.card}>
        <Pressable
          style={styles.cardBody}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`${food.name} details`}
        >
          <View style={styles.foodHead}>
            {food.imageUri ? (
              /*
                `expo-image`, not React Native's.

                Typing in the food search felt heavier than the identical
                search on meals, and the difference was this thumbnail: meals
                are text-only, foods carry a photo. Every keystroke refilters
                the list, cards fade in and out, and RN's Image re-decodes its
                bitmap on each remount — so the lag was decode work, repeated
                per character. expo-image keeps a decoded copy, and
                `recyclingKey` tells it this view is being reused for a
                different food rather than showing a stale one.
              */
              <Image
                source={food.imageUri}
                style={styles.thumb}
                recyclingKey={food.id}
                cachePolicy="memory-disk"
                contentFit="cover"
                transition={0}
              />
            ) : (
              <View style={[styles.thumb, styles.thumbEmpty]}>
                <ForkKnifeIcon size={16} color={colors.textFaint} />
              </View>
            )}
            <View style={styles.foodNames}>
              <Text style={styles.name} numberOfLines={1}>{food.name}</Text>
              <Text style={styles.per}>per 100 g</Text>
            </View>
          </View>

          <View style={styles.pillGrid}>
            {shown.map((field) => (
              <View key={field.id} style={styles.pill}>
                <View style={[styles.pillDot, { backgroundColor: field.color }]} />
                <Text style={styles.pillText} numberOfLines={1}>
                  {readValue(field, food.per100g[field.id])}
                </Text>
              </View>
            ))}
          </View>
        </Pressable>

        <CardActions
          name={food.name}
          pinned={pinned}
          onTogglePin={onTogglePin}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </View>
    </Card>
    </Animated.View>
  );
}

/**
 * A meal, at a glance: three lines and the controls beside them.
 *
 * Name, then what it adds up to, then what is actually on the plate. The
 * portions line is the one that identifies a recipe you have four versions of
 * — "Chicken breast 200 g" is the difference between lunch and dinner, and the
 * name rarely is.
 */
function MealCard({
  meal, foods, fields, pinned, onOpen, onTogglePin, onEdit, onDelete,
}: {
  meal: SavedMeal;
  foods: Food[];
  fields: NutritionField[];
  pinned: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const totals = totalsForItems(meal.items, foods);
  const shown = fields.filter((field) => totals[field.id] !== undefined).slice(0, 4);

  const portions = meal.items.slice(0, DETAILED_PORTIONS).map((item) => {
    const food = foods.find((candidate) => candidate.id === item.foodId);
    // A food deleted from the library leaves a visible gap rather than
    // silently shrinking the recipe.
    return `${food ? food.name : 'Removed food'} ${item.grams} g`;
  });
  const rest = meal.items.length - portions.length;

  return (
    <Animated.View {...CARD_MOTION}>
    <Card>
      <View style={styles.card}>
        <Pressable
          style={styles.cardBody}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`${meal.name} details`}
        >
          <Text style={styles.name} numberOfLines={1}>{meal.name}</Text>

          <View style={styles.pillGrid}>
            {shown.map((field) => (
              <View key={field.id} style={styles.pill}>
                <View style={[styles.pillDot, { backgroundColor: field.color }]} />
                <Text style={styles.pillText} numberOfLines={1}>
                  {readValue(field, totals[field.id])}
                </Text>
              </View>
            ))}
          </View>

          <Text style={styles.portions} numberOfLines={1}>
            {portions.join('  ·  ')}{rest > 0 ? `  ·  +${rest} more` : ''}
          </Text>
        </Pressable>

        <CardActions
          name={meal.name}
          pinned={pinned}
          onTogglePin={onTogglePin}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </View>
    </Card>
    </Animated.View>
  );
}

/** Pin, edit and delete, stacked in the space beside a card's content. */
function CardActions({
  name, pinned, onTogglePin, onEdit, onDelete,
}: {
  name: string;
  pinned: boolean;
  onTogglePin: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.actions}>
      <PinButton pinned={pinned} label={name} onPress={onTogglePin} />
      <Pressable
        onPress={onEdit}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${name}`}
      >
        <PencilSimpleIcon size={16} color={colors.accent} />
      </Pressable>
      <Pressable
        onPress={onDelete}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${name}`}
      >
        <TrashIcon size={16} color={colors.warm} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  cardBody: { flex: 1, gap: 6 },
  foodHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  foodNames: { flex: 1, gap: 1 },
  thumb: { width: 34, height: 34, borderRadius: radius.sm },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  name: { ...typography.row, fontWeight: '500', color: colors.text },
  per: { ...typography.caption, fontSize: 10, color: colors.textFaint },
  /*
    Pills sized to their own contents, wrapping as they need to.

    They were a fixed 47% each, which padded "56 kcal" out to half the card and
    left a gutter of dead space between every pair. A pill is a label, not a
    column: it should be as wide as what it says.
  */
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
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
    fontSize: 10.5,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  portions: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  /*
    One row, beside the content.

    They were stacked in a column, which is only worth its width when the
    content beside it is tall. Now that the pills no longer stretch to half the
    card, three icons fit on one line and the card gets shorter again.
  */
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  /* A link, not a button. It goes somewhere; it does not do anything. */
  seeMore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.sm,
  },
  seeMoreLabel: { ...typography.label, fontWeight: '600', color: colors.accent },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
