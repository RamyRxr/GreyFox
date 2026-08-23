import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import { addDays, formatFullDate, todayKey } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { DateKey } from '@/types';

interface Props {
  date: DateKey;
  onChange: (date: DateKey) => void;
  /**
   * Allow stepping past today.
   *
   * Today uses this so a day can be prepared in advance. The streak is
   * unaffected: it walks backwards from today, so a future entry simply is not
   * reached until that day arrives.
   */
  allowFuture?: boolean;
}

/**
 * `‹  Thursday, August 14  ›`
 *
 * Replaces a lone trailing chevron in the day-details header, which read as a
 * disclosure arrow rather than "go to the next day". The full weekday and month
 * are spelled out — an abbreviated date is harder to place at a glance, and
 * there is room for it.
 */
export function DayStepper({ date, onChange, allowFuture }: Props) {
  const canGoForward = allowFuture || date < todayKey();
  const isToday = date === todayKey();

  return (
    <View style={styles.row}>
      <Step
        onPress={() => onChange(addDays(date, -1))}
        label="Previous day"
        direction={-1}
      />

      <View style={styles.center}>
        <Text style={styles.label}>{formatFullDate(date)}</Text>
        {!isToday ? (
          <Pressable onPress={() => onChange(todayKey())} hitSlop={8}>
            <Text style={styles.jump}>Back to today</Text>
          </Pressable>
        ) : null}
      </View>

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
  center: { alignItems: 'center', gap: 1 },
  label: { ...typography.row, color: colors.text, fontWeight: '500' },
  jump: { ...typography.caption, fontSize: 10, color: colors.accent },
  step: {
    width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  disabled: { opacity: 0.3 },
});
