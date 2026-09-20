import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Button } from './button';
import { ColorHoneycomb } from './color-honeycomb';
import { categoryColors, colors, makeStyles, typography } from '@/theme';

interface Props {
  visible: boolean;
  onCancel: () => void;
  onSubmit: (name: string, color: string, targetHours: number | null) => void;
}

export function AddCategoryDialog({ visible, onCancel, onSubmit }: Props) {
  const styles = useStyles();

  const [name, setName] = useState('');
  // Typed as string, not inferred: `categoryColors` is a const tuple, so the
  // inferred type would be the literal first colour and no other could be set.
  const [color, setColor] = useState<string>(categoryColors[0]);
  const [targetHours, setTargetHours] = useState('');

  useEffect(() => {
    if (visible) {
      setName('');
      setColor(categoryColors[0]);
      setTargetHours('');
    }
  }, [visible]);

  const canSubmit = name.trim().length > 0;
  const parsedTarget = targetHours.trim() === '' ? null : Number(targetHours.replace(',', '.'));

  const handleSubmit = () => {
    if (canSubmit) {
      onSubmit(name.trim(), color, parsedTarget && Number.isFinite(parsedTarget) ? parsedTarget : null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.header}>
              <Text style={styles.title}>New hours category</Text>
              <Text style={styles.subtitle}>Give it a name and choose its color</Text>
            </View>

            {/* Name Input */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Category name</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Reading, Sleep, Work…"
                  placeholderTextColor={colors.textFaint}
                  returnKeyType="next"
                  accessibilityLabel="Category name"
                />
              </View>
            </View>

            {/* Color Selector */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Color</Text>
              <View style={styles.colorPreview}>
                <View style={[styles.colorDot, { backgroundColor: color }]} />
                <Text style={styles.colorName}>
                  {color.toUpperCase()}
                </Text>
              </View>
              <ColorHoneycomb value={color} onChange={setColor} />
            </View>

            {/* Target Hours (Optional) */}
            <View style={styles.section}>
              <View style={styles.labelRow}>
                <Text style={styles.sectionLabel}>Daily target</Text>
                <Text style={styles.optional}>(optional)</Text>
              </View>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  value={targetHours}
                  onChangeText={setTargetHours}
                  placeholder="8"
                  placeholderTextColor={colors.textFaint}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  accessibilityLabel="Daily target hours"
                />
                <Text style={styles.inputUnit}>h</Text>
              </View>
            </View>

            {/* Actions */}
            <View style={styles.actions}>
              <Button
                variant="secondary"
                label="Cancel"
                onPress={onCancel}
                style={styles.action}
              />
              <Button
                label="Create"
                onPress={handleSubmit}
                style={[styles.action, !canSubmit && styles.disabled]}
              />
            </View>
          </Pressable>
        </ScrollView>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    paddingHorizontal: t.spacing.md,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  sheet: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.xl,
    padding: t.spacing.xl,
    gap: t.spacing.lg,
  },
  header: {
    gap: t.spacing.xs,
    marginBottom: t.spacing.md,
  },
  title: {
    ...typography.title,
    fontSize: 18,
    fontWeight: '700',
    color: t.colors.text,
  },
  subtitle: {
    ...typography.caption,
    color: t.colors.textMuted,
  },
  section: {
    gap: t.spacing.sm,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.textSecondary,
    letterSpacing: -0.2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
  },
  optional: {
    fontSize: 12,
    color: t.colors.textFaint,
    fontStyle: 'italic',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  input: {
    flex: 1,
    ...typography.row,
    color: t.colors.text,
    paddingVertical: t.spacing.md,
  },
  inputUnit: {
    ...typography.caption,
    color: t.colors.textMuted,
    fontWeight: '600',
  },
  colorPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  colorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  colorName: {
    ...typography.caption,
    fontWeight: '600',
    color: t.colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: t.spacing.sm,
    marginTop: t.spacing.md,
  },
  action: {
    flex: 1,
  },
  disabled: {
    opacity: 0.4,
  },
}));
