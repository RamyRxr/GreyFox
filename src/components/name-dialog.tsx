import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from './button';
import { Field } from './field';
import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  visible: boolean;
  title: string;
  label: string;
  placeholder?: string;
  /** Optional second field, e.g. the unit for a nutrition field. */
  secondLabel?: string;
  secondPlaceholder?: string;
  onCancel: () => void;
  onSubmit: (value: string, second: string) => void;
}

/**
 * A minimal "name this thing" prompt.
 *
 * Every "Add …" affordance needs somewhere for the name to come from, and a
 * whole screen per creation flow is more than these deserve. This keeps the
 * add buttons honest until forms move to React Hook Form with the database.
 *
 * Submit stays disabled on an empty name, so the dialog cannot create a
 * nameless row.
 */
export function NameDialog({
  visible, title, label, placeholder, secondLabel, secondPlaceholder, onCancel, onSubmit,
}: Props) {
  const [value, setValue] = useState('');
  const [second, setSecond] = useState('');

  // Clear on open so a cancelled entry does not reappear next time.
  useEffect(() => {
    if (visible) {
      setValue('');
      setSecond('');
    }
  }, [visible]);

  const canSubmit = value.trim().length > 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        {/* Stops a tap inside the sheet from closing it. */}
        <Pressable style={styles.sheet} onPress={() => {}}>
          <Text style={styles.title}>{title}</Text>

          <Field
            label={label}
            value={value}
            onChangeText={setValue}
            placeholder={placeholder}
          />
          {secondLabel ? (
            <Field
              label={secondLabel}
              value={second}
              onChangeText={setSecond}
              placeholder={secondPlaceholder}
            />
          ) : null}

          <View style={styles.actions}>
            <Button
              variant="secondary"
              label="Cancel"
              onPress={onCancel}
              style={styles.action}
            />
            <Button
              label="Add"
              onPress={() => canSubmit && onSubmit(value.trim(), second.trim())}
              style={[styles.action, !canSubmit && styles.disabled]}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: { ...typography.title, fontSize: 17, color: colors.text },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
});
