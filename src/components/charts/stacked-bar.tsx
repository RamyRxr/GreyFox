import { useEffect, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';

import { makeStyles, motion, typography } from '@/theme';

export interface Segment {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface Props {
  segments: Segment[];
  /** Total the bar represents. Defaults to the sum of the segments. */
  total?: number;
  /** Caption under the bar, e.g. "16.0 h of 24". */
  caption?: string;
}

/**
 * Several values as one horizontal bar.
 *
 * Four numbers in four boxes have to be read four times; the same four as
 * proportions of one bar is a single glance. This sits above the editable
 * grid on Today rather than replacing it — the bar is for reading, the grid
 * is for writing, and they are genuinely different jobs.
 *
 * Widths ease outward on mount so the bar arrives rather than appearing.
 */
export function StackedBar({ segments, total, caption }: Props) {
  const styles = useStyles();

  const sum = segments.reduce((acc, segment) => acc + segment.value, 0);
  const denominator = total ?? sum;
  const grow = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    Animated.timing(grow, {
      toValue: 1,
      duration: motion.slow,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [grow]);

  if (denominator <= 0) {
    return <View style={styles.track} />;
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.track}>
        {segments
          .filter((segment) => segment.value > 0)
          .map((segment) => (
            <Animated.View
              key={segment.id}
              style={{
                backgroundColor: segment.color,
                width: grow.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', `${(segment.value / denominator) * 100}%`],
                }),
              }}
            />
          ))}
      </View>

      <View style={styles.legend}>
        {segments
          .filter((segment) => segment.value > 0)
          .map((segment) => (
            <View key={segment.id} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: segment.color }]} />
              <Text style={styles.legendLabel}>{segment.label}</Text>
            </View>
          ))}
        {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: 7 },
  track: {
    flexDirection: 'row',
    height: 10,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    overflow: 'hidden',
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legendLabel: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  caption: { ...typography.caption, fontSize: 12, color: t.colors.textFaint, marginLeft: 'auto' },
}));
