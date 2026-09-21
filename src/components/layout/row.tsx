import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { colors, makeStyles, typography } from '@/theme';

interface Props {
  label: string;
  /** Secondary line under the label. */
  sub?: string;
  /**
   * Centre the secondary line under the label and let it take both its lines.
   *
   * For a row whose description is a sentence rather than a tag. Left-aligned
   * it sets as one long line that reaches the chevron and gets cut; centred it
   * breaks in the middle and reads as a caption, which is what it is.
   */
  subCentred?: boolean;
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
 * border, which produces the divider lines without a separate separator.
 *
 * A row without `onPress` is deliberately not pressable — no ripple, no
 * chevron. Rows that look tappable and swallow the tap are worse than rows
 * that plainly display something.
 */
export function Row({
  label, sub, subCentred, value, icon, right, onPress, chevron, accent, danger,
}: Props) {
  const styles = useStyles();

  const showChevron = chevron ?? (onPress !== undefined && right === undefined);

  const content = (
    <View style={styles.row}>
      {icon}
      <View style={styles.texts}>
        <Text
          style={[
            styles.label,
            accent && { color: colors.accent },
            danger && { color: colors.warm },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {sub ? (
          <Text
            style={[styles.sub, subCentred && styles.subCentred]}
            numberOfLines={2}
          >
            {sub}
          </Text>
        ) : null}
      </View>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {right}
      {showChevron ? <CaretRightIcon size={15} color={colors.textFaint} /> : null}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => <View style={pressed && styles.pressed}>{content}</View>}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  pressed: { opacity: 0.6 },
  texts: { flex: 1, gap: 2, minWidth: 0 },
  label: { ...typography.row, color: t.colors.text },
  sub: { ...typography.caption, color: t.colors.textMuted },
  subCentred: { textAlign: 'center', lineHeight: 17, paddingRight: t.spacing.md },
  value: { ...typography.value, color: t.colors.textSecondary },
}));
