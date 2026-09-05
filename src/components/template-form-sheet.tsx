import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from './button';
import { Field } from './field';
import { SheetFrame } from './sheet-frame';
import { parseNumber } from '@/lib';
import { colors, spacing, typography } from '@/theme';
import type { WorkoutTemplate } from '@/types';

interface Props {
  visible: boolean;
  /** Null while adding, the template being changed while editing. */
  template: WorkoutTemplate | null;
  /** The global rest, shown as the placeholder the rest field inherits. */
  defaultRestSeconds: number;
  onClose: () => void;
  onSave: (values: {
    name: string;
    description: string;
    restSeconds: number | null;
    plannedMinutes: number | null;
  }) => void;
}

/**
 * Add or edit a workout template.
 *
 * **An empty field means "no opinion", not zero.** Rest left blank inherits
 * whatever Settings says, and the placeholder shows the number it will
 * inherit; planned minutes left blank means the session has no target length.
 * Both are stored as `null`, which is what keeps a later change to the global
 * rest reaching every template that never overrode it — copying the default
 * in at creation would freeze it silently.
 *
 * The form takes a `key` from its caller that changes on every open, so each
 * open is a fresh mount and these initialisers run again. That is why there is
 * no effect resetting the fields when `visible` flips.
 */
export function TemplateFormSheet({
  visible, template, defaultRestSeconds, onClose, onSave,
}: Props) {
  const [name, setName] = useState(template?.name ?? '');
  const [description, setDescription] = useState(template?.description ?? '');
  const [rest, setRest] = useState(
    template?.restSeconds !== null && template?.restSeconds !== undefined
      ? String(template.restSeconds)
      : '',
  );
  const [planned, setPlanned] = useState(
    template?.plannedMinutes !== null && template?.plannedMinutes !== undefined
      ? String(template.plannedMinutes)
      : '',
  );

  const trimmed = name.trim();

  const save = () => {
    if (trimmed.length === 0) return;
    onSave({
      name: trimmed,
      description: description.trim(),
      restSeconds: parseNumber(rest),
      plannedMinutes: parseNumber(planned),
    });
  };

  return (
    <SheetFrame
      visible={visible}
      title={template ? 'Edit template' : 'New template'}
      subtitle={template ? template.name : 'A repeatable session'}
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
            label={template ? 'Save' : 'Add template'}
            onPress={save}
            style={styles.action}
          />
        </>
      }
    >
      {/*
        Each question on its own raised surface, the way every other form in
        the app groups things. Laid flat with a small gap they read as one
        undifferentiated column of boxes rather than as three things being
        asked in turn.
      */}
      <View style={styles.panel}>
        <Text style={styles.section}>WHAT IS THE DAY CALLED?</Text>
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder="Push day"
        />
        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Heavy chest, light triceps"
          multiline
        />
      </View>

      <View style={styles.panel}>
        <Text style={styles.section}>HOW LONG DOES IT TAKE?</Text>
        <Field
          label="Rest between sets"
          value={rest}
          onChangeText={setRest}
          keyboardType="numeric"
          placeholder={String(defaultRestSeconds)}
          suffix="sec"
        />
        <Text style={styles.hint}>
          Leave blank to follow the global rest of {defaultRestSeconds}s. Set a
          value here and this template overrides it.
        </Text>

        <Field
          label="Planned length"
          value={planned}
          onChangeText={setPlanned}
          keyboardType="numeric"
          placeholder="45"
          suffix="min"
        />
        <Text style={styles.hint}>
          A plan, never a measurement — what a session actually took is recorded
          per day on its own.
        </Text>
      </View>
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  panel: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  section: {
    ...typography.cardLabel,
    color: colors.textMuted,
    letterSpacing: 1,
  },
  hint: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textFaint,
    lineHeight: 15,
    marginTop: -spacing.xs,
  },
});
