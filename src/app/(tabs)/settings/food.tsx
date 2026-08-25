import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ForkKnifeIcon, ImageIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, Screen, ScreenHeader,
} from '@/components';
import { useFoodActions, useFoods, useNutritionFields } from '@/features/nutrition';
import { parseNumber } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food } from '@/types';

/**
 * The food library.
 *
 * Everything is stored **per 100 g**, which is how nutrition labels are
 * written and the only way one saved entry can cover every portion. Logging a
 * meal then needs a weight and nothing else — the app does the arithmetic,
 * every time, instead of the user doing it daily and rounding differently.
 *
 * The form is built from the user's own nutrition fields, so adding Potassium
 * in Settings means every food can carry potassium and every meal totals it,
 * with no code change.
 */
export default function FoodSettingsScreen() {
  const foods = useFoods();
  const fields = useNutritionFields();
  const { addFood, updateFood, removeFood } = useFoodActions();

  const [editing, setEditing] = useState<Food | null>(null);
  const [composing, setComposing] = useState(false);

  const [name, setName] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});

  const beginAdd = () => {
    setEditing(null);
    setName('');
    setImageUri(null);
    setValues({});
    setComposing(true);
  };

  const beginEdit = (food: Food) => {
    setEditing(food);
    setName(food.name);
    setImageUri(food.imageUri);
    setValues(
      Object.fromEntries(
        Object.entries(food.per100g).map(([id, value]) => [id, String(value)]),
      ),
    );
    setComposing(true);
  };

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
      const value = parseNumber(values[field.id] ?? '');
      if (value !== null) per100g[field.id] = value;
    }
    if (editing) updateFood(editing.id, name.trim(), per100g, imageUri);
    else addFood(name.trim(), per100g, imageUri);
    setComposing(false);
    setEditing(null);
  };

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Food"
        subtitle={`Settings · ${foods.length} saved`}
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
        foods.map((food) => (
          <Card key={food.id}>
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

              <Pressable
                onPress={() => beginEdit(food)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${food.name}`}
              >
                <PencilSimpleIcon size={16} color={colors.accent} />
              </Pressable>
              <Pressable
                onPress={() => removeFood(food.id)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${food.name}`}
              >
                <TrashIcon size={16} color={colors.warm} />
              </Pressable>
            </View>
          </Card>
        ))
      )}

      {composing ? (
        <Card highlighted>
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

            <Text style={styles.formHint}>Values per 100 g</Text>

            <View style={styles.fieldGrid}>
              {fields.map((field) => (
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

      <Text style={styles.note}>
        Saved foods appear when logging a meal: pick one, type the weight, and
        every value scales from its per-100 g figures.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
