import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ArchiveIcon, ArrowCounterClockwiseIcon, PencilSimpleIcon, PlusIcon,
} from 'phosphor-react-native';

import { Button } from './button';
import { TextField } from './text-field';
import { Card, CardLabel } from './card';
import { ColorHoneycomb } from './color-honeycomb';
import { NUTRITION_UNITS } from './add-field-dialog';
import { Row } from './row';
import { Toggle } from './toggle';
import { parseNumber } from '@/lib';
import { categoryColors, colors, layout, radius, spacing, typography } from '@/theme';
import type { NutritionField } from '@/types';

interface Props {
  fields: NutritionField[];
  archived: NutritionField[];
  onAdd: (name: string, unit: string, color: string, dailyTarget: number | null) => void;
  onUpdate: (
    id: string,
    patch: { name: string; unit: string; color: string; dailyTarget: number | null },
  ) => void;
  onSetOnGraph: (id: string, showOnGraph: boolean) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  onRestoreAll: () => void;
}

/**
 * The columns nutrition is measured in — Kcal, Protein, anything added later.
 *
 * This used to be a Settings screen of its own, which was the wrong place: a
 * "nutrition field" means nothing on a screen by itself. It lives here, under
 * the food library, because a field only exists to be a column on a food, and
 * seeing the two together is what explains either of them.
 *
 * The row is deliberately the same row Hours & graphs uses for a category:
 * colour dot, name, then edit, archive and a graph toggle. The two screens
 * manage the same kind of thing — a user-defined series with a colour and a
 * target — and making them look different would imply a difference that is
 * not there.
 */
