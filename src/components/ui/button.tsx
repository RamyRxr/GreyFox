import { Pressable, Text, ViewStyle } from 'react-native';
import { PlusIcon } from 'phosphor-react-native';

import { colors, makeStyles, typography } from '@/theme';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: React.ReactNode;
  style?: ViewStyle | ViewStyle[] | (ViewStyle | false | undefined)[];
  /** Shown, dimmed and inert — for an action that is not ready yet, like Start before a target is typed. */
  disabled?: boolean;
}

export function Button({ label, onPress, variant = 'primary', icon, style, disabled }: Props) {
  const styles = useStyles();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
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
  const styles = useStyles();

  return (
    <Pressable onPress={onPress} style={styles.add} accessibilityRole="button">
      <PlusIcon size={14} color={colors.textMuted} />
      <Text style={styles.addLabel}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingVertical: 11,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
  },
  primary: { backgroundColor: t.colors.accent },
  secondary: { backgroundColor: t.colors.inset, borderWidth: 1, borderColor: t.colors.divider },
  /* The destructive colour at outline strength, not a hand-mixed maroon. */
  danger: { backgroundColor: t.colors.inset, borderWidth: 1, borderColor: t.colors.warm + '44' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
  label: { fontSize: 13.5, fontWeight: '600' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.md,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.divider,
  },
  addLabel: { ...typography.label, color: t.colors.textMuted },
}));
