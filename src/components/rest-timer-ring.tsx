import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon, StopIcon } from 'phosphor-react-native';

import { useRestTimer } from '@/stores/rest-timer';
import { formatClock } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';

const SIZE = 188;
const STROKE = 8;
const STEP = 5;

/**
 * An equilateral triangle inscribed in the square, point up.
 *
 * Height of an equilateral triangle is side × √3/2, so fitting one inside a
 * square means the side is a little wider than the box is tall. These are
 * worked out once rather than per render.
 */
const INSET = STROKE / 2 + 2;
const W = SIZE - INSET * 2;
const H = (W * Math.sqrt(3)) / 2;
const TOP = (SIZE - H) / 2;
const POINTS = [
  `${SIZE / 2},${TOP}`,
  `${SIZE - INSET},${TOP + H}`,
  `${INSET},${TOP + H}`,
].join(' ');
const PERIMETER = W * 3;

const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);

interface Props {
  /** The duration to start from when nothing is running. */
  defaultSeconds: number;
  onChangeDefault: (seconds: number) => void;
}

/**
 * The rest timer, as a triangle that empties.
 *
 * **Performance shape matters here.** An earlier version rebuilt the whole SVG
 * on every tick, because the component read `remaining` from the store and
 * re-rendered once a second — a second of work for an outline that only needed
 * to move continuously. The stroke now runs a single `Animated.timing` for the
 * whole duration and never re-renders; only the clock text updates per second,
 * isolated so nothing around it re-renders either.
 *
 * **It never starts on its own.** Rest begins when the bar is racked, not when
 * the number is typed, and those can be minutes apart.
 *
 * **Pause holds; stop discards.** Pausing freezes the outline where it is and
 * resumes from there.
 */
export function RestTimerRing({ defaultSeconds, onChangeDefault }: Props) {
  // Subscribing to booleans and the duration only — never to `remaining`, so
  // this component renders on start/pause/stop rather than on every tick.
  const active = useRestTimer((state) => state.remaining !== null);
  const paused = useRestTimer((state) => state.paused);
  const duration = useRestTimer((state) => state.duration);
  const start = useRestTimer((state) => state.start);
  const pause = useRestTimer((state) => state.pause);
  const resume = useRestTimer((state) => state.resume);
  const stop = useRestTimer((state) => state.stop);

  const progress = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!active) {
      progress.stopAnimation();
      progress.setValue(1);
      return;
    }
    if (paused) {
      // Freeze exactly where it is — no reset, no jump.
      progress.stopAnimation();
      return;
    }
    // Resume from wherever the outline currently sits, over the seconds that
    // are actually left, so pausing never distorts the remaining time.
    progress.stopAnimation((current: number) => {
      Animated.timing(progress, {
        toValue: 0,
        duration: Math.max(0, current) * duration * 1000,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();
    });
  }, [active, paused, duration, progress]);

  const adjust = (delta: number) => {
    const base = active ? duration : defaultSeconds;
    const next = Math.max(5, Math.min(600, base + delta));
    if (active) start(next);
    else onChangeDefault(next);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.shape}>
        <Svg width={SIZE} height={SIZE}>
          <Polygon
            points={POINTS}
            fill="none"
            stroke={colors.inset}
            strokeWidth={STROKE}
            strokeLinejoin="round"
          />
          <AnimatedPolygon
            points={POINTS}
            fill="none"
            stroke={paused ? colors.gold : active ? colors.accent : colors.neutral700}
            strokeWidth={STROKE}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={PERIMETER}
            strokeDashoffset={progress.interpolate({
              inputRange: [0, 1],
              outputRange: [PERIMETER, 0],
            })}
          />
        </Svg>

        <View style={styles.center}>
          <TimerText fallback={defaultSeconds} active={active} paused={paused} />
          <Text style={styles.caption}>
            {paused ? 'paused' : active ? 'resting' : 'rest timer'}
          </Text>
        </View>
      </View>

      <View style={styles.controls}>
        <Adjust label={`−${STEP}s`} onPress={() => adjust(-STEP)} />

        <Pressable
          style={[styles.play, paused && styles.playPaused]}
          onPress={() => {
            if (!active) start(defaultSeconds);
            else if (paused) resume();
            else pause();
          }}
          accessibilityRole="button"
          accessibilityLabel={
            !active ? 'Start rest timer' : paused ? 'Resume rest timer' : 'Pause rest timer'
          }
        >
          {active && !paused ? (
            <PauseIcon size={18} color={colors.onAccent} weight="fill" />
          ) : (
            <PlayIcon size={18} color={colors.onAccent} weight="fill" />
          )}
        </Pressable>

        <Adjust label={`+${STEP}s`} onPress={() => adjust(STEP)} />
      </View>

      {active ? (
        <View style={styles.secondary}>
          <Pressable
            onPress={() => start(duration)}
            hitSlop={8}
            style={styles.textAction}
            accessibilityRole="button"
            accessibilityLabel="Restart rest timer"
          >
            <ArrowCounterClockwiseIcon size={12} color={colors.textMuted} />
            <Text style={styles.textActionLabel}>Restart</Text>
          </Pressable>
          <Pressable
            onPress={stop}
            hitSlop={8}
            style={styles.textAction}
            accessibilityRole="button"
            accessibilityLabel="Stop rest timer"
          >
            <StopIcon size={12} color={colors.textMuted} />
            <Text style={styles.textActionLabel}>Stop</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.hint}>Starts only when you press play</Text>
      )}
    </View>
  );
}

/**
 * The only thing that re-renders each second.
 *
 * Isolating the subscription here keeps the outline, the controls and the
 * screen behind them still while the clock counts.
 */
function TimerText({
  fallback, active, paused,
}: {
  fallback: number;
  active: boolean;
  paused: boolean;
}) {
  const remaining = useRestTimer((state) => state.remaining);
  const tint = paused ? colors.gold : active ? colors.accent : colors.text;
  return (
    <Text style={[styles.clock, { color: tint }]}>
      {formatClock(remaining ?? fallback)}
    </Text>
  );
}

function Adjust({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      style={styles.adjust}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.adjustLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.xl },
  shape: { width: SIZE, height: SIZE },
  center: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    // Nudged down: the visual centre of a point-up triangle sits below the
    // geometric centre of its bounding box.
    paddingTop: SIZE * 0.16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  clock: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  caption: { ...typography.caption, fontSize: 11, color: colors.textMuted },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  adjust: {
    paddingVertical: 9,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  adjustLabel: {
    ...typography.label,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  play: {
    width: 52, height: 52, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  playPaused: { backgroundColor: colors.gold },
  secondary: { flexDirection: 'row', gap: spacing.xl },
  textAction: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  textActionLabel: { ...typography.caption, fontSize: 10, color: colors.textMuted },
  hint: { ...typography.caption, fontSize: 10, color: colors.textFaint },
});
