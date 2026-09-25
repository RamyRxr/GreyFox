import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { colors, makeStyles, motion } from '@/theme';

interface Props {
  /** 0–1. Values outside the range are clamped so a beaten target cannot overflow. */
  progress: number;
  color?: string;
  height?: number;
}

/**
 * A filling bar.
 *
 * The fill eases out rather than moving linearly, so it decelerates into
 * place — the bar "arrives" instead of stopping dead. Width cannot use the
 * native driver, which is fine at this size; the alternative is animating
 * `scaleX` on a full-width child, which distorts the rounded end cap.
 */
export function ProgressBar({ progress, color = colors.accent, height = 8 }: Props) {
  const styles = useStyles();

  /*
    Clamped so a bar can never draw past its track: over 100% is full, and a
    non-number — a 0 / 0 from a caller — is empty rather than a NaN width.
  */
  const clamped = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const width = useState(() => new Animated.Value(clamped))[0];

  useEffect(() => {
    Animated.timing(width, {
      toValue: clamped,
      duration: motion.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped, width]);

  return (
    <View style={[styles.track, { height }]}>
      <Animated.View
        style={[
          styles.fill,
          {
            backgroundColor: color,
            width: width.interpolate({
              inputRange: [0, 1],
              outputRange: ['0%', '100%'],
            }),
          },
        ]}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: {
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: t.radius.pill },
}));
