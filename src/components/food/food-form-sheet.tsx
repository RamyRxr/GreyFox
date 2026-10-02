import { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Animated from 'react-native-reanimated';
import {
  CaretDownIcon, CheckIcon, ForkKnifeIcon, ImageIcon, PlusIcon, ScalesIcon, XIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { ColorHoneycomb } from '../ui/color-honeycomb';
import { Field } from '../ui/field';
import { NUTRITION_UNITS } from '../ui/add-field-dialog';
import { SectionDivider } from '../layout/section-divider';
import { TextField } from '../ui/text-field';
import { PANEL_MOTION } from '../layout/card-motion';
import { WindowFrame } from '../layout/window-frame';
import { parseNumber } from '@/lib';
import { categoryColors, colors, makeStyles, typography } from '@/theme';
import type { Food, NutritionField } from '@/types';

interface Props {
  visible: boolean;
  /** Null while adding, the food being changed while editing. */
  food: Food | null;
  fields: NutritionField[];
  onClose: () => void;
  onSave: (
    name: string, per100g: Record<string, number>,
    imageUri: string | null, note: string,
  ) => void;
  /**
   * Creates a value that does not exist yet, without leaving this form.
   *
   * Takes everything Settings -> Nutrition asks for, because a value made here
   * is the same object: it gets a colour on the Today grid and a line on the
   * Home chart either way, and one created in a hurry with neither is a value
   * you have to go and finish somewhere else.
   */
  onAddField: (
    name: string, unit: string, color: string, dailyTarget: number | null,
  ) => string;
}

/**
 * Add or edit a food — its name, a photo, and its values per 100 g.
 *
 * **A window, and chapter breaks rather than panels.** It was a full-screen
 * sheet of three raised boxes, which made filling in one food feel like being
 * sent somewhere to complete a record. It is three short questions; it opens
 * over what you were doing, at the same width as every other window, and the
 * sections are separated by rules instead of walls.
 *
 * **The values are a grid, not a list of boxed rows.** One row per value —
 * dot, name, a bordered box, a stranded unit — stacked a box inside a card
 * inside a panel, and eight of them ran off the bottom of the screen. The grid
 * is the same shape the day total and a meal's summary use: the name, a rule
 * in the value's colour, then the figure. The only difference here is that the
 * figure is typed rather than read.
 *
 * **A missing value can be created from here.** Typing in a food is exactly
 * when you discover the label lists something you never set up, and being sent
 * to another screen to add it means losing everything typed so far.
 */
export function FoodFormSheet({
  visible, food, fields, onClose, onSave, onAddField,
}: Props) {
  const styles = useStyles();

  /*
    Opened once, per food.

    The caller gives this sheet a `key` that changes with what is being edited,
    so every open is a fresh mount and these initialisers run again. That is
    why there is no "reset the form when it opens" effect: an effect that
    writes state during render is a cascade, and remounting says the same thing
    without one.
  */
  const [name, setName] = useState(food?.name ?? '');
  const [imageUri, setImageUri] = useState<string | null>(food?.imageUri ?? null);
  const [note, setNote] = useState(food?.note ?? '');
  /** Which fields this food carries. Absent means "no data", not zero. */
  const [carried, setCarried] = useState<string[]>(() =>
    food
      ? Object.keys(food.per100g)
      // A new food starts with every value offered, because the common case is
      // a label that lists all of them. Unwanted ones are switched off.
      : fields.map((field) => field.id),
  );
  const [values, setValues] = useState<Record<string, string>>(() =>
    food
      ? Object.fromEntries(
          Object.entries(food.per100g).map(([id, value]) => [id, String(value)]),
        )
      : {},
  );
  /** Which cell has the caret, so its border can say so. */
  const [focused, setFocused] = useState<string | null>(null);

  const [addingField, setAddingField] = useState(false);
  const [fieldName, setFieldName] = useState('');
  const [fieldUnit, setFieldUnit] = useState<string>('g');
  /** Whether the unit list is open. It is a select, not a row of buttons. */
  const [unitsOpen, setUnitsOpen] = useState(false);
  // Typed as string, not inferred: `categoryColors` is a const tuple.
  const [fieldColor, setFieldColor] = useState<string>(categoryColors[0]);

  const toggleCarried = (fieldId: string) =>
    setCarried((current) =>
      current.includes(fieldId)
        ? current.filter((id) => id !== fieldId)
        : [...current, fieldId],
    );

  /*
    The library is another app, and another app can fail. A rejection escaping
    an `onPress` handler is nothing at all in a release build — the picker
    would not open and the form would say nothing — so it is caught and named,
    the same way the exercise photos are (see `pickMedia`).
  */
  const pickImage = async () => {
    try {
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
    } catch (cause) {
      Alert.alert(
        'Could not open your library',
        cause instanceof Error ? cause.message : String(cause),
      );
    }
  };

  const commitField = () => {
    const trimmed = fieldName.trim();
    if (trimmed.length === 0) return;
    // Carry it straight away. Creating a value here means you are about to
    // type a number into it, and leaving the new chip switched off gave it
    // nowhere to be typed — the one value excluded by default was the one
    // just asked for.
    /*
      No daily target from here.

      This form used to ask for one, in a box beside the name that looked
      exactly like the per-100 g boxes below it — so the commonest mistake was
      typing the food's protein into the *goal* for protein. A goal is a fact
      about your week, not about a chicken breast. Settings → Nutrition owns
      it, and so does the target box on the Today cell.
    */
    const id = onAddField(trimmed, fieldUnit, fieldColor, null);
    setCarried((current) => (current.includes(id) ? current : [...current, id]));
    setFieldName('');
    setFieldUnit('g');
    setUnitsOpen(false);
    setFieldColor(categoryColors[0]);
    setAddingField(false);
  };

  const save = () => {
    if (name.trim().length === 0) {
      Alert.alert('Name required', 'Give the food a name before saving.');
      return;
    }

    /*
      Start from what this form cannot see.

      `fields` is the *live* list, so an archived value is not in it — and the
      store replaces `per100g` wholesale rather than merging. Rebuilding purely
      from `fields` therefore deleted every archived value from a food the next
      time it was edited, however unrelated the edit. Archiving is supposed to
      hide a value, not destroy the numbers recorded under it.
    */
    const active = new Set(fields.map((field) => field.id));
    const per100g: Record<string, number> = {};
    for (const [id, value] of Object.entries(food?.per100g ?? {})) {
      if (!active.has(id)) per100g[id] = value;
    }

    for (const field of fields) {
      // Only carried fields are stored, and only when a number was actually
      // typed — a value switched on and left blank is still "no data".
      if (!carried.includes(field.id)) continue;
      const parsed = parseNumber(values[field.id] ?? '');
      if (parsed !== null) per100g[field.id] = parsed;
    }
    onSave(name.trim(), per100g, imageUri, note.trim());
  };

  return (
    <WindowFrame
      visible={visible}
      title={food ? 'Edit food' : 'New food'}
      subtitle="A name, a photo if you want one, and what is on the label"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" label="Cancel" onPress={onClose} style={styles.action} />
          <Button label={food ? 'Save changes' : 'Add food'} onPress={save} style={styles.action} />
        </>
      }
    >
      {/*
        The photo beside the name, at the end of its line.

        It had a line of its own next to the note, which gave the least
        important thing on the form its own row. A food is recognised by its
        name and its picture together — they belong on the same line, and the
        square is the one thing here whose size is fixed, so it takes the end
        of the row and the name takes the rest.
      */}
      <View style={styles.head}>
        <View style={styles.identity}>
          <View style={styles.grow}>
            <Field
              label="What is it called"
              size="title"
              value={name}
              onChangeText={setName}
              placeholder="Chicken breast"
              accessibilityLabel="Food name"
            />
          </View>

          {/*
            Tap the square to pick a photo or replace it; the cross removes it.
            Either way it is the app's own copy that changes — the photo in
            the gallery is never touched (see `db/media-files.ts`).
          */}
          <View>
            <Pressable
              style={styles.imagePicker}
              onPress={pickImage}
              accessibilityRole="button"
              accessibilityLabel={imageUri ? 'Replace the photo' : 'Add a photo'}
            >
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.preview} />
              ) : (
                <>
                  <ImageIcon size={17} color={colors.accent} />
                  <Text style={styles.imageHint}>Photo</Text>
                </>
              )}
            </Pressable>
            {imageUri ? (
              <Pressable
                style={styles.removeImage}
                onPress={() => setImageUri(null)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Remove the photo"
              >
                <XIcon size={10} color={colors.text} weight="bold" />
              </Pressable>
            ) : null}
          </View>
        </View>

        <Field
          label="Note — optional"
          value={note}
          onChangeText={setNote}
          placeholder="Brand, shop, how it is cooked…"
          accessibilityLabel="Note about this food"
        />
      </View>

      <SectionDivider
        label="Which values it carries"
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        value={carried.length > 0 ? String(carried.length) : undefined}
      />

      {/*
        A rule in the value's colour under each chip, rather than a dot beside
        the name. The dot was a 6pt circle doing the identifying, set against a
        filled pill that already had a background — two roundels in one chip.
        An underline carries the same colour at the width of the word it
        belongs to, and it is the shape the value wears everywhere else.
      */}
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
              accessibilityLabel={`${field.name}${on ? ', carried' : ', not carried'}`}
            >
              <Text style={[styles.chipLabel, on && styles.chipLabelOn]}>
                {field.name}
              </Text>
              <View
                style={[
                  styles.chipRule,
                  { backgroundColor: on ? field.color : colors.divider },
                ]}
              />
            </Pressable>
          );
        })}

        {addingField ? null : (
          <Pressable
            style={styles.addValue}
            onPress={() => setAddingField(true)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Add a new nutrition value"
          >
            <PlusIcon size={14} color={colors.accent} weight="bold" />
          </Pressable>
        )}
      </View>

      {addingField ? (
        <Animated.View
          entering={PANEL_MOTION.entering}
          exiting={PANEL_MOTION.exiting}
          style={styles.newField}
        >
          <View style={styles.newFieldHead}>
            <Text style={styles.newFieldTitle}>NEW NUTRITION</Text>
            <Pressable
              onPress={() => setAddingField(false)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Cancel new nutrition"
            >
              <XIcon size={14} color={colors.textMuted} />
            </Pressable>
          </View>

          {/*
            A name and the unit it is measured in. Nothing else.

            The second box on this line used to be a daily *target*, sitting a
            few points above the per-100 g boxes and looking exactly like them
            — so the commonest mistake was typing the food's protein into the
            goal for protein. A goal is a fact about your week, not about a
            chicken breast, and this form has no business asking for one.
          */}
          <View style={styles.newFieldRow}>
            <View style={styles.newNameBox}>
              <TextField
                style={styles.newNameInput}
                value={fieldName}
                onChangeText={setFieldName}
                placeholder="Sodium, Fibre…"
                placeholderTextColor={colors.textFaint}
                accessibilityLabel="New nutrition name"
              />
            </View>

            {/*
              A select, not four buttons.

              The four units were laid out permanently, which gave the least
              consequential answer on the form a row of its own and made "g" —
              one character, and the answer nine times out of ten — as loud as
              the name. Closed list still: Today groups values by unit to
              decide which bars to draw, so a typo of "gr" for "g" would
              silently split one value across two bars that each look whole.
            */}
            <Pressable
              style={[styles.select, unitsOpen && styles.selectOn]}
              onPress={() => setUnitsOpen((current) => !current)}
              accessibilityRole="button"
              accessibilityState={{ expanded: unitsOpen }}
              accessibilityLabel={`Measured in ${fieldUnit}. Tap to change.`}
            >
              <Text style={styles.selectValue}>{fieldUnit}</Text>
              <CaretDownIcon size={11} color={colors.accent} />
            </Pressable>
          </View>

          {unitsOpen ? (
            <Animated.View
              entering={PANEL_MOTION.entering}
              exiting={PANEL_MOTION.exiting}
              style={styles.options}
            >
              {NUTRITION_UNITS.map((option) => {
                const selected = option === fieldUnit;
                return (
                  <Pressable
                    key={option}
                    style={[styles.option, selected && styles.optionOn]}
                    onPress={() => { setFieldUnit(option); setUnitsOpen(false); }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Measure in ${option}`}
                  >
                    <Text style={[styles.optionLabel, selected && styles.optionLabelOn]}>
                      {option}
                    </Text>
                    {selected ? (
                      <CheckIcon size={11} color={colors.accent} weight="bold" />
                    ) : null}
                  </Pressable>
                );
              })}
            </Animated.View>
          ) : null}

          <ColorHoneycomb value={fieldColor} onChange={setFieldColor} />

          <Text style={styles.newFieldHint}>
            The colour is what identifies it on Today and on the chart. Its
            daily goal, if it gets one, is set in Settings.
          </Text>

          <Button
            label="Create nutrition"
            onPress={commitField}
            style={fieldName.trim().length === 0 ? styles.disabled : undefined}
          />
        </Animated.View>
      ) : null}

      <SectionDivider
        label="Per 100 g"
        icon={<ScalesIcon size={13} color={colors.textSecondary} />}
        caption="As written on the label. Every portion is scaled from these."
      />

      {carried.length === 0 ? (
        <Text style={styles.warning}>
          Pick at least one value above, or this food adds nothing to a meal.
        </Text>
      ) : (
        /*
          The day total's shape, with the figure typed instead of read.

          Name, a rule in the value's colour, then the number. Three across, so
          eight values are three lines rather than eight — and the cell itself
          is the input, which is what removes the box-inside-a-card-inside-a-
          panel the old rows were built from.
        */
        <View style={styles.grid}>
          {fields
            .filter((field) => carried.includes(field.id))
            .map((field) => (
              <View
                key={field.id}
                style={[styles.cell, focused === field.id && styles.cellOn]}
              >
                <Text style={styles.cellName} numberOfLines={1}>{field.name}</Text>
                <View style={[styles.cellRule, { backgroundColor: field.color }]} />
                <View style={styles.cellValue}>
                  <TextField
                    style={styles.cellInput}
                    value={values[field.id] ?? ''}
                    onChangeText={(text) =>
                      setValues((current) => ({ ...current, [field.id]: text }))
                    }
                    onFocus={() => setFocused(field.id)}
                    onBlur={() => setFocused((current) =>
                      current === field.id ? null : current,
                    )}
                    keyboardType="decimal-pad"
                    placeholder="—"
                    placeholderTextColor={colors.textFaint}
                    accessibilityLabel={`${field.name} per 100 grams`}
                  />
                  <Text style={styles.cellUnit}>{field.unit}</Text>
                </View>
              </View>
            ))}
        </View>
      )}
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
  head: { gap: t.spacing.md },
  /* Bottom-aligned: the square ends level with the box, not with the label. */
  identity: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.sm },
  grow: { flex: 1 },
  /* 48 square — the height of the title field it stands beside. */
  imagePicker: {
    width: 48, height: 48, borderRadius: t.radius.sm,
    alignItems: 'center', justifyContent: 'center',
    gap: 1,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.accent + '55',
    overflow: 'hidden',
  },
  imageHint: { ...typography.caption, fontSize: 10.5, color: t.colors.accent },
  /* On the square's corner, outside it: the square clips what is inside. */
  removeImage: {
    position: 'absolute',
    top: -7,
    right: -7,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  preview: { width: '100%', height: '100%' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: {
    alignItems: 'center',
    gap: 5,
    paddingTop: 8,
    paddingBottom: 6,
    paddingHorizontal: 12,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  chipOn: { backgroundColor: t.colors.accentMuted, borderColor: t.colors.accent + '55' },
  chipLabel: { fontSize: 12.5, fontWeight: '500', color: t.colors.textSecondary },
  chipLabelOn: { color: t.colors.accent },
  /* The colour, at the width of the word it belongs to. */
  chipRule: { alignSelf: 'stretch', height: 2, borderRadius: 1 },
  addValue: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.accent + '66',
  },
  newField: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
  },
  newFieldHead: { flexDirection: 'row', alignItems: 'center' },
  newFieldTitle: {
    flex: 1,
    ...typography.cardLabel,
    fontSize: 11,
    letterSpacing: 1,
    color: t.colors.accent,
  },
  newFieldRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  newNameBox: {
    flex: 1,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  /* 42, matching UnitInput beside it — not the 54 a field owning its line gets. */
  newNameInput: { ...typography.row, fontSize: 14.5, color: t.colors.text, height: 42 },
  newFieldHint: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    lineHeight: 15,
  },
  /* The closed select: the answer, and the fact that there are others. */
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: 78,
    height: 42,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  selectOn: { borderColor: t.colors.accent },
  selectValue: {
    ...typography.label,
    fontSize: 14,
    fontWeight: '600',
    color: t.colors.accent,
  },
  /* The open list. One line each, so it reads down rather than across. */
  options: {
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: t.spacing.md,
  },
  optionOn: { backgroundColor: t.colors.accentMuted },
  optionLabel: {
    ...typography.label,
    fontSize: 14,
    color: t.colors.textSecondary,
  },
  optionLabelOn: { color: t.colors.accent, fontWeight: '600' },
  /*
    Centred, so a last row of two sits under the middle of the grid rather
    than hugging the left edge with a hole beside it.
  */
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  /*
    Four across, matching the table this is the editable twin of.

    They were three across with 8pt of padding, which gave "31 g" a 135pt cell
    to sit in the middle of — a grid mostly made of the space around its
    numbers. A fixed share rather than `flexGrow`, so a last row of one does
    not stretch into a cell four times the width of the ones above it.
  */
  cell: {
    width: '23%',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  /* The caret is in this one. */
  cellOn: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  cellName: { ...typography.caption, fontSize: 11.5, color: t.colors.textSecondary },
  cellRule: { width: 22, height: 2, borderRadius: 1 },
  cellValue: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  cellInput: {
    minWidth: 26,
    ...typography.value,
    fontSize: 15,
    fontWeight: '600',
    color: t.colors.text,
    height: 26,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  cellUnit: { ...typography.caption, fontSize: 11, color: t.colors.textMuted },
  warning: {
    ...typography.caption,
    color: t.colors.warm,
    textAlign: 'center',
    paddingVertical: t.spacing.md,
  },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
}));
