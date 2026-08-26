import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BowlFoodIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, PinButton, PinnedGroups,
  PortionEditor, Screen, ScreenHeader, toItems, toPortions, type Portion,
} from '@/components';
import {
  totalsForItems, useFoods, useNutritionFields, useSavedMealActions, useSavedMeals,
} from '@/features/nutrition';
import { useTogglePin } from '@/features/pins';
import { colors, radius, spacing, typography } from '@/theme';
import type { SavedMeal } from '@/types';

/**
 * Saved meals — the recipes.
 *
 * A saved meal is **foods and weights**, not a name with totals attached.
 * Nothing nutritional is stored on it: the numbers below are computed from the
 * food library every time this screen renders, so correcting Oats corrects
 * every breakfast containing oats. Storing the totals would leave stale
 * figures in every recipe with nothing to say they had drifted.
 *
 * Using one when logging copies its items into that day's meal, weights
 * editable. The copy is deliberate — a day already recorded must not change
 * because the recipe was edited afterwards.
 */
export default function MealsSettingsScreen() {
  const savedMeals = useSavedMeals();
  const foods = useFoods();
  const fields = useNutritionFields();
  const { addSavedMeal, updateSavedMeal, removeSavedMeal } = useSavedMealActions();
  const togglePin = useTogglePin();

  const [editing, setEditing] = useState<SavedMeal | null>(null);
  const [composing, setComposing] = useState(false);
  const [name, setName] = useState('');
  const [portions, setPortions] = useState<Portion[]>([]);

  const beginAdd = () => {
    setEditing(null);
    setName('');
    setPortions([]);
    setComposing(true);
  };

  const beginEdit = (saved: SavedMeal) => {
    setEditing(saved);
    setName(saved.name);
    setPortions(toPortions(saved.items));
    setComposing(true);
  };

  const close = () => {
    setComposing(false);
    setEditing(null);
  };

  const save = () => {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      Alert.alert('Name required', 'Give the meal a name before saving.');
      return;
    }
    const items = toItems(portions);
    if (items.length === 0) {
      Alert.alert('Nothing in it', 'Add at least one food and its weight.');
      return;
    }
    if (editing) updateSavedMeal(editing.id, trimmed, items);
    else addSavedMeal(trimmed, items);
    close();
  };

  const confirmRemove = (saved: SavedMeal) =>
    Alert.alert(
      `Delete ${saved.name}?`,
      'Meals already logged from it are kept — they hold their own copy.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeSavedMeal(saved.id) },
      ],
    );

  const draftTotals = totalsForItems(toItems(portions), foods);

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Meals"
        subtitle={`Settings · ${savedMeals.length} saved`}
      />

      {foods.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BowlFoodIcon size={28} color={colors.textFaint} />}
            title="Add some foods first"
            hint="A meal is foods and weights, so the library has to have something in it."
          />
        </Card>
      ) : null}

      {savedMeals.length === 0 && !composing && foods.length > 0 ? (
        <Card>
          <EmptyState
            icon={<BowlFoodIcon size={28} color={colors.textFaint} />}
            title="No saved meals yet"
            hint="Save what you eat regularly and logging it becomes one tap."
          />
        </Card>
      ) : (
        <PinnedGroups
          kind="savedMeal"
          items={savedMeals}
          pinnedLabel="Favourites"
          restLabel="All meals"
          renderItem={(saved, isPinned) => {
            const totals = totalsForItems(saved.items, foods);
            return (
              <Card>
                <View style={styles.head}>
                  <View style={styles.headText}>
                    <Text style={styles.name}>{saved.name}</Text>
                    <Text style={styles.values} numberOfLines={2}>
                      {fields
                        .filter((field) => totals[field.id] !== undefined)
                        .map((field) => `${Math.round(totals[field.id])} ${field.unit}`)
                        .join('  ·  ')}
                    </Text>
                  </View>
                  <PinButton
                    pinned={isPinned}
                    label={saved.name}
                    onPress={() => togglePin('savedMeal', saved.id)}
                  />
                  <Pressable
                    onPress={() => beginEdit(saved)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${saved.name}`}
                  >
                    <PencilSimpleIcon size={16} color={colors.accent} />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmRemove(saved)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${saved.name}`}
                  >
                    <TrashIcon size={16} color={colors.warm} />
                  </Pressable>
                </View>

                <View style={styles.items}>
                  {saved.items.map((item) => {
                    const food = foods.find((candidate) => candidate.id === item.foodId);
                    return (
                      <Text key={item.foodId} style={styles.item}>
                        {/* A food deleted from the library leaves a visible gap
                            rather than silently shrinking the recipe. */}
                        {food ? food.name : 'Removed food'} · {item.grams} g
                      </Text>
                    );
                  })}
                </View>
              </Card>
            );
          }}
        />
      )}

      {composing ? (
        <Card>
          <CardLabel>{editing ? 'Edit meal' : 'New meal'}</CardLabel>
          <View style={styles.form}>
            <TextInput
              style={styles.nameInput}
              value={name}
              onChangeText={setName}
              placeholder="Usual breakfast"
              placeholderTextColor={colors.textFaint}
              accessibilityLabel="Meal name"
            />

            <PortionEditor
              foods={foods}
              fields={fields}
              portions={portions}
              onChange={setPortions}
              totals={draftTotals}
              label="WHAT IS IN IT"
            />

            <View style={styles.actions}>
              <Button
                variant="secondary"
                label="Cancel"
                onPress={close}
                style={styles.action}
              />
              <Button
                label={editing ? 'Save' : 'Add meal'}
                onPress={save}
                style={styles.action}
              />
            </View>
          </View>
        </Card>
      ) : foods.length > 0 ? (
        <AddButton label="Add meal" onPress={beginAdd} />
      ) : null}

      <Text style={styles.note}>
        A meal stores its foods and weights, never its totals. Correcting the
        values on a food corrects every meal that contains it.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  headText: { flex: 1, gap: 2 },
  name: { ...typography.row, fontWeight: '500', color: colors.text },
  values: {
    ...typography.caption,
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  items: {
    gap: 2,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  item: { ...typography.caption, color: colors.textMuted },
  form: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md },
  nameInput: {
    ...typography.row,
    color: colors.text,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
