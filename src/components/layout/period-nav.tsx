import { Pressable, Text, View } from 'react-native';
import { ArrowUUpLeftIcon, CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import { Segmented } from '../ui/segmented';
import { colors, makeStyles, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['day', 'week', 'month', 'year'] as const;

interface Props {
  period: GraphView;
  onPeriodChange: (period: GraphView) => void;
  /** Heading for the period being shown — "Aug 12 – 18", "August 2026". */
  label: string;
  onStep: (direction: -1 | 1) => void;
  canGoForward: boolean;
  /** Jump back to the current period. Hidden when already there. */
  onNow: () => void;
  atNow: boolean;
  /** Which periods the switch offers. All four by default; an activity's distance has no single-day view. */
  views?: readonly GraphView[];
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
  period, onPeriodChange, label, onStep, canGoForward, onNow, atNow, views = VIEWS,
}: Props) {
  const styles = useStyles();

  return (
    <View style={styles.wrap}>
      <Segmented options={views} value={period} onChange={onPeriodChange} full />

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

      {/*
        Stepping back through history is easy and getting home was not. The
        button only exists when there is somewhere to go back to.
      */}
      {!atNow ? (
        <Pressable
          style={styles.now}
          onPress={onNow}
          accessibilityRole="button"
          accessibilityLabel={`Back to this ${period}`}
        >
          <ArrowUUpLeftIcon size={13} color={colors.today} />
          <Text style={styles.nowLabel}>
            {period === 'day' ? 'Back to today' : `Back to this ${period}`}
          </Text>
        </Pressable>
      ) : null}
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
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
  },
  label: { ...typography.row, fontWeight: '500', color: t.colors.text },
  now: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.today + '55',
  },
  nowLabel: { ...typography.label, color: t.colors.today, fontWeight: '500' },
  step: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  stepDisabled: { opacity: 0.3 },
}));
