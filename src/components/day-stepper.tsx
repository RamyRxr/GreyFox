import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import { addDays, formatDayLabel, todayKey } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { DateKey } from '@/types';

interface Props {
  date: DateKey;
  onChange: (date: DateKey) => void;
}

/**
 * `‹  Tue, Aug 19  ›`
 *
 * Replaces a lone trailing chevron in the day-details header, which read as a
 * disclosure arrow rather than "go to the next day". Forward is disabled at
 * today, because there is nothing to show in the future.
 */
export function DayStepper({ date, onChange }: Props) {
  const canGoForward = date < todayKey();

  return (
    <View style={styles.row}>
      <Step
        onPress={() => onChange(addDays(date, -1))}
        label="Previous day"
        direction={-1}
      />
      <Text style={styles.label}>{formatDayLabel(date)}</Text>
      <Step
        onPress={() => onChange(addDays(date, 1))}
        label="Next day"
        direction={1}
        disabled={!canGoForward}
      />
    </View>
  );
}

function Step({
  onPress, label, direction, disabled,
}: {
  onPress: () => void;
  label: string;
  direction: -1 | 1;
  disabled?: boolean;
}) {
  const Icon = direction === -1 ? CaretLeftIcon : CaretRightIcon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.step, disabled && styles.disabled]}
    >
      <Icon size={15} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  label: { ...typography.row, color: colors.text, fontWeight: '500' },
  step: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  disabled: { opacity: 0.3 },
});
