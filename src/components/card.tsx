import { ReactNode } from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface CardProps {
  children: ReactNode;
  /** Draws an accent outline — used to show a card is in edit mode. */
  highlighted?: boolean;
  style?: ViewStyle;
}

export function Card({ children, highlighted, style }: CardProps) {
  return (
    <View style={[styles.card, highlighted && styles.highlighted, style]}>
      {children}
    </View>
  );
}

interface CardLabelProps {
  children: ReactNode;
  icon?: ReactNode;
  /** Right-aligned control, typically an "Edit" link. */
  action?: ReactNode;
}

/** The small uppercase heading inside a card. */
export function CardLabel({ children, icon, action }: CardLabelProps) {
  return (
    <View style={styles.labelRow}>
      {icon}
      <Text style={styles.label}>{String(children).toUpperCase()}</Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  highlighted: { borderWidth: 1, borderColor: colors.accent },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: 9,
    paddingBottom: 5,
    paddingHorizontal: 12,
  },
  label: { ...typography.cardLabel, color: colors.textMuted },
  action: { marginLeft: 'auto' },
});
