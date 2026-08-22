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

/**
 * The small uppercase heading inside a card.
 *
 * Uppercasing is done with `textTransform`, not by calling `String()` on the
 * children. An earlier version did the latter, which worked for a plain string
 * and printed `HOURS · ,18.0, H` the moment a value was interpolated into the
 * label — React hands you an array of children, and stringifying an array
 * inserts commas.
 */
export function CardLabel({ children, icon, action }: CardLabelProps) {
  return (
    <View style={styles.labelRow}>
      {icon}
      <Text style={styles.label} numberOfLines={1}>{children}</Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    // A single lighter pixel along the top edge implies a light source above
    // the screen. Cheaper and more consistent across platforms than a shadow,
    // which Android renders differently from iOS.
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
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
  label: {
    ...typography.cardLabel,
    color: colors.textMuted,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  action: { marginLeft: 'auto' },
});
