import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PlusIcon } from 'phosphor-react-native';

import { Button } from './button';
import { Card, CardLabel } from './card';
import { Field } from './field';
import { Row } from './row';
import { parseNumber } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { NutritionField } from '@/types';

interface Props {
  fields: NutritionField[];
  archived: NutritionField[];
  onAdd: (name: string, unit: string) => void;
  onUpdate: (
    id: string,
    patch: { name: string; unit: string; dailyTarget: number | null },
  ) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
}

/**
 * The columns nutrition is measured in — Kcal, Protein, anything added later.
 *
 * This used to be a Settings screen of its own, which was the wrong place: a
 * "nutrition field" means nothing on a screen by itself. It lives here, under
 * the food library, because a field only exists to be a column on a food, and
 * seeing the two together is what explains either of them.
 *
 * A field is edited in place rather than in a dialog. Name, unit and target
 * are three related values, and a dialog that shows one at a time makes you
 * remember the others.
 */
export function NutritionFieldsCard({
  fields, archived, onAdd, onUpdate, onArchive, onRestore,
}: Props) {
  /** `'new'` while adding, a field id while editing, null when closed. */
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [target, setTarget] = useState('');

  const beginAdd = () => {
    setEditing('new');
    setName('');
    setUnit('');
    setTarget('');
  };

  const beginEdit = (field: NutritionField) => {
    setEditing(field.id);
    setName(field.name);
    setUnit(field.unit);
    setTarget(field.dailyTarget === null ? '' : String(field.dailyTarget));
  };

  const save = () => {
    const trimmed = name.trim();
    if (trimmed.length === 0) return;
    if (editing === 'new') onAdd(trimmed, unit.trim() || 'g');
    else if (editing) {
      onUpdate(editing, {
        name: trimmed,
        unit: unit.trim() || 'g',
        // An empty target is null, not zero. "No goal" and "a goal of nothing"
        // are different facts, and a zero would draw a full progress bar.
        dailyTarget: parseNumber(target),
      });
    }
    setEditing(null);
  };

  const editor = (
    <View style={styles.editor}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Fibre" />
      <View style={styles.pair}>
        <View style={styles.half}>
          <Field label="Unit" value={unit} onChangeText={setUnit} placeholder="g" />
        </View>
        <View style={styles.half}>
          <Field
            label="Daily target"
            value={target}
            onChangeText={setTarget}
            placeholder="Optional"
            keyboardType="decimal-pad"
          />
        </View>
      </View>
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
      {editing !== 'new' && fields.length > 1 ? (
        <Pressable
          onPress={() => {
            if (editing) onArchive(editing);
            setEditing(null);
          }}
          accessibilityRole="button"
        >
          <Text style={styles.archive}>
            Archive this field — every day already logged is kept
          </Text>
        </Pressable>
      ) : null}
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
                  : 'No daily target'
              }
              value={editing === field.id ? undefined : field.unit}
              onPress={() => (editing === field.id ? setEditing(null) : beginEdit(field))}
              chevron={false}
            />
            {editing === field.id ? editor : null}
          </View>
        ))}

        {editing === 'new' ? (
          editor
        ) : (
          <Pressable style={styles.add} onPress={beginAdd} accessibilityRole="button">
            <PlusIcon size={14} color={colors.accent} />
            <Text style={styles.addLabel}>Add a value</Text>
          </Pressable>
        )}
      </Card>

      {archived.length > 0 ? (
        <Card>
          <CardLabel>Archived</CardLabel>
          {archived.map((field) => (
            <Row
              key={field.id}
              label={field.name}
              sub="Hidden from Today and from foods, still in history"
              value="Restore"
              onPress={() => onRestore(field.id)}
              chevron={false}
            />
          ))}
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  editor: {
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  pair: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
  archive: {
    ...typography.caption,
    color: '#d98fa8',
    textAlign: 'center',
    paddingTop: 2,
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
