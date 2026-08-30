import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { BowlFoodIcon, CaretRightIcon, ForkKnifeIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import {
  AddButton, BrowseSheet, Card, CardLabel, EmptyState, FoodDetailSheet, FoodFormSheet,
  MealDetailSheet, MealFormSheet, PinButton, Screen, ScreenHeader,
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

/** How many ingredients a meal card names before it trails off. */
const NAMED_INGREDIENTS = 3;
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
  const { addFood, updateFood, removeFood } = useFoodActions();
  const { addSavedMeal, updateSavedMeal, removeSavedMeal } = useSavedMealActions();
  const addField = useAddNutritionField();
  const togglePin = useTogglePin();

  // Favourites first in both lists, and in the browse windows too. This is the
  // point of pinning: what you log four times a week should not be tenth.
  const orderedFoods = usePinFirst('food', foods);
  const orderedMeals = usePinFirst('savedMeal', savedMeals);
  const pinnedFoodIds = usePinnedIds('food');
  const pinnedMealIds = usePinnedIds('savedMeal');

  const [browsing, setBrowsing] = useState<'foods' | 'meals' | null>(null);
  const [viewingFood, setViewingFood] = useState<Food | null>(null);
  const [viewingMeal, setViewingMeal] = useState<SavedMeal | null>(null);
  /** `'new'` while adding, a record while editing, null when closed. */
  const [foodForm, setFoodForm] = useState<Food | 'new' | null>(null);
  const [mealForm, setMealForm] = useState<SavedMeal | 'new' | null>(null);

  const confirmRemoveFood = (food: Food) =>
    Alert.alert(
      `Delete ${food.name}?`,
      'Meals already logged keep their numbers. Saved meals containing it will show a gap.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeFood(food.id) },
      ],
    );

  const confirmRemoveMeal = (meal: SavedMeal) =>
    Alert.alert(
      `Delete ${meal.name}?`,
      'Meals already logged from it are kept — they hold their own copy.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeSavedMeal(meal.id) },
      ],
    );

  const saveFood = (
    name: string, per100g: Record<string, number>, imageUri: string | null,
  ) => {
    if (foodForm && foodForm !== 'new') updateFood(foodForm.id, name, per100g, imageUri);
    else addFood(name, per100g, imageUri);
    setFoodForm(null);
  };

  const saveMeal = (name: string, items: MealItem[]) => {
    if (mealForm && mealForm !== 'new') updateSavedMeal(mealForm.id, name, items);
    else addSavedMeal(name, items);
    setMealForm(null);
  };

  const renderFood = (food: Food) => (
    <FoodCard
      key={food.id}
      food={food}
      fields={fields}
      pinned={pinnedFoodIds.includes(food.id)}
      onOpen={() => setViewingFood(food)}
      onTogglePin={() => togglePin('food', food.id)}
      onEdit={() => setFoodForm(food)}
      onDelete={() => confirmRemoveFood(food)}
    />
  );

  const renderMeal = (meal: SavedMeal) => (
    <MealCard
      key={meal.id}
      meal={meal}
      foods={foods}
      fields={fields}
      pinned={pinnedMealIds.includes(meal.id)}
      onOpen={() => setViewingMeal(meal)}
      onTogglePin={() => togglePin('savedMeal', meal.id)}
      onEdit={() => setMealForm(meal)}
      onDelete={() => confirmRemoveMeal(meal)}
    />
  );

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Foods & Meals"
        subtitle={`Settings · ${foods.length} food${foods.length === 1 ? '' : 's'} · ${savedMeals.length} meal${savedMeals.length === 1 ? '' : 's'}`}
      />

      {/* ------------------------------------------------------------ foods */}

      <Card>
        <CardLabel>Foods</CardLabel>
        {foods.length === 0 ? (
          <EmptyState
            icon={<ForkKnifeIcon size={28} color={colors.textFaint} />}
            title="No foods yet"
            hint="Save what you eat often, with its values per 100 g, and logging becomes a weight."
          />
        ) : null}
      </Card>

      {orderedFoods.slice(0, PREVIEW).map((food) => renderFood(food))}

      {foods.length > PREVIEW ? (
        <SeeMore
          label={`See all ${foods.length} foods`}
          onPress={() => setBrowsing('foods')}
        />
      ) : null}

      <AddButton label="Add food" onPress={() => setFoodForm('new')} />

      {/* ------------------------------------------------------------ meals */}

      <Card>
        <CardLabel>Saved meals</CardLabel>
        {savedMeals.length === 0 ? (
          <EmptyState
            icon={<BowlFoodIcon size={28} color={colors.textFaint} />}
            title={foods.length === 0 ? 'Add some foods first' : 'No saved meals yet'}
            hint={
              foods.length === 0
                ? 'A meal is foods and weights, so the library has to have something in it.'
                : 'Save what you eat regularly and logging it becomes one tap.'
            }
          />
        ) : null}
      </Card>

      {orderedMeals.slice(0, PREVIEW).map((meal) => renderMeal(meal))}

      {savedMeals.length > PREVIEW ? (
        <SeeMore
          label={`See all ${savedMeals.length} meals`}
          onPress={() => setBrowsing('meals')}
        />
      ) : null}

      {foods.length > 0 ? (
        <AddButton label="Add meal" onPress={() => setMealForm('new')} />
      ) : null}

      <Text style={styles.note}>
        A meal stores its foods and weights, never its totals. Correcting a food
        corrects every meal that contains it.
      </Text>

      {/* ---------------------------------------------------------- windows */}

      <BrowseSheet
        visible={browsing === 'foods'}
        title="All foods"
        onClose={() => setBrowsing(null)}
        items={orderedFoods}
        keyOf={(food) => food.id}
        searchText={(food) => food.name}
        renderItem={(food) => renderFood(food)}
        placeholder="Search foods"
      />

      <BrowseSheet
        visible={browsing === 'meals'}
        title="All meals"
        onClose={() => setBrowsing(null)}
        items={orderedMeals}
        keyOf={(meal) => meal.id}
        // Searchable by what is in it, not only by what it is called — you
        // remember the chicken one long before you remember its name.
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
        food={viewingFood}
        fields={fields}
        onClose={() => setViewingFood(null)}
      />

      <MealDetailSheet
        meal={viewingMeal}
        foods={foods}
        fields={fields}
        onClose={() => setViewingMeal(null)}
      />

      {/*
        Keyed on what is being edited so each open remounts with fresh
        initial state — see the note in FoodFormSheet.
      */}
      <FoodFormSheet
        key={foodForm === 'new' ? 'food-new' : `food-${foodForm?.id ?? 'closed'}`}
        visible={foodForm !== null}
        food={foodForm === 'new' ? null : foodForm}
        fields={fields}
        onClose={() => setFoodForm(null)}
        onSave={saveFood}
        onAddField={addField}
      />

      <MealFormSheet
        key={mealForm === 'new' ? 'meal-new' : `meal-${mealForm?.id ?? 'closed'}`}
        visible={mealForm !== null}
        meal={mealForm === 'new' ? null : mealForm}
        foods={foods}
        fields={fields}
        onClose={() => setMealForm(null)}
        onSave={saveMeal}
      />
    </Screen>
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
    <Card>
      <Pressable
        style={styles.row}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${food.name} details`}
      >
        {food.imageUri ? (
          <Image source={{ uri: food.imageUri }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}>
            <ForkKnifeIcon size={18} color={colors.textFaint} />
          </View>
        )}

        <View style={styles.rowText}>
          <Text style={styles.name} numberOfLines={1}>{food.name}</Text>
          <View style={styles.pills}>
            {shown.map((field) => (
              <View key={field.id} style={styles.pill}>
                <View style={[styles.pillDot, { backgroundColor: field.color }]} />
                <Text style={styles.pillText}>
                  {food.per100g[field.id]} {field.unit}
                </Text>
              </View>
            ))}
          </View>
          <Text style={styles.per}>per 100 g</Text>
        </View>
      </Pressable>

      <View style={styles.actions}>
        <PinButton pinned={pinned} label={food.name} onPress={onTogglePin} />
        <Pressable
          onPress={onEdit}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${food.name}`}
        >
          <PencilSimpleIcon size={16} color={colors.accent} />
        </Pressable>
        <Pressable
          onPress={onDelete}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${food.name}`}
        >
          <TrashIcon size={16} color={colors.warm} />
        </Pressable>
      </View>
    </Card>
  );
}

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
  const named = meal.items
    .slice(0, NAMED_INGREDIENTS)
    .map((item) => foods.find((food) => food.id === item.foodId)?.name ?? 'Removed food');
  const rest = meal.items.length - named.length;

  const totals = totalsForItems(meal.items, foods);
  const shown = fields.filter((field) => totals[field.id] !== undefined).slice(0, 4);

  return (
    <Card>
      <Pressable
        style={styles.mealBody}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${meal.name} details`}
      >
        <Text style={styles.name} numberOfLines={1}>{meal.name}</Text>

        <Text style={styles.ingredients} numberOfLines={1}>
          {named.join(', ')}{rest > 0 ? `, +${rest} more` : ''}
        </Text>

        <View style={styles.pills}>
          {shown.map((field) => (
            <View key={field.id} style={styles.pill}>
              <View style={[styles.pillDot, { backgroundColor: field.color }]} />
              <Text style={styles.pillText}>
                {Math.round(totals[field.id])} {field.unit}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.portions}>
          {meal.items.slice(0, DETAILED_PORTIONS).map((item) => {
            const food = foods.find((candidate) => candidate.id === item.foodId);
            return (
              <Text key={item.foodId} style={styles.portion}>
                {food ? food.name : 'Removed food'} : {item.grams} g
              </Text>
            );
          })}
          {meal.items.length > DETAILED_PORTIONS ? (
            <Text style={styles.portionMore}>
              +{meal.items.length - DETAILED_PORTIONS} more — tap to see it all
            </Text>
          ) : null}
        </View>
      </Pressable>

      <View style={styles.actions}>
        <PinButton pinned={pinned} label={meal.name} onPress={onTogglePin} />
        <Pressable
          onPress={onEdit}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${meal.name}`}
        >
          <PencilSimpleIcon size={16} color={colors.accent} />
        </Pressable>
        <Pressable
          onPress={onDelete}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${meal.name}`}
        >
          <TrashIcon size={16} color={colors.warm} />
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  rowText: { flex: 1, gap: 4 },
  thumb: { width: 44, height: 44, borderRadius: radius.md },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  name: { ...typography.row, fontWeight: '500', color: colors.text },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
  },
  pillDot: { width: 5, height: 5, borderRadius: 3 },
  pillText: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  per: { ...typography.caption, fontSize: 10, color: colors.textFaint },
  mealBody: {
    gap: 5,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  ingredients: { ...typography.caption, color: colors.textMuted },
  portions: { gap: 1, paddingTop: 2 },
  portion: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  portionMore: { ...typography.caption, fontSize: 10.5, color: colors.accent },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  seeMore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.divider,
  },
  seeMoreLabel: { ...typography.label, fontWeight: '600', color: colors.accent },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
