import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ChartLineUpIcon, ClockCounterClockwiseIcon,
} from 'phosphor-react-native';

import {
  Card, EmptyState, Screen, ScreenHeader, SectionDivider, StatRow, StatTile,
} from '@/components';
import { useSessionVolume, useWorkoutHistory } from '@/features/gym';
import { countSets, formatKg, relativeDay } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

/**
 * Every session, newest first.
 *
 * The app could show one exercise's history and one day's summary, but never
 * "what have I actually been doing" — which is the question you ask when
 * deciding what to train next. Sessions are the unit here, because that is how
 * training is planned and remembered.
 */
export default function WorkoutHistoryScreen() {
  const styles = useStyles();

  const router = useRouter();
  const history = useWorkoutHistory();
  /*
    What each session actually moved, rather than `reps × weightKg`.

    The stored number is zero for a pull-up and the belt alone for a weighted
    dip, so a session of either read as no volume at all in this list while the
    same session's own page named a real figure. See `useSessionVolume`.
  */
  const volumeOf = useSessionVolume();

  const totalMinutes = history.reduce((sum, session) => sum + session.minutes, 0);
  // Sets, not rows: a set dropped into a second weight is still one set.
  const totalSets = history.reduce(
    (sum, session) =>
      sum + session.entries.reduce((count, entry) => count + countSets(entry.sets), 0),
    0,
  );

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Workout log"
        subtitle={`Gym · ${history.length} session${history.length === 1 ? '' : 's'}`}
      />

      {history.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BarbellIcon size={30} color={colors.textFaint} />}
            title="No sessions yet"
            hint="Finish a workout from the Today tab and it lands here."
          />
        </Card>
      ) : (
        <>
          <SectionDivider
            label="All time"
            icon={<ChartLineUpIcon size={13} color={colors.textSecondary} />}
          />

          <StatRow>
            <StatTile value={String(history.length)} label="sessions" accent />
            <StatTile value={formatHours(totalMinutes)} label="time trained" />
            <StatTile value={String(totalSets)} label="sets logged" />
          </StatRow>

          <SectionDivider
            label="Sessions"
            icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
            value={String(history.length)}
          />

          {history.map((session) => {
            const sets = session.entries.reduce(
              (count, entry) => count + countSets(entry.sets),
              0,
            );
            const volume = volumeOf(session);
            return (
              <View
                key={session.date}
                style={styles.card}
                onTouchEnd={() => router.push(`/gym/history/${session.date}`)}
              >
                <View style={styles.head}>
                  <View style={styles.headText}>
                    <Text style={styles.date}>{session.date}</Text>
                    <Text style={styles.relative}>
                      {session.templateName ?? 'Workout'} · {relativeDay(session.date)}
                    </Text>
                  </View>
                  <CaretRightIcon size={15} color={colors.textFaint} />
                </View>

                <View style={styles.meta}>
                  <Meta value={`${session.minutes} min`} label="time" />
                  <Meta value={String(session.entries.length)} label="exercises" />
                  <Meta value={String(sets)} label="sets" />
                  <Meta value={formatKg(volume)} label="volume" />
                </View>

                <Text style={styles.exercises} numberOfLines={2}>
                  {session.entries.map((entry) => entry.name).join(' · ')}
                </Text>
              </View>
            );
          })}
        </>
      )}
    </Screen>
  );
}

function Meta({ value, label }: { value: string; label: string }) {
  const styles = useStyles();

  return (
    <View style={styles.metaItem}>
      <Text style={styles.metaValue}>{value}</Text>
      <Text style={styles.metaLabel}>{label}</Text>
    </View>
  );
}

function formatHours(total: number): string {
  if (total < 60) return `${total}m`;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

const useStyles = makeStyles((t) => ({
  card: {
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    padding: t.spacing.lg,
    gap: t.spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  headText: { flex: 1, gap: 2 },
  date: {
    fontSize: 16,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  relative: { ...typography.caption, color: t.colors.textMuted },
  meta: { flexDirection: 'row', gap: t.spacing.lg },
  metaItem: { gap: 1 },
  metaValue: {
    ...typography.value,
    fontWeight: '600',
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },
  metaLabel: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  exercises: { ...typography.caption, color: t.colors.textSecondary, lineHeight: 16 },
}));
