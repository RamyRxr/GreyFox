import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { ChartLineUpIcon, ClockCounterClockwiseIcon } from 'phosphor-react-native';

import {
  Badge, Button, Card, CardLabel, DetailHero, EmptyState, Row, Screen, ScreenHeader,
  SectionDivider, Segmented,
} from '@/components';
import { useCardioSessions, useCardioType } from '@/features/cardio';
import { useWeekCardioKm } from '@/features/home';
import {
  findCardioRecords, formatDuration, formatKm, formatPace, paceSecondsPerKm,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** `cardio-type-detail` — one activity's graph and its saved records. */
export default function CardioTypeScreen() {
  const styles = useStyles();

  const router = useRouter();
  const { typeId } = useLocalSearchParams<{ typeId: string }>();
  const [view, setView] = useState<GraphView>('week');

  const type = useCardioType(typeId);
  const sessions = useCardioSessions(typeId);
  const weekCardioKm = useWeekCardioKm();

  // Records are derived by comparing sessions against each other, never
  // stored — the same reasoning as gym PRs. Gold marks achievement here
  // too, so the two tabs share one reward language.
  const records = findCardioRecords(sessions);

  const bars = weekCardioKm.map((km, index) => ({
    value: km,
    label: DAYS[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));
  const hasData = weekCardioKm.some((km) => km > 0);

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
              <Row
                label={session.title ?? session.sessionDate}
                sub={`${session.sessionDate} · ${formatDuration(session.durationSeconds)}`}
                value={`${formatKm(session.distanceM)} · ${formatPace(paceSecondsPerKm(session.durationSeconds, session.distanceM), ' /km')}`}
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
