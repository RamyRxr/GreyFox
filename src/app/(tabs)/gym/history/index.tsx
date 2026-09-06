import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ChartLineUpIcon, ClockCounterClockwiseIcon,
} from 'phosphor-react-native';

import {
  Card, EmptyState, Screen, ScreenHeader, SectionDivider, StatRow, StatTile,
} from '@/components';
import { useWorkoutHistory } from '@/features/gym';
import { formatKg, relativeDay } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';

/**
 * Every session, newest first.
 *
 * The app could show one exercise's history and one day's summary, but never
 * "what have I actually been doing" — which is the question you ask when
 * deciding what to train next. Sessions are the unit here, because that is how
 * training is planned and remembered.
 */
export default function WorkoutHistoryScreen() {
  const router = useRouter();
  const history = useWorkoutHistory();

  const totalMinutes = history.reduce((sum, session) => sum + session.minutes, 0);
  const totalSets = history.reduce(
    (sum, session) =>
      sum + session.entries.reduce((count, entry) => count + entry.sets.length, 0),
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
              (count, entry) => count + entry.sets.length,
              0,
            );
            const volume = session.entries.reduce(
              (sum, entry) =>
                sum + entry.sets.reduce((v, set) => v + set.reps * set.weightKg, 0),
              0,
            );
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

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    padding: spacing.lg,
    gap: spacing.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headText: { flex: 1, gap: 2 },
  date: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  relative: { ...typography.caption, color: colors.textMuted },
  meta: { flexDirection: 'row', gap: spacing.lg },
  metaItem: { gap: 1 },
  metaValue: {
    ...typography.value,
    fontWeight: '600',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  metaLabel: { ...typography.caption, fontSize: 9.5, color: colors.textFaint },
  exercises: { ...typography.caption, color: colors.textSecondary, lineHeight: 16 },
});
