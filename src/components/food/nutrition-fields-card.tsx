import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ArchiveIcon, ArrowCounterClockwiseIcon, PencilSimpleIcon, PlusIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { TextField } from '../ui/text-field';
import { UnitInput } from '../ui/unit-input';
import { Card, CardLabel } from '../layout/card';
import { ColorHoneycomb } from '../ui/color-honeycomb';
import { NUTRITION_UNITS } from '../ui/add-field-dialog';
import { Row } from '../layout/row';
import { formatCount, parseNumber } from '@/lib';
import { categoryColors, colors, makeStyles, typography } from '@/theme';
import type { NutritionField } from '@/types';

interface Props {
  fields: NutritionField[];
  archived: NutritionField[];
  /**
   * Today's goal for a field.
   *
   * A field has no goal of its own — its goal depends on the day — and this
   * card has no day on screen, so it shows and edits today's. A goal saved
   * here applies from today on; past days keep theirs.
   */
  targetOf: (fieldId: string) => number | null;
  onAdd: (name: string, unit: string, color: string, target: number | null) => void;
  onUpdate: (
    id: string,
    patch: { name: string; unit: string; color: string; target: number | null },
  ) => void;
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
 * The row is deliberately the same row the Hours screen uses for a category:
 * colour dot, name, then edit and archive. The two screens manage the same
 * kind of thing — a user-defined series with a colour and a target — and
 * making them look different would imply a difference that is not there.
 *
 * **Whether it is drawn on a chart is not decided here.** That switch lived on
 * this row and on the Hours row and again under Settings → Graphs, which made
 * three places to look for one answer and two of them easy to miss. Graphs
 * owns it now, beside the same switch for every other series, because "what am
 * I looking at" is a different question from "what is this value".
 */
export function NutritionFieldsCard({
  fields, archived, targetOf, onAdd, onUpdate, onArchive, onRestore, onRestoreAll,
}: Props) {
  const styles = useStyles();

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
    const current = targetOf(field.id);
    setTarget(current === null ? '' : String(current));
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
        target: parseNumber(target),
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
        One line: label, box, label, box — the same shape the hours editor
        uses. The name takes whatever is left after the target, which is sized
        to the digits it holds rather than to a round number picked by eye.
      */}
      <View style={styles.fieldRow}>
        <Text style={styles.fieldTitle}>Name</Text>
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

        <Text style={styles.fieldTitle}>Target</Text>
        <UnitInput
          value={target}
          onChangeText={setTarget}
          unit={unit}
          digits={unit === 'kcal' ? 4 : 3}
          accessibilityLabel={`Daily target for ${name}`}
        />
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

      {/*
        "From today" is said here because this screen has no day on it, and
        without it a saved target reads as though it rewrote every day before
        — which is exactly what it no longer does. See `lib/target-history.ts`.
      */}
      <Text style={styles.hint}>
        Leave the target blank for no goal. A target applies from today; past
        days keep the one they had. It shows beside the value on Today and as a
        dashed line on the Graphs chart.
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
                targetOf(field.id)
                  ? `Target ${formatCount(targetOf(field.id) as number)} ${field.unit} per day`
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

const useStyles = makeStyles((t) => ({
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotArchived: { opacity: 0.4 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  editor: {
    padding: t.spacing.lg,
    gap: t.spacing.md,
    backgroundColor: t.colors.bg,
    borderTopWidth: 1,
    borderTopColor: t.colors.divider,
  },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  fieldTitle: { ...typography.caption, fontSize: 12, color: t.colors.textSecondary },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  nameBox: { flex: 1 },
  /* 42, matching UnitInput. `t.layout.fieldHeight` is 54 — right for a field
     that owns its line, far too tall for one sitting inline beside a label. */
  nameInput: { flex: 1, ...typography.row, color: t.colors.text, height: 42, paddingVertical: 0 },
  units: { flexDirection: 'row', gap: t.spacing.sm },
  unitChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  unitChipOn: { backgroundColor: t.colors.accentMuted, borderColor: t.colors.accent },
  unitLabel: { ...typography.label, fontWeight: '600', color: t.colors.textSecondary },
  unitLabelOn: { color: t.colors.accent },
  hint: { ...typography.caption, fontSize: 12, color: t.colors.textFaint, lineHeight: 16 },
  actions: { flexDirection: 'row', gap: t.spacing.sm },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
  restore: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  restoreLabel: { ...typography.label, color: t.colors.accent },
  restoreAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  restoreAllLabel: { ...typography.label, color: t.colors.accent },
  empty: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: t.spacing.xl,
    paddingVertical: t.spacing.xl,
  },
  emptyIcon: {
    width: 46, height: 46, borderRadius: 23,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
    marginBottom: 2,
  },
  emptyTitle: { ...typography.row, fontWeight: '600', color: t.colors.textSecondary },
  emptyHint: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: t.spacing.md,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: t.colors.divider,
    borderBottomLeftRadius: t.radius.lg,
    borderBottomRightRadius: t.radius.lg,
  },
  addLabel: { ...typography.row, color: t.colors.accent },
}));
