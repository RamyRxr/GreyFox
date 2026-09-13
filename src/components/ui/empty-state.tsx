import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

interface Props {
  icon?: React.ReactNode;
  title: string;
  /** One line explaining what to do about it. */
  hint?: string;
  action?: React.ReactNode;
}

/**
 * Shown wherever a list can legitimately be empty — which on a fresh install
 * is almost everywhere, since the exercise library starts empty by design.
 */
export function EmptyState({ icon, title, hint, action }: Props) {
  return (
    <View style={styles.wrap}>
      {icon}
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  title: { ...typography.row, color: colors.textSecondary, textAlign: 'center' },
  hint: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  action: { marginTop: spacing.sm, alignSelf: 'stretch' },
});
