import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  ArchiveIcon, BookmarkSimpleIcon, ChartLineUpIcon, ForkKnifeIcon, ImageIcon,
  PencilSimpleIcon, TrashIcon,
} from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, NutritionFieldsCard, PinButton,
  PinnedGroups, Row, Screen, ScreenHeader,
} from '@/components';
import {
  useAddNutritionField, useArchiveNutritionField, useArchivedNutritionFields, useFoodActions,
  useFoods, useNutritionFields, useRestoreAllNutritionFields, useRestoreNutritionField,
  useSetNutritionFieldOnGraph, useUpdateNutritionField,
} from '@/features/nutrition';
import { useTogglePin } from '@/features/pins';
import { parseNumber } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food } from '@/types';

/**
 * The ingredient library.
 *
 * Everything is stored **per 100 g**, which is how nutrition labels are
 * written and the only way one saved entry can cover every portion. Logging a
 * meal then needs a weight and nothing else — the app does the arithmetic,
 * every time, instead of the user doing it daily and rounding differently.
 *
 * A food carries only the values it actually has. Rice has no fat figure worth
 * typing; storing a zero for it would make "no data" and "none of it" the same
 * number, which matters the first time a total looks wrong and nothing
 * explains why. So the values are chosen per food rather than being a fixed
 * grid of every field.
 *
 * The fields themselves are managed at the bottom of this screen rather than
 * on one of their own. A "nutrition field" means nothing in isolation — it
 * exists to be a column on a food, and seeing the two together is what
 * explains either of them.
 */
