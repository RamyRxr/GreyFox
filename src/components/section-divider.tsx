import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

interface Props {
  label: string;
  icon?: ReactNode;
  /** Right-aligned value, e.g. a total for the section. */
  value?: string;
  /**
   * A control at the far right of the rule — the section's settings.
   *
   * Outside the centred label group on purpose: the label says what the
   * section is, and a button inside that group would read as part of the name.
   * At the end of the rule it reads as belonging to the section instead.
   */
  action?: ReactNode;
}

/**
 * A labelled rule between sections of a long screen.
 *
 * Home shows every domain on one page now, so it needs something stronger than
 * a gap to separate them — but weaker than a card, which would imply the
 * sections are peers of the cards inside them. A rule with the name set into
 * it does that: it reads as a chapter break rather than as another container.
 */
export function SectionDivider({ label, icon, value, action }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.line} />
      <View style={styles.labelGroup}>
        {icon}
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        {value ? <Text style={styles.value}>{value}</Text> : null}
      </View>
      <View style={styles.line} />
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  line: { flex: 1, height: 1, backgroundColor: colors.divider },
  labelGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { ...typography.cardLabel, letterSpacing: 1.6, color: colors.textSecondary },
  value: {
    ...typography.caption,
    fontSize: 10,
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
});
