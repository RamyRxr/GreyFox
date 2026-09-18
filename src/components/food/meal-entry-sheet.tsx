import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BookmarkSimpleIcon, ForkKnifeIcon, PlusIcon, SparkleIcon, TrashIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { NUTRITION_UNITS } from '../ui/add-field-dialog';
import { PortionEditor, toItems, toPortions, type Portion } from './portion-editor';
import { SectionDivider } from '../layout/section-divider';
import { TextField } from '../ui/text-field';
import { WindowFrame } from '../layout/window-frame';
import { parseNumber } from '@/lib';
import { totalsForItems } from '@/features/nutrition';
import { categoryColors, colors, layout, radius, spacing, typography } from '@/theme';
import type { Food, Meal, MealItem, NutritionField, SavedMeal } from '@/types';

/** How many foods are spelled out on one line of the contents. */
const PER_LINE = 3;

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
  /** Creates a nutrition value without leaving this window. */
  onAddField: (
    name: string, unit: string, color: string, dailyTarget: number | null,
  ) => string;
}

/**
 * Logging one meal — a window, not a panel.
 *
 * It used to unfold inside the meals list, which pushed the meals it was
 * about down the screen and left you composing in a form with no edges. A
 * meal is a task with a beginning and an end; it gets its own surface and a
 * Save that closes it.
 *
 * **The head reads like a record, not like a form.** A name row, a rule, and
 * then what is actually on the plate — written out in words rather than left
 * to be inferred from the cards further down. The contents line is the one
 * thing that tells two versions of "Lunch" apart, and it was only visible by
 * scrolling to the section that produces it.
 *
 * The order below is the order the questions are asked in: what is this, what
 * does it come to, where do I start from, what is in it.
 */
