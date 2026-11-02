import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { PlayIcon, StopIcon } from 'phosphor-react-native';

import { useHourTimer } from '@/features/hours';
import { useStrings } from '@/i18n';
import { elapsedClock } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { HourCategory } from '@/types';

interface Props {
  /** The categories that can be timed — the live ones, in order. */
  categories: readonly HourCategory[];
  /** Whether the day on screen is today: a stopwatch logs real time, so it starts only there. */
  isToday: boolean;
}

/**
 * Start a category, stop it later, and the time is logged — instead of
 * working out "about two and a half hours" at the end of the day.
 *
 * Under the grid rather than inside its cells: a cell already holds a name,
 * a number and a goal, three to a row, and a play button in each would crowd
 * all of them. Idle, it is a row of small play chips; running, it becomes one
 * bar with the clock and Stop, which stays visible on any day so a running
 * stopwatch is never forgotten.
 *
 * Splitting a run at midnight and keeping each day inside its 24 hours is
 * `lib/hour-timer.ts`; when something did not fit, this says so.
 */
export function HourTimerStrip({ categories, isToday }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.today.hours.timer;
  const { startTimer, stopTimer } = useHourTimer();
  const running = categories.find((category) => category.timerStartedAt !== null) ?? null;

  /* The clock ticks only while something runs. */
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  const reportLost = (lost: number | undefined) => {
    if (lost !== undefined && lost > 0) Alert.alert(words.lostTitle, words.lostBody(lost));
  };

  if (running?.timerStartedAt) {
    return (
      <View style={styles.running} accessibilityLiveRegion="polite">
        <View style={[styles.dot, { backgroundColor: running.color }]} />
        <Text style={styles.runningName} numberOfLines={1}>{words.running(running.name)}</Text>
        <Text style={styles.clock}>{elapsedClock(running.timerStartedAt, now)}</Text>
        <Pressable
          style={styles.stop}
          onPress={() => reportLost(stopTimer(running.id))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={words.stopLabel(running.name)}
        >
          <StopIcon size={13} color={colors.onAccent} weight="fill" />
          <Text style={styles.stopLabel}>{words.stop}</Text>
        </Pressable>
      </View>
    );
  }

  if (!isToday || categories.length === 0) return null;

  return (
    <View style={styles.idle}>
      <Text style={styles.title}>{words.title}</Text>
      <View style={styles.chips}>
        {categories.map((category) => (
          <Pressable
            key={category.id}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
            onPress={() => reportLost(startTimer(category.id))}
            accessibilityRole="button"
            accessibilityLabel={words.start(category.name)}
          >
            <PlayIcon size={11} color={colors.accent} weight="fill" />
            <Text style={styles.chipLabel} numberOfLines={1}>{category.name}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.hint}>{words.hint}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  idle: { gap: t.spacing.sm, paddingTop: t.spacing.md },
  title: { ...typography.label, color: t.colors.textSecondary, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: t.spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  pressed: { opacity: 0.7 },
  chipLabel: { ...typography.label, color: t.colors.text, maxWidth: 110 },
  hint: { ...typography.caption, color: t.colors.textFaint, textAlign: 'center' },
  running: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    marginTop: t.spacing.md,
    paddingVertical: t.spacing.sm,
    paddingLeft: t.spacing.md,
    paddingRight: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '55',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  runningName: { ...typography.label, color: t.colors.text, flexShrink: 1 },
  clock: {
    ...typography.row,
    color: t.colors.accent,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginLeft: 'auto',
  },
  stop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accent,
  },
  stopLabel: { ...typography.label, color: t.colors.onAccent },
}));
