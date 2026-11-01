import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Button } from '../ui/button';
import { TextField } from '../ui/text-field';
import { FoodFormSheet } from './food-form-sheet';
import { FoodPicker } from './food-picker';
import { PortionEditor } from './portion-editor';
import { SheetFrame } from '../layout/sheet-frame';
import { totalsForItems } from '@/features/nutrition';
import { useStrings } from '@/i18n';
import { choosePortions, toItems, toPortions, type Portion } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { Food, MealItem, NutritionField, SavedMeal } from '@/types';

interface Props {
  visible: boolean;
  /** Null while adding, the meal being changed while editing. */
  meal: SavedMeal | null;
  foods: Food[];
  fields: NutritionField[];
  onClose: () => void;
  onSave: (name: string, items: MealItem[]) => void;
  /** Saves a food created from inside this form, without leaving it. */
  onSaveFood: (
    name: string, per100g: Record<string, number>,
    imageUri: string | null, note: string,
  ) => void;
  /** Creates a nutrition value from inside the nested food form. */
  onAddField: (name: string, unit: string) => string;
}

/**
 * Add or edit a saved meal: a name, and foods with their weights.
 *
 * Foods are chosen in the food picker, which can also add one the library is
 * missing — composing a recipe is exactly when you find out it is.
 *
 * The running totals are computed from the current draft on every render, so
 * the numbers move as weights are nudged rather than appearing only on save.
 */
export function MealFormSheet({
  visible, meal, foods, fields, onClose, onSave, onSaveFood, onAddField,
}: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.food.mealForm;

  /*
    Opened once, per meal — the caller keys this sheet on what is being edited,
    so a fresh mount does the work a reset effect otherwise would. See the same
    note on `FoodFormSheet`.
  */
  const [name, setName] = useState(meal?.name ?? '');
  const [portions, setPortions] = useState<Portion[]>(() =>
    meal ? toPortions(meal.items) : [],
  );
  const [addingFood, setAddingFood] = useState(false);
  /* The food picker is up. This sheet hides while it is — one native modal at a time. */
  const [picking, setPicking] = useState(false);
  /** Bumped on each open, so the nested form remounts fresh. See its key. */
  const [foodFormOpens, setFoodFormOpens] = useState(0);

  const items = toItems(portions);
  const totals = totalsForItems(items, foods);
  const present = fields.filter((field) => totals[field.id] !== undefined);

  const save = () => {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      Alert.alert(t.food.form.nameRequired, words.nameRequiredBody);
      return;
    }
    if (items.length === 0) {
      Alert.alert(words.emptyTitle, words.emptyBody);
      return;
    }
    onSave(trimmed, items);
  };

  return (
    /*
      Two sheets, never two open windows.

      Both of these are native `Modal`s, and React Native does not reliably
      support two mounted at once — on Android the one underneath can go blank
      or fight the newer one for the status bar. So the food form is a sibling
      rather than a child, and this sheet hides itself while that one is up.
      Hiding rather than unmounting is what keeps the half-composed meal
      waiting underneath.
    */
    <>
    <SheetFrame
      visible={visible && !addingFood && !picking}
      title={meal ? t.food.mealEntry.editTitle : t.food.mealEntry.newTitle}
      subtitle={words.subtitle}
      onClose={onClose}
      footer={
        <>
          <Button
            variant="secondary"
            label={t.common.cancel}
            onPress={onClose}
            style={styles.action}
          />
          <Button
            label={meal ? t.common.save : t.food.mealEntry.addMeal}
            onPress={save}
            style={styles.action}
          />
        </>
      }
    >
      {/*
        One raised surface per question, matching the food form. Controls laid
        straight onto the background read as a single undifferentiated column.
      */}
      <View style={styles.panel}>
        <Text style={styles.section}>{words.calledHeading}</Text>
      <View style={styles.nameBox}>
        <TextField
          style={styles.nameInput}
          value={name}
          onChangeText={setName}
          placeholder={t.food.mealEntry.namePlaceholder}
          placeholderTextColor={colors.textFaint}
          accessibilityLabel={words.nameA11y}
        />
      </View>
      </View>

      {present.length > 0 ? (
        <View style={styles.panel}>
          <Text style={styles.section}>{words.addsUpHeading}</Text>
        <View style={styles.totals}>
          {present.map((field) => (
            <View key={field.id} style={styles.pill}>
              <View style={[styles.pillDot, { backgroundColor: field.color }]} />
              <Text style={styles.pillText}>
                {t.format.count(totals[field.id], 0)} {field.unit}
              </Text>
            </View>
          ))}
        </View>
        </View>
      ) : null}

      <View style={styles.card}>
        <PortionEditor
          foods={foods}
          fields={fields}
          portions={portions}
          onChange={setPortions}
          totals={totals}
          label={words.inItHeading}
          onChooseFoods={() => setPicking(true)}
          showTotals={false}
        />
      </View>

      <Text style={styles.note}>{t.food.mealStoresFoods}</Text>

    </SheetFrame>

    {/*
      Keyed on how many times it has been opened, so each open starts blank
      while the key stays put on the way out — a key that changed on close
      would swap the mounted sheet for a fresh hidden one and the closing
      animation would never play.
    */}
    <FoodPicker
      visible={visible && picking && !addingFood}
      multiple
      foods={foods}
      fields={fields}
      selectedIds={portions.map((portion) => portion.foodId)}
      onPick={(ids) => { setPortions((current) => choosePortions(current, ids)); setPicking(false); }}
      onClose={() => setPicking(false)}
      onAddFood={() => { setFoodFormOpens((n) => n + 1); setAddingFood(true); }}
    />

    <FoodFormSheet
      key={`nested-food-${foodFormOpens}`}
      visible={addingFood}
      food={null}
      fields={fields}
      onClose={() => setAddingFood(false)}
      onSave={(foodName, per100g, imageUri, note) => {
        onSaveFood(foodName, per100g, imageUri, note);
        setAddingFood(false);
      }}
      onAddField={onAddField}
    />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  section: {
    ...typography.caption,
    fontSize: 12,
    letterSpacing: 0.7,
    color: t.colors.textMuted,
    paddingLeft: 1,
  },
  nameBox: {
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  /* One height for every field on the form. See `t.layout.fieldHeight`. */
  nameInput: {
    ...typography.row,
    fontSize: 15.5,
    color: t.colors.text,
    height: t.layout.fieldHeight,
  },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  card: {
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  panel: {
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingTop: t.spacing.sm,
  },
  action: { flex: 1 },
}));
