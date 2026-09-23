import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import {
  CaretRightIcon, ClockCounterClockwiseIcon, GearSixIcon, PlusIcon,
  SneakerMoveIcon, TrendUpIcon,
} from 'phosphor-react-native';

import {
  Card, CardioSessionRow, CardioWeekBars, DeltaChip, EmptyState, Ring, Row,
  Screen, ScreenHeader, SectionDivider, StatRow, StatTile,
} from '@/components';
import {
  useCardioSessions, useCardioTotals, useCardioTypes, useCardioWeek,
} from '@/features/cardio';
import { useSettings, useStreak } from '@/features/settings';
import {
  formatDuration, formatKm, formatPace, monthName, paceSecondsPerKm, todayKey,
} from '@/lib';
import { colors, innerEdge, makeStyles, typography } from '@/theme';

/** How many finished sessions the tab lists before it stops. */
const RECENT_SHOWN = 5;

/**
 * `cardio` — the week you are having, then the activities, then what you did.
 *
 * **It used to open on a single all-time number.** The hero summed every
 * session ever recorded under a rule that said "This month", the arrow beside
 * it compared the week against the literal `17.4`, and the tab carried no
 * history at all — so the one question you open it to ask, *what have I
 * actually been doing*, was the one it could not answer.
 *
 * The order here is that question, answered three ways and narrowing:
 *
 * 1. **This week** — the shape of the last seven days, because cardio is a
 *    habit and a habit is a pattern rather than a total.
 * 2. **Activities** — each one against its own weekly goal, so a week that
 *    was all cycling and no running says so.
 * 3. **Recent** — the sessions themselves, newest first. The specifics the
 *    two summaries above are made of.
 *
 * Recording still lives in Today. This tab is where you look; that tab is
 * where you write — the same split every other domain in the app follows.
 */