export function MealEntrySheet({
  visible, meal, fields, foods, savedMeals,
  onClose, onSave, onSaveRecipe, onDelete, onAddFood, onAddField,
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

  const [addingField, setAddingField] = useState(false);

  const [fieldName, setFieldName] = useState('');
  const [fieldUnit, setFieldUnit] = useState<string>('g');
  const [fieldTarget, setFieldTarget] = useState('');

  /**
   * Loads a saved recipe into the form.
   *
   * Its items are copied in, not referenced: what gets logged is a record of
   * this day, and editing the recipe next month must not rewrite it. Only an
   * empty name is filled, so choosing a second recipe cannot quietly rename a
   * meal you have already described.
   *
   * Named `apply`, not `use` — the React Compiler treats a `use*` function
   * called from an onPress as an illegal hook call, and once crashed this very
   * sheet for it.
   */
  const applySavedMeal = (saved: SavedMeal) => {
    setPortions(toPortions(saved.items));
    setName((current) => (current.trim().length > 0 ? current : saved.name));
  };

  const items = toItems(portions);
  const portionTotals = totalsForItems(items, foods);

  /*
    Only the values this meal's foods actually carry.

    Listing every field in the app put a column of dashes under a meal of oats
    for sodium, water and everything else it has nothing to say about. A field
    appears when something in the meal contributes to it — which is also what
    makes "New value" meaningful: it adds a field to the library, and the
    moment a food carries it, it shows up here on its own.

    Declared *after* `portionTotals`, which is not a style preference: reading
    it above its declaration typechecks cleanly, because the reference sits
    inside the callback passed to `filter` and TypeScript cannot know that runs
    immediately. It crashed on first render instead.
  */
  const shown = fields.filter((field) => (portionTotals[field.id] ?? 0) > 0);

  /*
    What is on the plate, in words, three to a line.

    Read from `portions` rather than from the saved meal, so it answers for the
    draft being edited — add a food and the line grows before anything is
    saved. A weight still being typed reads as whatever is in the box.
  */
  const contents = portions.map((portion) => {
    const food = foods.find((candidate) => candidate.id === portion.foodId);
    // A food deleted from the library leaves a visible gap rather than
    // silently shrinking the meal.
    return `${food ? food.name : 'Removed food'} ${portion.grams || 0} g`;
  });
  const contentLines: string[][] = [];
  for (let index = 0; index < contents.length; index += PER_LINE) {
    contentLines.push(contents.slice(index, index + PER_LINE));
  }

  const commitField = () => {
    const trimmed = fieldName.trim();
    if (trimmed.length === 0) return;
    onAddField(
      trimmed,
      fieldUnit,
      categoryColors[fields.length % categoryColors.length],
      parseNumber(fieldTarget),
    );
    setFieldName('');
    setFieldUnit('g');
    setFieldTarget('');
    setAddingField(false);
  };

  /*
    A meal is saved as its foods. Nothing else.

    This used to assemble a `values` map, letting a hand-typed figure beat the
    computed one. That is gone: a meal's totals *are* the sum of what is in it,
    so correcting a food corrects every meal containing it. A value with no
    food behind it is a different record — "Add a food" on the meals window,
    which logs one food at one weight.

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
      footer={
        <>
          <Button
            variant="secondary"
            label="Cancel"
            onPress={onClose}
            style={styles.action}
          />
          <Button
            label={meal ? 'Save meal' : 'Add meal'}
            onPress={() => canSave && save()}
            style={[styles.action, !canSave && styles.disabled]}
          />
        </>
      }
    >
      {/*
        The head of a record: what it is called, a note about it, a rule, and
        then what is in it.

        These used to be two labelled boxes stacked in a panel, which made
        naming a meal feel like filling in a form. Naming the field in front of
        the input instead — "Name of the meal :" — says the same thing in a
        line rather than a box, and leaves the rule free to separate what you
        typed from what the app worked out.
      */}
      <View style={styles.head}>
        <View style={styles.nameRow}>
          <Text style={styles.headLabel}>Name of the meal :</Text>
          <TextField
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder="Usual breakfast"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Meal name"
          />
        </View>

        <TextField
          style={styles.noteInput}
          value={description}
          onChangeText={setDescription}
          placeholder="Add a note — where it was from, how it went"
          placeholderTextColor={colors.textFaint}
          multiline
          accessibilityLabel="A note about this meal"
        />

        <View style={styles.rule} />

        {/*
          Three foods to a line, and then the next line.

          One long wrapping sentence of ingredients is unreadable at a glance,
          which is the only way this line is ever read. Grouping them keeps the
          weights in columns the eye can scan.
        */}
        {contentLines.length === 0 ? (
          <Text style={styles.contentsEmpty}>
            <Text style={styles.headLabel}>What is in this meal : </Text>
            nothing yet — pick foods below.
          </Text>
        ) : (
          contentLines.map((line, index) => (
            <Text key={line.join()} style={styles.contentsLine}>
              {index === 0 ? (
                <Text style={styles.headLabel}>What is in this meal : </Text>
              ) : null}
              {line.join('  ·  ')}
            </Text>
          ))
        )}
      </View>

      {/*
        What it comes to, directly under what it is.

        It sat at the bottom, under the food cards, which put the one figure
        you open a logged meal to check at the very end of the window.
      */}
      <View style={styles.section}>
        <View style={styles.labelRow}>
          <SectionDivider
            label="What it comes to"
            icon={<SparkleIcon size={13} color={colors.textSecondary} />}
          />
          {addingField ? null : (
            <Pressable
              style={styles.newValue}
              onPress={() => setAddingField(true)}
              accessibilityRole="button"
              accessibilityLabel="Add a new value"
            >
              <PlusIcon size={11} color={colors.accent} />
              <Text style={styles.newValueLabel}>New value</Text>
            </Pressable>
          )}
        </View>

        {addingField ? (
          <View style={styles.newField}>
            <View style={styles.pairRow}>
              <View style={[styles.inputBox, styles.grow]}>
                <TextField
                  style={styles.input}
                  value={fieldName}
                  onChangeText={setFieldName}
                  placeholder="Fibre, Sodium…"
                  placeholderTextColor={colors.textFaint}
                  accessibilityLabel="New value name"
                />
              </View>
              <View style={[styles.inputBox, styles.targetBox]}>
                <TextField
                  style={[styles.input, styles.numeric]}
                  value={fieldTarget}
                  onChangeText={setFieldTarget}
                  placeholder="—"
                  placeholderTextColor={colors.textFaint}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Daily target for the new value"
                />
                <Text style={styles.unit}>{fieldUnit}</Text>
              </View>
            </View>

            <View style={styles.units}>
              {NUTRITION_UNITS.map((option) => {
                const selected = option === fieldUnit;
                return (
                  <Pressable
                    key={option}
                    style={[styles.unitChip, selected && styles.unitChipOn]}
                    onPress={() => setFieldUnit(option)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Measure in ${option}`}
                  >
                    <Text style={[styles.unitLabel, selected && styles.unitLabelOn]}>
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.newFieldActions}>
              <Button
                variant="secondary"
                label="Cancel"
                onPress={() => setAddingField(false)}
                style={styles.action}
              />
              <Button
                label="Create"
                onPress={commitField}
                style={[
                  styles.action,
                  fieldName.trim().length === 0 && styles.disabled,
                ]}
              />
            </View>
          </View>
        ) : null}

        {/*
          What this meal comes to — read, not typed.

          These used to be editable boxes with the computed figure as a
          placeholder, so a meal's totals looked like something you enter. They
          are not: a meal's totals *are* the sum of its foods, which is why
          correcting a food corrects every meal containing it. The number moves
          when the weights below move, and nowhere else.
        */}
        {shown.length > 0 ? (
          <View style={styles.totalsCard}>
            {shown.map((field) => (
              <View key={field.id} style={styles.totalsColumn}>
                <Text style={styles.totalsValue}>
                  {Math.round((portionTotals[field.id] ?? 0) * 10) / 10}
                </Text>
                <View style={[styles.totalsRule, { backgroundColor: field.color }]} />
                <Text style={styles.totalsName} numberOfLines={1}>{field.name}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.totalsEmpty}>
            Add a food below and its values appear here.
          </Text>
        )}
      </View>

      {savedMeals.length > 0 ? (
        <View style={styles.section}>
          <SectionDivider
            label="Start from a recipe"
            icon={<BookmarkSimpleIcon size={13} color={colors.textSecondary} />}
          />
          <View style={styles.savedRow}>
            {savedMeals.map((saved) => (
              <Pressable
                key={saved.id}
                style={styles.savedChip}
                onPress={() => applySavedMeal(saved)}
                accessibilityRole="button"
                accessibilityLabel={`Use ${saved.name}`}
              >
                <BookmarkSimpleIcon size={12} color={colors.accent} />
                <Text style={styles.savedChipLabel}>{saved.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/*
        Always shown, never gated on the library having something in it.

        This used to be wrapped in `foods.length > 0`, which hid the editor
        *and the "New food" button inside it* on a fresh install — so the one
        screen that can add your first food was unreachable until you already
        had one. `PortionEditor` renders that button from `onAddFood` alone, so
        an empty library simply shows the way out of being empty.
      */}
      <View style={styles.section}>
        <SectionDivider
          label="What is in it"
          icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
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

      {/*
        Two things you can do to this meal that are not "save it".

        Both are outlined rather than filled, and both sit above the footer
        rather than in it: the footer is the way out of this window, and a
        button that keeps you here does not belong beside one that leaves.
      */}
      {items.length > 0 || onDelete ? (
        <View style={styles.extras}>
          {items.length > 0 ? (
            <Pressable
              style={styles.extra}
              onPress={() => onSaveRecipe(name.trim() || 'Saved meal', items)}
              accessibilityRole="button"
            >
              <BookmarkSimpleIcon size={13} color={colors.accent} />
              <Text style={styles.extraLabel}>Save this as a meal</Text>
            </Pressable>
          ) : null}

          {onDelete ? (
            <Pressable
              style={[styles.extra, styles.extraWarm]}
              onPress={confirmDelete}
              accessibilityRole="button"
              accessibilityLabel="Delete this meal from the day"
            >
              <TrashIcon size={13} color={colors.warm} />
              <Text style={[styles.extraLabel, styles.extraLabelWarm]}>Delete</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </WindowFrame>
  );
}

const styles = StyleSheet.create({
  /* The record head: name, note, rule, contents. */
  head: { gap: 6, paddingHorizontal: spacing.xs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headLabel: { ...typography.caption, fontSize: 12.5, color: colors.textMuted },
  /*
    No border. A box around a heading tells you to enter data into something
    the label in front of it has already explained — and the name is optional
    anyway: leave it and the foods name the meal themselves.
  */
  nameInput: {
    flex: 1,
    ...typography.row,
    fontSize: 16.5,
    fontWeight: '600',
    color: colors.text,
    paddingVertical: spacing.xs,
  },
  noteInput: {
    ...typography.caption,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    paddingVertical: 0,
  },
  /*
    The rule under the head.

    Dashed, to say that what is below it was worked out rather than typed:
    everything above the rule is yours, the line under it is the app reading
    your foods back to you. Android draws it solid where it will not do dashes,
    which still reads as the same separation.
  */
  rule: {
    height: 1,
    marginVertical: 5,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderBottomColor: colors.divider,
  },
  contentsLine: {
    ...typography.caption,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  contentsEmpty: { ...typography.caption, fontSize: 12.5, color: colors.textFaint },
  /* A chapter break and its contents — the panel's replacement. */
  section: { gap: spacing.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  savedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  savedChipLabel: { fontSize: 12.5, fontWeight: '500', color: colors.accent },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  /* One height for every field on the form. See `layout.fieldHeight`. */
  input: {
    flex: 1,
    ...typography.row,
    fontSize: 15.5,
    color: colors.text,
    height: layout.fieldHeight,
  },
  numeric: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  pairRow: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
  targetBox: { width: 104 },
  /*
    The day-total table, at meal scale.

    Columns rather than boxed chips, each value over a rule in its own colour —
    boxing every figure made eight values read as eight separate things instead
    of one reading. Matches the day total on the meals window deliberately: the
    same shape means the same kind of number.
  */
  totalsCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  totalsColumn: { gap: 4, minWidth: 54 },
  totalsValue: { ...typography.row, color: colors.text, fontWeight: '600' },
  totalsRule: { height: 2, borderRadius: 1 },
  totalsName: { ...typography.caption, fontSize: 12, color: colors.textSecondary },
  totalsEmpty: { ...typography.caption, fontSize: 12, color: colors.textFaint },
  newValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '66',
  },
  newValueLabel: { fontSize: 12, fontWeight: '600', color: colors.accent },
  newField: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  newFieldActions: { flexDirection: 'row', gap: spacing.sm },
  units: { flexDirection: 'row', gap: 6 },
  unitChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  unitChipOn: { backgroundColor: colors.accentMuted, borderColor: colors.accent },
  unitLabel: { ...typography.label, fontWeight: '600', color: colors.textSecondary },
  unitLabelOn: { color: colors.accent },
  unit: { ...typography.caption, fontSize: 12, color: colors.textMuted, width: 28 },
  extras: { flexDirection: 'row', gap: spacing.sm },
  extra: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
  },
  extraWarm: { borderColor: colors.warm + '66' },
  extraLabel: { ...typography.label, fontSize: 13, color: colors.accent },
  extraLabelWarm: { color: colors.warm },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
});