export function NutritionFieldsCard({
  fields, archived, onAdd, onUpdate, onSetOnGraph, onArchive, onRestore, onRestoreAll,
}: Props) {
  /** `'new'` while adding, a field id while editing, null when closed. */
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<string>('g');
  // Typed as string, not inferred: `categoryColors` is a const tuple, so the
  // inferred type would be the literal first colour and no other could be set.
  const [color, setColor] = useState<string>(categoryColors[0]);
  const [target, setTarget] = useState('');

  const beginAdd = () => {
    setEditing('new');
    setName('');
    setUnit('g');
    setColor(categoryColors[0]);
    setTarget('');
  };

  const beginEdit = (field: NutritionField) => {
    setEditing(field.id);
    setName(field.name);
    setUnit(field.unit);
    setColor(field.color);
    setTarget(field.dailyTarget === null ? '' : String(field.dailyTarget));
  };

  const save = () => {
    const trimmed = name.trim();
    if (trimmed.length === 0) return;
    if (editing === 'new') onAdd(trimmed, unit, color, parseNumber(target));
    else if (editing) {
      onUpdate(editing, {
        name: trimmed,
        unit,
        color,
        // An empty target is null, not zero. "No goal" and "a goal of nothing"
        // are different facts, and a zero would draw a full progress bar.
        dailyTarget: parseNumber(target),
      });
    }
    setEditing(null);
  };

  const archive = (field: NutritionField) => {
    if (editing === field.id) setEditing(null);
    onArchive(field.id);
  };

  const editor = (
    <View style={styles.editor}>
      {/*
        One line: title, box, title, box — the same shape the hours editor
        uses. The name takes whatever is left after the target, which needs
        room for three digits and no more.
      */}
      <View style={styles.fieldRow}>
        <Text style={styles.fieldTitle}>Name :</Text>
        <View style={[styles.inputBox, styles.nameBox]}>
          <TextField
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder="Fibre"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Field name"
          />
        </View>

        <Text style={styles.fieldTitle}>Target :</Text>
        <View style={[styles.inputBox, styles.targetBox]}>
          <TextField
            style={styles.targetInput}
            value={target}
            onChangeText={setTarget}
            placeholder="—"
            placeholderTextColor={colors.textFaint}
            keyboardType="decimal-pad"
            accessibilityLabel={`Daily target for ${name}`}
          />
          <Text style={styles.fieldUnit}>{unit}</Text>
        </View>
      </View>

      {/*
        A closed list rather than a text box: Today groups fields by unit to
        decide which bars to draw, so a typo of "gr" for "g" would silently
        split two fields onto separate bars that each look like a whole.
      */}
      <View style={styles.units}>
        {NUTRITION_UNITS.map((option) => {
          const selected = option === unit;
          return (
            <Pressable
              key={option}
              style={[styles.unitChip, selected && styles.unitChipOn]}
              onPress={() => setUnit(option)}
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

      <Text style={styles.hint}>
        Leave the target blank for no goal. It shows beside the value on Today
        and as a dashed line on the Home chart.
      </Text>

      <ColorHoneycomb value={color} onChange={setColor} />

      <View style={styles.actions}>
        <Button
          variant="secondary"
          label="Cancel"
          onPress={() => setEditing(null)}
          style={styles.action}
        />
        <Button
          label={editing === 'new' ? 'Add field' : 'Save'}
          onPress={save}
          style={[styles.action, name.trim().length === 0 && styles.disabled]}
        />
      </View>
    </View>
  );

  return (
    <>
      <Card>
        <CardLabel>Values tracked</CardLabel>

        {fields.map((field) => (
          <View key={field.id}>
            <Row
              label={field.name}
              sub={
                field.dailyTarget
                  ? `Target ${field.dailyTarget.toLocaleString()} ${field.unit} per day`
                  : `No daily target · ${field.unit}`
              }
              icon={<View style={[styles.dot, { backgroundColor: field.color }]} />}
              right={
                <View style={styles.controls}>
                  <Pressable
                    onPress={() =>
                      editing === field.id ? setEditing(null) : beginEdit(field)
                    }
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: editing === field.id }}
                    accessibilityLabel={`Edit ${field.name}`}
                  >
                    <PencilSimpleIcon
                      size={17}
                      color={editing === field.id ? colors.accent : colors.textSecondary}
                    />
                  </Pressable>

                  {/*
                    Archiving happens on the tap, with no confirmation: the
                    field drops into the Archive card directly below with a
                    Restore beside it, and every logged meal keeps its value.
                  */}
                  <Pressable
                    onPress={() => archive(field)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Archive ${field.name}`}
                  >
                    <ArchiveIcon size={17} color={colors.textSecondary} />
                  </Pressable>

                  <Toggle
                    value={field.showOnGraph}
                    onValueChange={(value) => onSetOnGraph(field.id, value)}
                    label={`Show ${field.name} on the graph`}
                  />
                </View>
              }
              chevron={false}
            />
            {editing === field.id ? editor : null}
          </View>
        ))}

        {fields.length === 0 ? (
          <Row label="No values yet" sub="Add one and it appears on Today" />
        ) : null}

        {editing === 'new' ? (
          editor
        ) : (
          <Pressable style={styles.add} onPress={beginAdd} accessibilityRole="button">
            <PlusIcon size={14} color={colors.accent} />
            <Text style={styles.addLabel}>Add a value</Text>
          </Pressable>
        )}
      </Card>

      {/*
        The Archive card is always here, empty or not — the same as Hours &
        graphs. It is what makes the archive icon above safe to press: the
        undo has to be visible before the action, not after it.
      */}
      <Card>
        <CardLabel>Archive</CardLabel>

        {archived.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <ArchiveIcon size={22} color={colors.textFaint} />
            </View>
            <Text style={styles.emptyTitle}>Nothing archived</Text>
            <Text style={styles.emptyHint}>
              Values you archive land here, with every meal that carries them.
              This is the undo, so nothing you archive is ever really gone.
            </Text>
          </View>
        ) : (
          <>
            {archived.map((field) => (
              <Row
                key={field.id}
                label={field.name}
                sub="Hidden from Today and from foods, still in your history"
                icon={
                  <View
                    style={[styles.dot, styles.dotArchived, { backgroundColor: field.color }]}
                  />
                }
                right={
                  <Pressable
                    onPress={() => onRestore(field.id)}
                    hitSlop={10}
                    style={styles.restore}
                    accessibilityRole="button"
                    accessibilityLabel={`Restore ${field.name}`}
                  >
                    <ArrowCounterClockwiseIcon size={14} color={colors.accent} />
                    <Text style={styles.restoreLabel}>Restore</Text>
                  </Pressable>
                }
                chevron={false}
              />
            ))}

            <Pressable
              onPress={onRestoreAll}
              style={styles.restoreAll}
              accessibilityRole="button"
              accessibilityLabel={`Restore all ${archived.length} archived values`}
            >
              <ArrowCounterClockwiseIcon size={14} color={colors.accent} />
              <Text style={styles.restoreAllLabel}>
                Restore all {archived.length}
              </Text>
            </Pressable>
          </>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotArchived: { opacity: 0.4 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  editor: {
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fieldTitle: { ...typography.caption, color: colors.textSecondary },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  nameBox: { flex: 1 },
  nameInput: { flex: 1, ...typography.row, color: colors.text, height: layout.fieldHeight },
  targetBox: { width: 84 },
  targetInput: {
    flex: 1,
    ...typography.value,
    color: colors.text,
    height: layout.fieldHeight,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  fieldUnit: { ...typography.caption, fontSize: 10, color: colors.accent },
  units: { flexDirection: 'row', gap: spacing.sm },
  unitChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  unitChipOn: { backgroundColor: colors.accentMuted, borderColor: colors.accent },
  unitLabel: { ...typography.label, fontWeight: '600', color: colors.textSecondary },
  unitLabelOn: { color: colors.accent },
  hint: { ...typography.caption, fontSize: 10.5, color: colors.textFaint, lineHeight: 15 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
  restore: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  restoreLabel: { ...typography.label, color: colors.accent },
  restoreAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  restoreAllLabel: { ...typography.label, color: colors.accent },
  empty: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  emptyIcon: {
    width: 46, height: 46, borderRadius: 23,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
    marginBottom: 2,
  },
  emptyTitle: { ...typography.row, fontWeight: '600', color: colors.textSecondary },
  emptyHint: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  addLabel: { ...typography.row, color: colors.accent },
});
