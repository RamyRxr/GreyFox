import { useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { FireIcon } from 'phosphor-react-native';

import { useStrings } from '@/i18n';
import { colors, makeStyles, motion, typography } from '@/theme';

interface Props {
  streak: number;
  /** One line under the number, e.g. "5 of 7 days this week". */
  caption: string;
}

/**
 * The streak, given room to be the opening statement of the screen.
 *
 * It was a small badge in the corner of the header despite being the emotional
 * core of the app. The header badge stays as the persistent counter on the
 * other tabs; this is the version on Today, where there is space for it.
 *
 * The number counts up on mount rather than appearing — a small thing, but it
 * makes the figure feel earned rather than merely displayed.
 */
export function HeroStreak({ streak, caption }: Props) {
  const styles = useStyles();
  const words = useStrings().today.streak;

  const display = useCountUp(streak);

  return (
    <View style={styles.wrap}>
      <View style={styles.numberRow}>
        <FireIcon size={30} color={colors.gold} weight="fill" />
        <Text style={styles.number}>{display}</Text>
        <Text style={styles.unit}>{words.unit(streak)}</Text>
      </View>
      <Text style={styles.caption}>{caption}</Text>
    </View>
  );
}

/**
 * Counts an integer up to `target`.
 *
 * The listener runs on the JS thread, which rules out the native driver — but
 * that is unavoidable for text, since only transforms and opacity can be
 * driven natively. One number ticking for under a second is not a cost.
 */
function useCountUp(target: number): number {
  const progress = useState(() => new Animated.Value(0))[0];
  const [value, setValue] = useState(0);

  useEffect(() => {
    const id = progress.addListener(({ value: fraction }) => {
      setValue(Math.round(fraction * target));
    });

    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: motion.celebrate,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    return () => progress.removeListener(id);
  }, [progress, target]);

  return value;
}

const useStyles = makeStyles((t) => ({
  wrap: { alignItems: 'center', paddingVertical: t.spacing.md, gap: 2 },
  numberRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  number: {
    ...typography.hero,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: { ...typography.row, color: t.colors.textMuted, alignSelf: 'flex-end', paddingBottom: 10 },
  caption: { ...typography.caption, color: t.colors.textMuted },
}));