export default function FoodSettingsScreen() {
  const router = useRouter();
  const foods = useFoods();
  const fields = useNutritionFields();
  const archivedFields = useArchivedNutritionFields();
  const { addFood, updateFood, removeFood } = useFoodActions();
  const addField = useAddNutritionField();
  const updateField = useUpdateNutritionField();
  const setFieldOnGraph = useSetNutritionFieldOnGraph();
  const archiveField = useArchiveNutritionField();
  const restoreField = useRestoreNutritionField();
  const restoreAllFields = useRestoreAllNutritionFields();
  const togglePin = useTogglePin();

  const [editing, setEditing] = useState<Food | null>(null);
  const [composing, setComposing] = useState(false);

  const [name, setName] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  /** Which fields this food carries. Absent from the set means "no data". */
  const [carried, setCarried] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});

  const beginAdd = () => {
    setEditing(null);
    setName('');
    setImageUri(null);
    // A new food starts with every field offered, because the common case is a
    // label that lists all of them. Unwanted ones are turned off individually.
    setCarried(fields.map((field) => field.id));
    setValues({});
    setComposing(true);
  };

  const beginEdit = (food: Food) => {
    setEditing(food);
    setName(food.name);
    setImageUri(food.imageUri);
    setCarried(Object.keys(food.per100g));
    setValues(
      Object.fromEntries(
        Object.entries(food.per100g).map(([id, value]) => [id, String(value)]),
      ),
    );
    setComposing(true);
  };

  const toggleCarried = (fieldId: string) =>
    setCarried((current) =>
      current.includes(fieldId)
        ? current.filter((id) => id !== fieldId)
        : [...current, fieldId],
    );

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'GreyFox needs access to your photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets.length > 0) setImageUri(result.assets[0].uri);
  };

  const save = () => {
    if (name.trim().length === 0) {
      Alert.alert('Name required', 'Give the food a name before saving.');
      return;
    }
    const per100g: Record<string, number> = {};
    for (const field of fields) {
      // Only carried fields are stored, and only when a number was actually
      // typed — a field switched on and left blank is still "no data".
      if (!carried.includes(field.id)) continue;
      const value = parseNumber(values[field.id] ?? '');
      if (value !== null) per100g[field.id] = value;
    }
    if (editing) updateFood(editing.id, name.trim(), per100g, imageUri);
    else addFood(name.trim(), per100g, imageUri);
    setComposing(false);
    setEditing(null);
  };

  const confirmRemove = (food: Food) =>
    Alert.alert(
      `Delete ${food.name}?`,
      'Meals already logged keep their numbers. Saved meals containing it will show a gap.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeFood(food.id) },
      ],
    );

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Food"
        subtitle={`Settings · ${foods.length} ingredient${foods.length === 1 ? '' : 's'}`}
      />

      {/*
        The values come before the foods.

        A food is a row of numbers under these columns, so the columns have to
        exist before the food form makes any sense. Reading the screen top to
        bottom now goes: what is measured, then what has been measured.
      */}
      <NutritionFieldsCard
        fields={fields}
        archived={archivedFields}
        onAdd={addField}
        onUpdate={updateField}
        onSetOnGraph={setFieldOnGraph}
        onArchive={archiveField}
        onRestore={restoreField}
        onRestoreAll={restoreAllFields}
      />

      {foods.length === 0 && !composing ? (
        <Card>
          <EmptyState
            icon={<ForkKnifeIcon size={28} color={colors.textFaint} />}
            title="No foods yet"
            hint="Save what you eat often, with its values per 100 g, and logging becomes a weight."
          />
        </Card>
      ) : (
        <PinnedGroups
          kind="food"
          items={foods}
          pinnedLabel="Favourites"
          restLabel="All ingredients"
          renderItem={(food, isPinned) => (
            <Card>
              <View style={styles.foodRow}>
                {food.imageUri ? (
                  <Image source={{ uri: food.imageUri }} style={styles.thumb} />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <ForkKnifeIcon size={18} color={colors.textFaint} />
                  </View>
                )}

                <View style={styles.foodText}>
                  <Text style={styles.foodName}>{food.name}</Text>
                  <Text style={styles.foodValues} numberOfLines={2}>
                    {fields
                      .filter((field) => food.per100g[field.id] !== undefined)
                      .map((field) => `${food.per100g[field.id]} ${field.unit}`)
                      .join('  ·  ')}
                  </Text>
                  <Text style={styles.per}>per 100 g</Text>
                </View>

                <PinButton
                  pinned={isPinned}
                  label={food.name}
                  onPress={() => togglePin('food', food.id)}
                />
                <Pressable
                  onPress={() => beginEdit(food)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${food.name}`}
                >
                  <PencilSimpleIcon size={16} color={colors.accent} />
                </Pressable>
                <Pressable
                  onPress={() => confirmRemove(food)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${food.name}`}
                >
                  <TrashIcon size={16} color={colors.warm} />
                </Pressable>
              </View>
            </Card>
          )}
        />
      )}

      {composing ? (
        <Card>
          <CardLabel>{editing ? 'Edit food' : 'New food'}</CardLabel>

          <View style={styles.form}>
            <TextInput
              style={styles.nameInput}
              value={name}
              onChangeText={setName}
              placeholder="Chicken breast"
              placeholderTextColor={colors.textFaint}
              accessibilityLabel="Food name"
            />

            <Pressable
              style={styles.imagePicker}
              onPress={pickImage}
              accessibilityRole="button"
              accessibilityLabel="Add a photo"
            >
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.preview} />
              ) : (
                <>
                  <ImageIcon size={18} color={colors.accent} />
                  <Text style={styles.imageLabel}>Add a photo</Text>
                </>
              )}
            </Pressable>

            <Text style={styles.formHint}>Which values does it carry?</Text>
            <View style={styles.chips}>
              {fields.map((field) => {
                const on = carried.includes(field.id);
                return (
                  <Pressable
                    key={field.id}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() => toggleCarried(field.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${field.name}${on ? ', tracked' : ', not tracked'}`}
                  >
                    <Text style={[styles.chipLabel, on && { color: colors.accent }]}>
                      {field.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {carried.length === 0 ? (
              <Text style={styles.warning}>
                Pick at least one value, or this food adds nothing to a meal.
              </Text>
            ) : (
              <View style={styles.fieldGrid}>
                {fields
                  .filter((field) => carried.includes(field.id))
                  .map((field) => (
                    <View key={field.id} style={styles.field}>
                      <Text style={styles.fieldLabel}>
                        {field.name.toUpperCase()}
                        {field.unit === 'kcal' ? '' : ` (${field.unit})`}
                      </Text>
                      <TextInput
                        style={styles.fieldInput}
                        value={values[field.id] ?? ''}
                        onChangeText={(text) =>
                          setValues((current) => ({ ...current, [field.id]: text }))
                        }
                        keyboardType="decimal-pad"
                        placeholder="—"
                        placeholderTextColor={colors.textFaint}
                        accessibilityLabel={`${field.name} per 100 grams`}
                      />
                    </View>
                  ))}
              </View>
            )}

            <Text style={styles.perHint}>Per 100 g, as written on the label.</Text>

            <View style={styles.actions}>
              <Button
                variant="secondary"
                label="Cancel"
                onPress={() => { setComposing(false); setEditing(null); }}
                style={styles.action}
              />
              <Button label={editing ? 'Save' : 'Add food'} onPress={save} style={styles.action} />
            </View>
          </View>
        </Card>
      ) : (
        <AddButton label="Add food" onPress={beginAdd} />
      )}

      {/*
        Meals used to be one sentence of prose at the foot of the screen, which
        made a whole other screen read as a footnote. It is a section like the
        others now — its own card, its own row, its own way in.
      */}
      <Card>
        <CardLabel>Meals</CardLabel>
        <Row
          label="Saved meals"
          sub="Combine ingredients into a recipe you can log in one tap"
          icon={<BookmarkSimpleIcon size={17} color={colors.textSecondary} />}
          onPress={() => router.push('/(tabs)/settings/meals')}
        />
      </Card>

      <Text style={styles.note}>
        Foods are the ingredients. Combine them into repeatable recipes under
        Meals, or pick them one by one when logging a day.
      </Text>

      {/*
        What the three controls on each Values tracked row do. Two of them are
        icons with no label, and the difference between archiving and deleting
        is the single most important thing to understand here — get it wrong
        and you would expect months of meals to disappear.
      */}
      <Card>
        <CardLabel>What the controls do</CardLabel>

        <Legend
          icon={<PencilSimpleIcon size={16} color={colors.accent} />}
          title="Edit"
          body="Rename the value, choose its unit, set a daily target and pick its colour. The colour is what identifies it everywhere — the dot on Today, its slice of the bar, its line on the chart."
        />
        <Legend
          icon={<ArchiveIcon size={16} color={colors.textSecondary} />}
          title="Archive"
          body="Hides it from Today and from foods without touching a single meal you have logged. Past charts keep it, and it can be restored above. This is not delete, and there is no delete."
        />
        <Legend
          icon={<ChartLineUpIcon size={16} color={colors.textSecondary} />}
          title="Show on graph"
          body="Whether it is drawn on the Home chart. Turning it off leaves it fully active on Today — it just stops competing for space on a chart that is already carrying several lines."
        />
      </Card>
    </Screen>
  );
}

/** One row of the control legend: an icon, a name, and what it actually does. */
function Legend({
  icon, title, body,
}: {
  icon: ReactNode;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.legend}>
      <View style={styles.legendIcon}>{icon}</View>
      <View style={styles.legendText}>
        <Text style={styles.legendTitle}>{title}</Text>
        <Text style={styles.legendBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  legendIcon: {
    width: 30, height: 30, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  legendText: { flex: 1, gap: 2 },
  legendTitle: { ...typography.label, fontWeight: '600', color: colors.text },
  legendBody: { ...typography.caption, color: colors.textMuted, lineHeight: 16 },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  thumb: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.inset },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  foodText: { flex: 1, gap: 2 },
  foodName: { ...typography.row, fontWeight: '500', color: colors.text },
  foodValues: {
    ...typography.caption,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  per: { ...typography.caption, fontSize: 9.5, color: colors.textFaint },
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
  imagePicker: {
    height: 84,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    overflow: 'hidden',
  },
  preview: { width: '100%', height: '100%' },
  imageLabel: { ...typography.caption, color: colors.accent },
  formHint: { ...typography.cardLabel, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  chipLabel: { fontSize: 12.5, color: colors.textSecondary },
  warning: { ...typography.caption, color: colors.warm },
  fieldGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  field: { width: '47%', flexGrow: 1, gap: 4 },
  fieldLabel: { ...typography.caption, fontSize: 9.5, color: colors.textMuted },
  fieldInput: {
    ...typography.value,
    color: colors.text,
    textAlign: 'center',
    paddingVertical: 9,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    fontVariant: ['tabular-nums'],
  },
  perHint: { ...typography.caption, fontSize: 9.5, color: colors.textFaint },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
