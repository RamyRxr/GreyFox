import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon, StopIcon } from 'phosphor-react-native';

import { AnimatedDigits } from '../ui/animated-digits';
import { useStrings } from '@/i18n';
import { useRestTimer } from '@/stores/rest-timer';
import { formatClock } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

const SIZE = 188;
const STROKE = 8;
const STEP = 5;

/**
 * A circle inset from the edge so the stroke is not clipped.
 *
 * Inset by half the stroke — SVG centres a stroke on the path, so half of it
 * falls outside the radius — plus two more points of air.
 */
const CENTRE = SIZE / 2;
const RADIUS = CENTRE - STROKE / 2 - 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * SVG starts a circle at three o'clock. A timer that empties has to start at
 * twelve, so the whole shape is turned a quarter back.
 */
const START_AT_TOP = `rotate(-90 ${CENTRE} ${CENTRE})`;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Props {
  /** The duration to start from when nothing is running. */
  defaultSeconds: number;
  onChangeDefault: (seconds: number) => void;
}

/**
 * The rest timer, as a circle that empties.
 *
 * A rounded square before this, which was the wrong shape twice over: a
 * countdown is read as a proportion of a turn, and a square's stroke covers
 * its corners faster than its sides, so the same second looked longer along
 * the top than through a corner. A circle spends every second identically,
 * which is the one thing this shape has to be honest about.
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
  const styles = useStyles();
  const t = useStrings();
  const words = t.workout.rest;

  // Subscribing to booleans and the duration only — never to `remaining`, so
  // this component renders on start/pause/stop rather than on every tick.
  const active = useRestTimer((state) => state.remaining !== null);
  const paused = useRestTimer((state) => state.paused);
  const duration = useRestTimer((state) => state.duration);
  const start = useRestTimer((state) => state.start);
  const pause = useRestTimer((state) => state.pause);
  const resume = useRestTimer((state) => state.resume);
  const stop = useRestTimer((state) => state.stop);
  const runId = useRestTimer((state) => state.runId);

  const progress = useState(() => new Animated.Value(1))[0];
  /** Which run the ring is currently drawing, so a restart can be told apart. */
  const lastRun = useRef(0);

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

    /*
      A fresh run starts from a full ring.

      Only when the run actually changed: resuming from a pause has to pick
      up where it left off, which is what the `stopAnimation` callback below
      is for.
    */
    if (runId !== lastRun.current) {
      lastRun.current = runId;
      progress.setValue(1);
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
    /*
      `runId` is in here because Restart changes nothing else.

      Pressing it on a running timer keeps the same duration, stays active
      and stays unpaused — so without a counter this effect never re-ran and
      the ring carried on sweeping from wherever it had got to, while the
      clock in the middle started again from the top. Two readings of the
      same timer disagreeing is worse than either being wrong.
    */
  }, [active, paused, duration, progress, runId]);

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
          <Circle
            cx={CENTRE}
            cy={CENTRE}
            r={RADIUS}
            fill="none"
            stroke={colors.inset}
            strokeWidth={STROKE}
          />
          <AnimatedCircle
            cx={CENTRE}
            cy={CENTRE}
            r={RADIUS}
            transform={START_AT_TOP}
            fill="none"
            stroke={paused ? colors.gold : active ? colors.accent : colors.neutral700}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={progress.interpolate({
              inputRange: [0, 1],
              outputRange: [CIRCUMFERENCE, 0],
            })}
          />
        </Svg>

        <View style={styles.center}>
          <TimerText fallback={defaultSeconds} active={active} paused={paused} />
          <Text style={styles.caption}>
            {paused ? words.ringPaused : active ? words.ringResting : words.ringIdle}
          </Text>
        </View>
      </View>

      <View style={styles.controls}>
        <Adjust label={`−${t.format.rest(STEP)}`} onPress={() => adjust(-STEP)} />

        <Pressable
          style={[styles.play, paused && styles.playPaused]}
          onPress={() => {
            if (!active) start(defaultSeconds);
            else if (paused) resume();
            else pause();
          }}
          accessibilityRole="button"
          accessibilityLabel={
            !active ? words.start : paused ? words.resume : words.pause
          }
        >
          {active && !paused ? (
            <PauseIcon size={18} color={colors.onAccent} weight="fill" />
          ) : (
            <PlayIcon size={18} color={colors.onAccent} weight="fill" />
          )}
        </Pressable>

        <Adjust label={`+${t.format.rest(STEP)}`} onPress={() => adjust(STEP)} />
      </View>

      {active ? (
        <View style={styles.secondary}>
          <Pressable
            onPress={() => start(duration)}
            style={styles.secondaryButton}
            accessibilityRole="button"
            accessibilityLabel={words.restart}
          >
            <ArrowCounterClockwiseIcon size={15} color={colors.textSecondary} />
            <Text style={styles.secondaryLabel}>{words.restartButton}</Text>
          </Pressable>
          <Pressable
            onPress={stop}
            style={[styles.secondaryButton, styles.stopButton]}
            accessibilityRole="button"
            accessibilityLabel={words.stop}
          >
            <StopIcon size={15} color={colors.warm} weight="fill" />
            <Text style={[styles.secondaryLabel, { color: colors.warm }]}>{words.stopButton}</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.hint}>{words.hint}</Text>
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
    <AnimatedDigits
      value={formatClock(remaining ?? fallback)}
      fontSize={34}
      color={tint}
      // A rest timer only ever counts down, so the digits always roll
      // downwards. Left on `dynamic` the 10 → 09 tick would roll *up*,
      // because 0 is less than 9 — the one place the obvious rule is wrong.
      direction="down"
    />
  );
}

function Adjust({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
  wrap: { paddingVertical: t.spacing.xxl, paddingHorizontal: t.spacing.lg, alignItems: 'center', gap: t.spacing.xl },
  shape: { width: SIZE, height: SIZE },
  center: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  caption: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  controls: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg },
  adjust: {
    paddingVertical: 9,
    paddingHorizontal: 15,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  adjustLabel: {
    ...typography.label,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  play: {
    width: 52, height: 52, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  playPaused: { backgroundColor: t.colors.gold },
  secondary: { flexDirection: 'row', gap: t.spacing.sm, alignSelf: 'stretch' },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  stopButton: { borderColor: t.colors.warm + '55' },
  secondaryLabel: { ...typography.label, fontWeight: '600', color: t.colors.textSecondary },
  hint: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
}));
