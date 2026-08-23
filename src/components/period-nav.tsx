import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import { Segmented } from './segmented';
import { colors, radius, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;

interface Props {
  period: GraphView;
  onPeriodChange: (period: GraphView) => void;
  /** Heading for the period being shown — "Aug 12 – 18", "August 2026". */
  label: string;
  onStep: (direction: -1 | 1) => void;
  canGoForward: boolean;
}

/**
 * Period switch plus back/forward through history.
 *
 * The switch alone was not enough: all three options showed the same seven
 * bars under the same heading, so changing it appeared to do nothing. Pairing
 * it with a label that names the period, and arrows that move through them,
 * is what makes the control mean something.
 */
export function PeriodNav({
  period, onPeriodChange, label, onStep, canGoForward,
}: Props) {
  return (
    <View style={styles.wrap}>
      <Segmented options={VIEWS} value={period} onChange={onPeriodChange} full />

      <View style={styles.nav}>
        <Step direction={-1} onPress={() => onStep(-1)} label={`Previous ${period}`} />
        <Text style={styles.label}>{label}</Text>
        <Step
          direction={1}
          onPress={() => onStep(1)}
          disabled={!canGoForward}
          label={`Next ${period}`}
        />
      </View>
    </View>
  );
}

function Step({
  direction, onPress, disabled, label,
}: {
  direction: -1 | 1;
  onPress: () => void;
  disabled?: boolean;
  label: string;
}) {
  const Icon = direction === -1 ? CaretLeftIcon : CaretRightIcon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.step, disabled && styles.stepDisabled]}
    >
      <Icon size={15} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  nav: {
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
  label: { ...typography.row, fontWeight: '500', color: colors.text },
  step: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  stepDisabled: { opacity: 0.3 },
});