export default function CardioScreen() {
  const styles = useStyles();

  const router = useRouter();
  const settings = useSettings();
  const types = useCardioTypes();
  const sessions = useCardioSessions();
  const streak = useStreak();

  const week = useCardioWeek(settings.startOfWeek);
  /* The month is still worth having, as a second horizon under the week. */
  const month = todayKey().slice(0, 7);
  const totals = useCardioTotals(month);

  const monthM = Object.values(totals).reduce((sum, total) => sum + total.distanceM, 0);
  const monthSessions = Object.values(totals).reduce((sum, total) => sum + total.sessions, 0);

  const weekPace = paceSecondsPerKm(week.durationSeconds, week.distanceM);
  const namesById = new Map(types.map((type) => [type.id, type.name]));
  const recent = sessions.slice(0, RECENT_SHOWN);

  return (
    <Screen>
      <ScreenHeader
        variant="root"
        title="Cardio"
        subtitle={
          week.sessions === 0
            ? 'Nothing logged this week'
            : `${week.sessions} session${week.sessions === 1 ? '' : 's'} this week`
        }
        streak={streak}
      />

      {/* ------------------------------------------------------- this week */}

      <SectionDivider
        label="This week"
        icon={<TrendUpIcon size={13} color={colors.textSecondary} />}
        value={week.distanceM > 0 ? formatKm(week.distanceM, 1) : undefined}
      />

      <Card>
        <View style={styles.hero}>
          <View style={styles.heroHead}>
            <View style={styles.heroNumberRow}>
              <Text style={styles.heroNumber}>{(week.distanceM / 1000).toFixed(1)}</Text>
              <Text style={styles.heroUnit}>km</Text>
            </View>

            {/*
              Only once there is a week to compare against. "Up 100%" on your
              first week is arithmetic, not information.
            */}
            {week.previousM > 0 ? (
              <DeltaChip
                current={week.distanceM / 1000}
                previous={week.previousM / 1000}
                unit="km"
              />
            ) : null}
          </View>

          <CardioWeekBars
            dates={week.dates}
            byDay={week.byDay}
            weekStartsOn={settings.startOfWeek}
          />
        </View>

        {/*
          Three figures that are not the distance, because distance is already
          the headline above. Time is what it cost you and pace is whether it
          was any good — together they are the session, and neither can be
          read off the kilometres alone.
        */}
        <StatRow>
          <StatTile value={String(week.sessions)} label="sessions" />
          <StatTile value={formatDuration(week.durationSeconds)} label="moving" />
          <StatTile value={formatPace(weekPace)} label="avg pace" accent />
        </StatRow>
      </Card>

      {/* ------------------------------------------------------ activities */}

      <SectionDivider
        label="Activities"
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={types.length > 0 ? String(types.length) : undefined}
        caption="Rings show this week against each activity's weekly goal."
      />

      {types.length === 0 ? (
        <Card>
          <EmptyState
            icon={<SneakerMoveIcon size={28} color={colors.textFaint} />}
            title="No activities yet"
            hint="An activity is a kind of session — a run, a ride, a swim. Add the ones you actually do."
          />
        </Card>
      ) : null}

      <View style={styles.list}>
        {types.map((type) => {
          /*
            Weekly goals measured against the week, and against *this
            activity's* week.

            The ring used to read a month's distance against a weekly goal, so
            every activity showed several hundred percent by the third week
            and the ring stopped meaning anything. A weekly goal wants a
            weekly number — and it has to be this activity's, or a ride would
            fill the running ring.
          */
          const doneM = week.byType[type.id] ?? 0;
          const goalM = type.weeklyDistanceGoalM;
          const total = totals[type.id];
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
              accessibilityLabel={
                `${type.name}, ${total ? `${total.sessions} this month` : 'no sessions'}`
              }
            >
              <Ring
                progress={goalM ? doneM / goalM : 0}
                label={goalM ? `${Math.round((doneM / goalM) * 100)}%` : '—'}
                sub={goalM ? 'of goal' : 'no goal'}
              />

              <View style={styles.activityText}>
                <Text style={styles.activityName} numberOfLines={1}>{type.name}</Text>
                <Text style={styles.activityStat} numberOfLines={1}>
                  {total
                    ? `${total.sessions} in ${monthName(todayKey())} · ${formatKm(total.distanceM, 1)}`
                    : 'No sessions yet'}
                </Text>
                {latest ? (
                  <Text style={styles.activityLast} numberOfLines={1}>
                    Last {formatKm(latest.distanceM)} at {formatPace(pace, ' /km')}
                  </Text>
                ) : null}
              </View>

              <CaretRightIcon size={15} color={colors.textFaint} />
            </Pressable>
          );
        })}
      </View>

      {/* ---------------------------------------------------------- recent */}

      <SectionDivider
        label="Recent"
        icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
        value={sessions.length > 0 ? String(sessions.length) : undefined}
      />

      <Card>
        {recent.length === 0 ? (
          <EmptyState
            icon={<ClockCounterClockwiseIcon size={28} color={colors.textFaint} />}
            title="Nothing recorded yet"
            hint="Sessions you finish in the Today tab land here, newest first."
          />
        ) : (
          <View style={styles.sessions}>
            {recent.map((session) => (
              <CardioSessionRow
                key={session.id}
                session={session}
                typeName={namesById.get(session.cardioTypeId) ?? 'Activity'}
              />
            ))}
          </View>
        )}
      </Card>

      {sessions.length > RECENT_SHOWN ? (
        <Text style={styles.more}>
          and {sessions.length - RECENT_SHOWN} older — open an activity to see its history
        </Text>
      ) : null}

      {/* ---------------------------------------------------------- manage */}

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
        {monthSessions === 0
          ? `Nothing in ${monthName(todayKey())} yet. Recording a session happens in the Today tab.`
          : `${monthSessions} session${monthSessions === 1 ? '' : 's'} and `
            + `${formatKm(monthM, 1)} in ${monthName(todayKey())}. `
            + 'Recording a session happens in the Today tab.'}
      </Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  hero: { padding: t.spacing.lg, gap: t.spacing.lg },
  heroHead: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.md },
  heroNumberRow: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  heroNumber: {
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -1.4,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  heroUnit: { ...typography.row, color: t.colors.textMuted },

  list: { gap: t.spacing.sm },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    boxShadow: innerEdge(t.colors),
  },
  activityText: { flex: 1, minWidth: 0, gap: 3 },
  activityName: { fontSize: 15, fontWeight: '500', color: t.colors.text },
  activityStat: {
    ...typography.caption,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  activityLast: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },

  /* Hairlines between sessions, drawn by the rows' own top borders. */
  sessions: { paddingVertical: t.spacing.xs },
  more: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
  },
  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
