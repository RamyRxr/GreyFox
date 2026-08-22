import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { colors, spacing, typography } from '@/theme';

interface Props {
  label: string;
  /** Secondary line under the label. */
  sub?: string;
  /** Right-aligned value text. */
  value?: string;
  icon?: ReactNode;
  /** Custom right-hand control — replaces `value` and the chevron. */
  right?: ReactNode;
  onPress?: () => void;
  /** Shows a chevron. Defaults to true when `onPress` is given. */
  chevron?: boolean;
  /** Renders the label in the accent colour, for actions like "Add". */
  accent?: boolean;
  danger?: boolean;
}

/**
 * The workhorse list row. Rows stack inside a Card and draw their own top
 * border from the second one onward, which is what produces the divider
 * lines in the design without a separate separator component.
 */
export function Row({
  label, sub, value, icon, right, onPress, chevron, accent, danger,
}: Props) {
  const showChevron = chevron ?? (onPress !== undefined && right === undefined);

  const content = (
    <View style={styles.row}>
      {icon}
      <View style={styles.texts}>
        <Text
          style={[
            styles.label,
            accent && { color: colors.accent },
            danger && { color: '#d98fa8' },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {sub ? <Text style={styles.sub} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {right}
      {showChevron ? <CaretRightIcon size={15} color={colors.textFaint} /> : null}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <View style={pressed && styles.pressed}>{content}</View>
      )}
    </Pressable>
  );
}

/** Wraps a run of Rows and paints the dividers between them. */
export function RowGroup({ children }: { children: ReactNode }) {
  return <View style={styles.group}>{children}</View>;
}

const styles = StyleSheet.create({
  group: { borderTopWidth: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  pressed: { opacity: 0.6 },
  texts: { flex: 1, gap: 2, minWidth: 0 },
  label: { ...typography.row, color: colors.text },
  sub: { ...typography.caption, color: colors.textMuted },
  value: { ...typography.value, color: colors.textSecondary },
});
