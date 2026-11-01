import { Text, View } from 'react-native';

import { ProgressBar } from '../ui/progress-bar';
import { useStrings, type Strings } from '@/i18n';
import { formatClock, type CardioTarget, type TargetProgress } from '@/lib';
import { makeStyles, typography } from '@/theme';

/** A target in its own unit: "5.00 km", "300 kcal", "00:45:00". */
function formatTargetAmount(t: Strings, target: CardioTarget, amount: number): string {
  switch (target.kind) {
    case 'distance': return t.format.km(amount);
    case 'calories': return t.format.kcal(amount);
    case 'duration': return formatClock(amount);
    case 'none': return '';
  }
}

/** "Target · 5.00 km", or "No target" — in the words it is given. */
export function describeTarget(t: Strings, target: CardioTarget): string {
  switch (target.kind) {
    case 'distance': return t.cardio.target.line(t.format.km(target.metres));
    case 'calories': return t.cardio.target.line(t.format.kcal(target.kcal));
    case 'duration': return t.cardio.target.line(formatClock(target.seconds));
    case 'none': return t.cardio.noTarget;
  }
}

interface Props {
  target: CardioTarget;
  progress: TargetProgress;
}

/**
 * What is left, counting down in the target's own unit, over a bar that
 * fills toward it.
 *
 * Remaining rather than done: during a run the question is "how much more",
 * and a number that falls to zero answers it at a glance. Once reached it
 * says so and by how much, and the bar stays full — it never overflows.
 */
export function TargetLine({ target, progress }: Props) {
  const styles = useStyles();
  const t = useStrings();

  const text = progress.reached
    ? t.cardio.target.reached(formatTargetAmount(t, target, progress.over))
    : t.cardio.target.left(formatTargetAmount(t, target, progress.remaining));

  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityLabel={text}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress.fraction * 100) }}
    >
      <Text style={[styles.text, progress.reached && styles.reached]}>{text}</Text>
      <ProgressBar progress={progress.fraction} height={8} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  text: {
    ...typography.row,
    fontWeight: '600',
    color: t.colors.text,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  reached: { color: t.colors.accent },
}));
