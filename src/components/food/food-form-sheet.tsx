import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageIcon, PlusIcon, XIcon } from 'phosphor-react-native';

import { Button } from '../ui/button';
import { TextField } from '../ui/text-field';
import { ColorHoneycomb } from '../ui/color-honeycomb';
import { NUTRITION_UNITS } from '../ui/add-field-dialog';
import { SheetFrame } from '../layout/sheet-frame';
import { parseNumber } from '@/lib';
import { categoryColors, colors, layout, radius, spacing, typography } from '@/theme';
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
 * **The values are a list, not a grid.** They were a two-column grid of boxes,
 * each nearly half the screen wide to hold three digits, with the field name
 * shouted in caps above it. One row per value — name on the left, a box just
 * wide enough for a number on the right — is shorter, reads down the way a
 * label does, and leaves the numbers in a single column the eye can scan.
 *
 * **A missing value can be created from here.** Typing in a food is exactly
 * when you discover the label lists something you never set up, and being sent
 * to another screen to add it means losing everything typed so far.
 */
export function FoodFormSheet({
  visible, food, fields, onClose, onSave, onAddField,
}: Props) {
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

  const [addingField, setAddingField] = useState(false);
  const [fieldName, setFieldName] = useState('');
  const [fieldUnit, setFieldUnit] = useState<string>('g');
  const [fieldTarget, setFieldTarget] = useState('');
  // Typed as string, not inferred: `categoryColors` is a const tuple.
  const [fieldColor, setFieldColor] = useState<string>(categoryColors[0]);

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

  const commitField = () => {
    const trimmed = fieldName.trim();
    if (trimmed.length === 0) return;
    // Carry it straight away. Creating a value here means you are about to
    // type a number into it, and leaving the new chip switched off gave it
    // nowhere to be typed — the one value excluded by default was the one
    // just asked for.
    const id = onAddField(trimmed, fieldUnit, fieldColor, parseNumber(fieldTarget));
    setCarried((current) => (current.includes(id) ? current : [...current, id]));
    setFieldName('');
    setFieldUnit('g');
    setFieldTarget('');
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
    <SheetFrame
      visible={visible}
      title={food ? 'Edit food' : 'New food'}
      subtitle="Values per 100 g"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" label="Cancel" onPress={onClose} style={styles.action} />
          <Button label={food ? 'Save' : 'Add food'} onPress={save} style={styles.action} />
        </>
      }
    >
      {/*
        Each part of the form sits on its own raised surface, the way every
        other screen in the app groups things. Laid straight onto the
        background with a 7pt gap between them, the photo, the name and the
        values read as one undifferentiated column of controls rather than as
        three questions being asked in turn.
      */}
      <View style={styles.panel}>
        <Text style={styles.section}>WHAT IS IT CALLED?</Text>
        {/*
          The name gets its own line, full width.

          It shared one with the photo picker, which left the field a stub —
          the longest thing a food is called competing for space with a 52pt
          square. The picker sits beside the optional note instead, where
          neither needs the room.
        */}
        <View style={styles.nameBox}>
          <TextField
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder="Chicken breast"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Food name"
          />
        </View>

        <View style={styles.labelRow}>
          <Text style={styles.section}>PHOTO AND NOTE</Text>
          <Text style={styles.optional}>optional</Text>
        </View>

        <View style={styles.identity}>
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
                <Text style={styles.imageHint}>Photo</Text>
              </>
            )}
          </Pressable>

          <View style={styles.noteBox}>
            <TextField
              style={styles.noteInput}
              value={note}
              onChangeText={setNote}
              placeholder="Brand, shop, how it is cooked…"
              placeholderTextColor={colors.textFaint}
              accessibilityLabel="Note about this food"
            />
          </View>
        </View>
      </View>

      <View style={styles.panel}>
        <Text style={styles.section}>WHICH VALUES DOES IT CARRY?</Text>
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
              <View
                style={[
                  styles.chipDot,
                  { backgroundColor: on ? field.color : colors.divider },
                ]}
              />
              <Text style={[styles.chipLabel, on && styles.chipLabelOn]}>
                {field.name}
              </Text>
            </Pressable>
          );
        })}

        {addingField ? null : (
          <Pressable
            style={[styles.chip, styles.chipNew]}
            onPress={() => setAddingField(true)}
            accessibilityRole="button"
            accessibilityLabel="Add a new value"
          >
            <PlusIcon size={11} color={colors.accent} />
            <Text style={[styles.chipLabel, styles.chipLabelOn]}>New value</Text>
          </Pressable>
        )}
      </View>

        {addingField ? (
          <View style={styles.newField}>
            <View style={styles.newFieldHead}>
              <Text style={styles.newFieldTitle}>New value</Text>
              <Pressable
                onPress={() => setAddingField(false)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Cancel new value"
              >
                <XIcon size={14} color={colors.textMuted} />
              </Pressable>
            </View>

            {/*
              Name and target on one line — the same shape the Nutrition
              settings editor uses, so the two places that create a value do
              not look like two different features.
            */}
            <View style={styles.newFieldRow}>
              <View style={[styles.inputBox, styles.grow]}>
                <TextField
                  style={styles.input}
                  value={fieldName}
                  onChangeText={setFieldName}
                  placeholder="Sodium, Fibre…"
                  placeholderTextColor={colors.textFaint}
                  accessibilityLabel="New value name"
                />
              </View>
              <View style={[styles.inputBox, styles.newTargetBox]}>
                <TextField
                  style={styles.newTargetInput}
                  value={fieldTarget}
                  onChangeText={setFieldTarget}
                  placeholder="—"
                  placeholderTextColor={colors.textFaint}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Daily target for the new value"
                />
                <Text style={styles.newTargetUnit}>{fieldUnit}</Text>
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

            <Text style={styles.newFieldHint}>
              Leave the target blank for no goal. The colour is what identifies
              it on Today and on the chart.
            </Text>

            <ColorHoneycomb value={fieldColor} onChange={setFieldColor} />

            <Button
              label="Create value"
              onPress={commitField}
              style={fieldName.trim().length === 0 ? styles.disabled : undefined}
            />
          </View>
        ) : null}
      </View>

      {carried.length === 0 ? (
        <Text style={styles.warning}>
          Pick at least one value, or this food adds nothing to a meal.
        </Text>
      ) : (
        <View style={styles.card}>
          {fields
            .filter((field) => carried.includes(field.id))
            .map((field, index) => (
              <View key={field.id} style={[styles.valueRow, index > 0 && styles.divided]}>
                <View style={[styles.dot, { backgroundColor: field.color }]} />
                <Text style={styles.valueName} numberOfLines={1}>{field.name}</Text>
                <View style={styles.valueBox}>
                  <TextField
                    style={styles.valueInput}
                    value={values[field.id] ?? ''}
                    onChangeText={(text) =>
                      setValues((current) => ({ ...current, [field.id]: text }))
                    }
                    keyboardType="decimal-pad"
                    placeholder="—"
                    placeholderTextColor={colors.textFaint}
                    selectTextOnFocus
                    accessibilityLabel={`${field.name} per 100 grams`}
                  />
                </View>
                <Text style={styles.valueUnit}>{field.unit}</Text>
              </View>
            ))}
        </View>
      )}

      <Text style={styles.note}>Per 100 g, as written on the label.</Text>
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  /*
    One raised surface per question.

    Radius follows the concentric rule — a 10pt inner box inside a 14pt panel
    with 14pt of padding reads as nested rather than as two rectangles that
    happen to overlap.
  */
  panel: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  imagePicker: {
    width: 52, height: 52, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
    gap: 1,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent + '55',
    overflow: 'hidden',
  },
  imageHint: { ...typography.caption, fontSize: 12, color: colors.accent },
  preview: { width: '100%', height: '100%' },
  nameBox: {
    flex: 1,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  /* One height for every field on the form. See `layout.fieldHeight`. */
  nameInput: {
    ...typography.row,
    fontSize: 16,
    color: colors.text,
    height: layout.fieldHeight,
  },
  noteBox: {
    flex: 1,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  noteInput: {
    ...typography.row,
    fontSize: 15.5,
    color: colors.text,
    height: layout.fieldHeight,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  optional: { ...typography.caption, fontSize: 12, color: colors.textFaint, fontStyle: 'italic' },
  section: {
    ...typography.caption,
    fontSize: 12,
    letterSpacing: 0.7,
    color: colors.textMuted,
    paddingLeft: 1,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    // 38pt tall once the label's line box is counted — the most a chip row
    // can give and still fit four across on a narrow phone.
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  chipOn: { backgroundColor: colors.accentMuted, borderColor: colors.accent + '55' },
  chipNew: { borderStyle: 'dashed', borderColor: colors.accent + '55' },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  chipLabel: { fontSize: 12.5, fontWeight: '500', color: colors.textSecondary },
  chipLabelOn: { color: colors.accent },
  newField: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  newFieldHead: { flexDirection: 'row', alignItems: 'center' },
  newFieldRow: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
  newTargetBox: { width: 92, flexDirection: 'row', alignItems: 'center', gap: 4 },
  newTargetInput: {
    flex: 1,
    ...typography.value,
    fontSize: 15.5,
    color: colors.text,
    height: layout.fieldHeight,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  newTargetUnit: { ...typography.caption, fontSize: 12, color: colors.accent },
  newFieldHint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    lineHeight: 15,
  },
  newFieldTitle: { flex: 1, ...typography.cardLabel, color: colors.accent },
  inputBox: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  input: {
    ...typography.row,
    fontSize: 15.5,
    color: colors.text,
    height: layout.fieldHeight,
  },
  units: { flexDirection: 'row', gap: 6 },
  unitChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  unitChipOn: { backgroundColor: colors.accentMuted, borderColor: colors.accent },
  unitLabel: { ...typography.label, fontWeight: '600', color: colors.textSecondary },
  unitLabelOn: { color: colors.accent },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    overflow: 'hidden',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  dot: { width: 9, height: 9, borderRadius: 5 },
  valueName: { flex: 1, ...typography.row, color: colors.text },
  /* Wide enough for four digits and no wider — it holds a number, not a name. */
  valueBox: {
    width: 74,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  valueInput: {
    ...typography.value,
    fontSize: 15.5,
    color: colors.text,
    height: 46,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  valueUnit: { ...typography.caption, color: colors.textMuted, width: 30 },
  warning: {
    ...typography.caption,
    color: colors.warm,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  note: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    textAlign: 'center',
    paddingTop: spacing.sm,
  },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
});
