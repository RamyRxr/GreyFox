import { Pressable, Text, View } from 'react-native';
import { ArrowUUpLeftIcon } from 'phosphor-react-native';

import { Segmented } from '../ui/segmented';
import { StepButton } from '../ui/step-button';
import { useStrings } from '@/i18n';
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
  const t = useStrings();
  const words = t.ui.periodNav;

  return (
    <View style={styles.wrap}>
      <Segmented options={views} labels={t.common.periods} value={period} onChange={onPeriodChange} full />

      <View style={styles.nav}>
        <StepButton direction={-1} onPress={() => onStep(-1)} label={words.previous[period]} />
        <Text style={styles.label}>{label}</Text>
        <StepButton
          direction={1}
          onPress={() => onStep(1)}
          disabled={!canGoForward}
          label={words.next[period]}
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
          accessibilityLabel={words.backToThis[period]}
        >
          <ArrowUUpLeftIcon size={13} color={colors.today} />
          <Text style={styles.nowLabel}>
            {words.backTo[period]}
          </Text>
        </Pressable>
      ) : null}
    </View>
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
}));
