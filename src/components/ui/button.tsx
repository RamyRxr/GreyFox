import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { PlusIcon } from 'phosphor-react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: React.ReactNode;
  style?: ViewStyle | ViewStyle[] | (ViewStyle | false | undefined)[];
}

export function Button({ label, onPress, variant = 'primary', icon, style }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        pressed && styles.pressed,
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.label,
          variant === 'primary' && { color: colors.onAccent },
          variant === 'secondary' && { color: colors.text },
          variant === 'danger' && { color: colors.warm },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** The dashed full-width "Add …" affordance used at the end of lists. */
export function AddButton({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.add} accessibilityRole="button">
      <PlusIcon size={14} color={colors.textMuted} />
      <Text style={styles.addLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 11,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.inset, borderWidth: 1, borderColor: colors.divider },
  /* The destructive colour at outline strength, not a hand-mixed maroon. */
  danger: { backgroundColor: colors.inset, borderWidth: 1, borderColor: colors.warm + '44' },
  pressed: { opacity: 0.75 },
  label: { fontSize: 13.5, fontWeight: '600' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.divider,
  },
  addLabel: { ...typography.label, color: colors.textMuted },
});
