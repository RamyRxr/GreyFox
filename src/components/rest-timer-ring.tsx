import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon } from 'phosphor-react-native';

import { useRestTimer } from '@/stores/rest-timer';
import { formatClock } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';

const SIZE = 176;
const STROKE = 9;
const STEP = 5;

const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Props {
  /** The duration to start from when nothing is running. */
  defaultSeconds: number;
  onChangeDefault: (seconds: number) => void;
}

/**
 * The rest timer, as a ring that empties.
 *
 * **Performance shape matters here.** An earlier version rebuilt the whole SVG
 * on every tick, because the component read `remaining` from the store and
 * re-rendered once a second — one second of work for a circle that only needed
 * to move continuously. Now the arc runs a single `Animated.timing` for the
 * whole duration and never re-renders, and the only thing that updates per
 * second is the clock text, isolated in its own component so nothing around it
 * re-renders either.
 *
 * **It never starts on its own.** It used to fire the moment a set was added,
 * which is wrong — rest begins when the bar is racked, not when the number is
 * typed, and those can be minutes apart.
 *
 * **The duration adjusts in place.** −5 / +5 change the running clock *and* the
 * remembered default, so the timer you actually use becomes the one you get
 * next time without a trip to Settings.
 */
export function RestTimerRing({ defaultSeconds, onChangeDefault }: Props) {
  // Subscribing to booleans and the duration only — never to `remaining`, so
  // this component renders on start/stop rather than on every tick.
  const running = useRestTimer((state) => state.remaining !== null);
  const duration = useRestTimer((state) => state.duration);
  const start = useRestTimer((state) => state.start);
  const stop = useRestTimer((state) => state.stop);

  const progress = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    progress.stopAnimation();
    if (!running) {
      progress.setValue(1);
      return;
    }
    progress.setValue(1);
    Animated.timing(progress, {
      toValue: 0,
      duration: duration * 1000,
      easing: Easing.linear,
      // strokeDashoffset is not a native-driver property; the animation is a
      // single interpolation rather than per-frame JS, so the cost is one
      // timing driver rather than a render loop.
      useNativeDriver: false,
    }).start();
  }, [running, duration, progress]);

  const adjust = (delta: number) => {
    const base = running ? duration : defaultSeconds;
    const next = Math.max(5, Math.min(600, base + delta));
    if (running) start(next);
    else onChangeDefault(next);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.ringWrap}>
        <Svg width={SIZE} height={SIZE}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={colors.inset}
            strokeWidth={STROKE}
          />
          <AnimatedCircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={running ? colors.accent : colors.neutral700}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={progress.interpolate({
              inputRange: [0, 1],
              outputRange: [CIRCUMFERENCE, 0],
            })}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>

        <View style={styles.center}>
          <TimerText fallback={defaultSeconds} running={running} />
          <Text style={styles.caption}>{running ? 'resting' : 'rest timer'}</Text>
        </View>
      </View>

      <View style={styles.controls}>
        <Adjust label={`−${STEP}s`} onPress={() => adjust(-STEP)} />

        <Pressable
          style={[styles.play, running && styles.playOn]}
          onPress={() => (running ? stop() : start(defaultSeconds))}
          accessibilityRole="button"
          accessibilityLabel={running ? 'Stop rest timer' : 'Start rest timer'}
        >
          {running ? (
            <PauseIcon size={18} color={colors.onAccent} weight="fill" />
          ) : (
            <PlayIcon size={18} color={colors.onAccent} weight="fill" />
          )}
        </Pressable>

        <Adjust label={`+${STEP}s`} onPress={() => adjust(STEP)} />
      </View>

      {running ? (
        <Pressable
          onPress={() => start(duration)}
          hitSlop={8}
          style={styles.reset}
          accessibilityRole="button"
          accessibilityLabel="Restart rest timer"
        >
          <ArrowCounterClockwiseIcon size={12} color={colors.textMuted} />
          <Text style={styles.resetLabel}>Restart</Text>
        </Pressable>
      ) : (
        <Text style={styles.hint}>Starts only when you press play</Text>
      )}
    </View>
  );
}

/**
 * The only thing that re-renders each second.
 *
 * Isolating the subscription here is what keeps the ring, the controls and the
 * screen behind them still while the clock counts.
 */
function TimerText({ fallback, running }: { fallback: number; running: boolean }) {
  const remaining = useRestTimer((state) => state.remaining);
  return (
    <Text style={[styles.clock, running && { color: colors.accent }]}>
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
  // Generous padding around the ring: it is the screen's focal point while
  // resting, and it read as cramped against the card edge.
  wrap: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.xl },
  ringWrap: { width: SIZE, height: SIZE },
  center: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  clock: {
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -1,
    color: colors.text,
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
  playOn: { backgroundColor: colors.gold },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  resetLabel: { ...typography.caption, fontSize: 10, color: colors.textMuted },
  hint: { ...typography.caption, fontSize: 10, color: colors.textFaint },
});
