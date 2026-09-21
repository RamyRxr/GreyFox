import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import {
  CaretRightIcon, ChartLineUpIcon, GearSixIcon, PlusIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  Card, DeltaChip, Ring, Row, Screen, ScreenHeader, SectionDivider, Sparkline,
} from '@/components';
import { useCardioSessions, useCardioTypes, useMonthlyTotals } from '@/features/cardio';
import { useWeekCardioKm } from '@/features/home';
import { useStreak } from '@/features/settings';
import { formatKm, formatPace, paceSecondsPerKm } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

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
  const styles = useStyles();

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

      <SectionDivider
        label="This month"
        icon={<ChartLineUpIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <View style={styles.hero}>
          <View style={styles.heroHead}>
            {/* The rule above already says "this month" — saying it twice
                makes the card look like it is introducing itself. */}
            <View style={styles.heroText}>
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

      {/* Was a hand-rolled uppercase label; this is the same idea as the
          rule the rest of the app uses, so it now uses the rule. */}
      <SectionDivider
        label="Activities"
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={types.length > 0 ? String(types.length) : undefined}
      />

      <View style={styles.section}>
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

      <SectionDivider
        label="Manage"
        icon={<GearSixIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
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

const useStyles = makeStyles((t) => ({
  hero: { padding: t.spacing.lg, gap: t.spacing.md },
  heroHead: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.md },
  heroText: { flex: 1, gap: 1 },
  heroNumberRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  heroNumber: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -1.2,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  heroUnit: { ...typography.row, color: t.colors.textMuted },
  section: { gap: t.spacing.sm },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  activityText: { flex: 1, minWidth: 0, gap: 3 },
  activityName: { fontSize: 15, fontWeight: '500', color: t.colors.text },
  activityStat: {
    ...typography.caption,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  /* `textFaint`, not a raw ramp step — `neutral700` is 2.4:1 here. */
  activityLast: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
