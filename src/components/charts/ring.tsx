import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors, makeStyles, typography } from '@/theme';

interface Props {
  /** 0–1. Clamped, so a beaten goal cannot wrap past the start. */
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  /** Large text inside the ring. */
  label?: string;
  /** Small text under the label. */
  sub?: string;
}

/**
 * A progress ring.
 *
 * Used where a proportion is the point and a bar would be too wide to sit
 * beside text — weekly cardio goals, session completion. The track is always
 * drawn, so an empty ring still reads as "nothing yet" rather than as a
 * missing element.
 */
export function Ring({
  progress, size = 52, stroke = 5, color = colors.accent, label, sub,
}: Props) {
  const styles = useStyles();

  const clamped = Math.max(0, Math.min(1, progress));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.inset}
          strokeWidth={stroke}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          // Start at twelve o'clock rather than three.
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {label ? (
        <View style={styles.center}>
          <Text style={styles.label}>{label}</Text>
          {sub ? <Text style={styles.sub}>{sub}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  sub: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
}));
