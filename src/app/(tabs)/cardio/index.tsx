import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretRightIcon, PlusIcon } from 'phosphor-react-native';

import {
  Card, CardLabel, DeltaChip, Ring, Row, Screen, ScreenHeader, Sparkline,
} from '@/components';
import { useCardioSessions, useCardioTypes, useMonthlyTotals } from '@/features/cardio';
import { useWeekCardioKm } from '@/features/home';
import { useStreak } from '@/features/settings';
import { formatKm, formatPace, paceSecondsPerKm } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';

/**
 * `cardio-types` — the activity types and their totals.
 *
 * The prototype calls these "sections"; the schema calls them types. One word
 * is better than two, so the app says types everywhere.
 *
 * The month summary at the top is new: the tab previously opened on a list of
 * two rows with no sense of how the month was going. Weekly goals are set in
 * `settings-cardio` and were never visualised, so each activity now carries
 * its own ring.
 */
export default function CardioTypesScreen() {
  const router = useRouter();
  const types = useCardioTypes();
  const totals = useMonthlyTotals();
  const sessions = useCardioSessions();
  const weekKm = useWeekCardioKm();
  const streak = useStreak();

  const monthM = Object.values(totals).reduce((sum, total) => sum + total.distanceM, 0);
  const monthSessions = Object.values(totals).reduce((sum, total) => sum + total.sessions, 0);
  const weekTotal = weekKm.reduce((sum, km) => sum + km, 0);

  return (
    <Screen>
      <ScreenHeader
        variant="root"
        subtitle={`${monthSessions} sessions this month`}
        title="Cardio"
        streak={streak}
      />

      <Card>
        <View style={styles.hero}>
          <View style={styles.heroHead}>
            <View style={styles.heroText}>
              <Text style={styles.heroLabel}>THIS MONTH</Text>
              <View style={styles.heroNumberRow}>
                <Text style={styles.heroNumber}>{(monthM / 1000).toFixed(1)}</Text>
                <Text style={styles.heroUnit}>km</Text>
              </View>
            </View>
            <DeltaChip current={weekTotal} previous={17.4} unit="km" />
          </View>
          <Sparkline values={weekKm} height={30} width={6} />
        </View>
      </Card>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>ACTIVITIES</Text>
        {types.map((type) => {
          const total = totals[type.id];
          const goalM = type.weeklyDistanceGoalM;
          const doneM = total?.distanceM ?? 0;
          const latest = sessions.find((session) => session.cardioTypeId === type.id);
          const pace = latest
            ? paceSecondsPerKm(latest.durationSeconds, latest.distanceM)
            : null;

          return (
            <Pressable
              key={type.id}
              style={styles.activity}
              onPress={() => router.push(`/cardio/type/${type.id}`)}
              accessibilityRole="button"
            >
              <Ring
                progress={goalM ? doneM / goalM : 0}
                label={goalM ? `${Math.round((doneM / goalM) * 100)}%` : '—'}
                sub={goalM ? 'of goal' : 'no goal'}
              />
              <View style={styles.activityText}>
                <Text style={styles.activityName}>{type.name}</Text>
                <Text style={styles.activityStat}>
                  {total
                    ? `${total.sessions} session${total.sessions === 1 ? '' : 's'} · ${formatKm(total.distanceM, 1)}`
                    : 'No sessions yet'}
                </Text>
                {latest ? (
                  <Text style={styles.activityLast}>
                    Last: {formatKm(latest.distanceM)} at {formatPace(pace, ' /km')}
                  </Text>
                ) : null}
              </View>
              <CaretRightIcon size={15} color={colors.textFaint} />
            </Pressable>
          );
        })}
      </View>

      <Card>
        <CardLabel>Manage</CardLabel>
        <Row
          label="Add activity"
          accent
          icon={<PlusIcon size={16} color={colors.accent} />}
          onPress={() => router.push('/cardio/type/new')}
        />
      </Card>

      <Text style={styles.note}>
        Recording a session happens in the Today tab — this tab is the catalogue
        and the history.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: spacing.lg, gap: spacing.md },
  heroHead: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  heroText: { flex: 1, gap: 1 },
  heroLabel: { ...typography.cardLabel, color: colors.textMuted },
  heroNumberRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  heroNumber: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -1.2,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  heroUnit: { ...typography.row, color: colors.textMuted },
  section: { gap: spacing.sm },
  sectionLabel: { ...typography.cardLabel, color: colors.textMuted },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  activityText: { flex: 1, minWidth: 0, gap: 3 },
  activityName: { fontSize: 15, fontWeight: '500', color: colors.text },
  activityStat: {
    ...typography.caption,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  activityLast: { ...typography.caption, fontSize: 10.5, color: colors.neutral700 },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
