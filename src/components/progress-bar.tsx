import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

interface Props {
  /** 0–1. Values outside the range are clamped so a beaten target cannot overflow. */
  progress: number;
  color?: string;
  height?: number;
}

export function ProgressBar({ progress, color = colors.accent, height = 8 }: Props) {
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <View style={[styles.track, { height }]}>
      <View
        style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: color }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill },
});
