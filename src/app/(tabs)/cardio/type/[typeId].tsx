import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import {
  ChartLineUpIcon, ClockCounterClockwiseIcon, PathIcon,
} from 'phosphor-react-native';

import {
  Badge, Button, Card, CardioRouteMap, CardLabel, DetailHero, EmptyState, Row, Screen,
  ScreenHeader, SectionDivider, Segmented,
} from '@/components';
import {
  useCardioSessions, useCardioType, useCardioWeek, useSessionTrack,
} from '@/features/cardio';
import { useSettings } from '@/features/settings';
import {
  findCardioRecords, formatDuration, formatKm, formatPace, paceSecondsPerKm,
  weekdayInitials,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;

/** `cardio-type-detail` — one activity's graph and its saved records. */
export default function CardioTypeScreen() {
  const styles = useStyles();

  const router = useRouter();
  const { typeId } = useLocalSearchParams<{ typeId: string }>();
  const [view, setView] = useState<GraphView>('week');
  /*
    Which session's route is on screen. Null means the newest, so the page
    opens on the run you just finished rather than on nothing.
  */
  const [openSession, setOpenSession] = useState<string | null>(null);

  const settings = useSettings();
  const type = useCardioType(typeId);
  const sessions = useCardioSessions(typeId);
  const week = useCardioWeek(settings.startOfWeek);

  // Records are derived by comparing sessions against each other, never
  // stored — the same reasoning as gym PRs. Gold marks achievement here
  // too, so the two tabs share one reward language.
  const records = findCardioRecords(sessions);

  /*
    The route of a finished session, drawn from the points saved with it.

    **Nothing showed this before.** A run recorded its shape, saved it, and
    then had no screen that drew it — the whole of GPS existed and only the
    distance it produced was ever visible.
  */
  const shown = sessions.find((session) => session.id === openSession) ?? sessions[0];
  const track = useSessionTrack(shown?.id);

  /*
    This activity's week, with the user's own week start.

    **Two things were wrong here and both were invisible.** The chart read
    `useWeekCardioKm`, which is *every* activity's distance — so opening
    "Running" drew a week that included the rides. And the day labels were a
    hardcoded `['M','T','W','T','F','S','S']`, so on a Sunday-start week every
    bar was captioned one day off. Neither throws; both just quietly describe
    somebody else's week.

    Derived from the same per-day walk the Cardio tab uses, filtered to this
    activity, so the two screens cannot disagree about the same seven days.
  */
  const initials = weekdayInitials(settings.startOfWeek);
  const byDay = week.dates.map((date) => sessions
    .filter((session) => session.sessionDate === date)
    .reduce((sum, session) => sum + session.distanceM, 0) / 1000);

  const bars = byDay.map((km, index) => ({
    value: km,
    label: initials[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));
  const hasData = byDay.some((km) => km > 0);

  if (!type) {
    return (
      <Screen>
        <ScreenHeader variant="page" subtitle="Cardio" title="Activity" />
        <Card><EmptyState title="Activity not found" /></Card>
      </Screen>
    );
  }

  return (
    <Screen>
      {/* The header names the kind of screen; the activity names itself in
          the body, where it has room to wrap. See `DetailHero`. */}
      <ScreenHeader variant="page" subtitle="Cardio" title="Activity" />

      <DetailHero
        name={type.name}
        meta={type.description || `${sessions.length} session${sessions.length === 1 ? '' : 's'} logged`}
      />

      <SectionDivider
        label="Distance"
        icon={<ChartLineUpIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        {/* The rule above says "Distance"; this says over what. */}
        <CardLabel action={<Segmented options={VIEWS} value={view} onChange={setView} />}>
          Per day
        </CardLabel>
        {hasData ? (
          <View style={styles.chart}>
            <BarChart
              data={bars}
              disableScroll
              isAnimated
              animationDuration={700}
              barWidth={18}
              barBorderRadius={4}
              spacing={16}
              initialSpacing={10}
              height={120}
              hideRules
              hideYAxisText
              yAxisColor="transparent"
              xAxisColor={colors.divider}
              xAxisLabelTextStyle={styles.axisLabel}
            />
          </View>
        ) : (
          <EmptyState title="Nothing this week" hint="Record a session to fill this in." />
        )}
      </Card>

      {/*
        The route, when the shown session has one.

        Sessions logged before GPS, or recorded with location refused, have no
        points — the section simply is not there rather than showing an empty
        map, which would read as a route that failed to load.
      */}
      {shown && track.length > 1 ? (
        <>
          <SectionDivider
            label="Route"
            icon={<PathIcon size={13} color={colors.textSecondary} />}
            caption={
              shown.id === sessions[0]?.id
                ? 'Your most recent session. Tap another below to see its route.'
                : shown.title ?? shown.sessionDate
            }
          />
          <CardioRouteMap
            track={track}
            seconds={shown.durationSeconds}
            distanceM={shown.distanceM}
          />
        </>
      ) : null}

      <SectionDivider
        label="Records"
        icon={<ClockCounterClockwiseIcon size={13} color={colors.textSecondary} />}
        value={sessions.length > 0 ? String(sessions.length) : undefined}
      />

      <Card>
        {sessions.length === 0 ? (
          <EmptyState
            title="No sessions yet"
            hint="Start one from the Today tab and it will appear here."
          />
        ) : (
          sessions.map((session) => (
            <View key={session.id}>
              {/* Pressable so the map above can be pointed at any session. */}
              <Row
                label={session.title ?? session.sessionDate}
                sub={`${session.sessionDate} · ${formatDuration(session.durationSeconds)}`}
                value={`${formatKm(session.distanceM)} · ${formatPace(paceSecondsPerKm(session.durationSeconds, session.distanceM), ' /km')}`}
                onPress={() => setOpenSession(session.id)}
                chevron={false}
              />
              {session.id === records.longestId || session.id === records.fastestId ? (
                <View style={styles.badges}>
                  {session.id === records.longestId ? <Badge label="Longest" /> : null}
                  {session.id === records.fastestId ? <Badge label="Fastest" /> : null}
                </View>
              ) : null}
            </View>
          ))
        )}
      </Card>

      {type.weeklyDistanceGoalM ? (
        <Text style={styles.goal}>
          Weekly goal: {formatKm(type.weeklyDistanceGoalM, 0)}
        </Text>
      ) : null}

      <Button label="Start a session" onPress={() => router.push('/today/record/new')} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  badges: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.sm,
  },
  chart: { paddingHorizontal: 10, paddingBottom: t.spacing.md },
  axisLabel: { color: t.colors.textFaint, fontSize: 12 },
  goal: { ...typography.caption, color: t.colors.textMuted, textAlign: 'center' },
}));
