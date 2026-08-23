import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon } from 'phosphor-react-native';

import { useRestTimer } from '@/stores/rest-timer';
import { formatClock } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';

const SIZE = 132;
const STROKE = 7;
const STEP = 15;

interface Props {
  /** The duration to start from when nothing is running. */
  defaultSeconds: number;
  onChangeDefault: (seconds: number) => void;
}

/**
 * The rest timer, as a ring that empties.
 *
 * Two deliberate behaviours:
 *
 * **It never starts on its own.** It used to fire the moment a set was added,
 * which is wrong — the rest starts when you rack the bar, not when you type the
 * number, and those can be minutes apart. Only the play button starts it.
 *
 * **The duration is adjustable in place.** −15 / +15 change the running clock
 * *and* the remembered default, so the timer you actually use becomes the one
 * you get next time without a trip to Settings.
 *
 * The arc is drawn with `strokeDashoffset` against the circumference, so the
 * ring depletes clockwise from twelve — the same read as a kitchen timer.
 */
export function RestTimerRing({ defaultSeconds, onChangeDefault }: Props) {
  const remaining = useRestTimer((state) => state.remaining);
  const duration = useRestTimer((state) => state.duration);
  const start = useRestTimer((state) => state.start);
  const stop = useRestTimer((state) => state.stop);

  const running = remaining !== null;
  const shown = remaining ?? defaultSeconds;
  const total = running ? duration : defaultSeconds;

  const radiusPx = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * radiusPx;
  const fraction = total > 0 ? Math.max(0, Math.min(1, shown / total)) : 0;

  const adjust = (delta: number) => {
    const next = Math.max(15, Math.min(600, shown + delta));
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
            r={radiusPx}
            fill="none"
            stroke={colors.inset}
            strokeWidth={STROKE}
          />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={radiusPx}
            fill="none"
            stroke={running ? colors.accent : colors.neutral700}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - fraction)}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>

        <View style={styles.center}>
          <Text style={[styles.clock, running && { color: colors.accent }]}>
            {formatClock(shown)}
          </Text>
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
  wrap: { alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.md },
  ringWrap: { width: SIZE, height: SIZE },
  center: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  clock: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -1,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  caption: { ...typography.caption, fontSize: 10, color: colors.textMuted },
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
