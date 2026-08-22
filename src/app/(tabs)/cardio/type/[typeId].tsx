import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import {
  Button, Card, CardLabel, EmptyState, Row, Screen, ScreenHeader, Segmented,
} from '@/components';
import { useCardioSessions, useCardioType } from '@/features/cardio';
import { useWeekCardioKm } from '@/features/home';
import { formatDuration, formatKm, formatPace, paceSecondsPerKm } from '@/lib';
import { colors, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** `cardio-type-detail` — one activity's graph and its saved records. */
export default function CardioTypeScreen() {
  const router = useRouter();
  const { typeId } = useLocalSearchParams<{ typeId: string }>();
  const [view, setView] = useState<GraphView>('week');

  const type = useCardioType(typeId);
  const sessions = useCardioSessions(typeId);
  const weekCardioKm = useWeekCardioKm();

  const bars = weekCardioKm.map((km, index) => ({
    value: km,
    label: DAYS[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));
  const hasData = weekCardioKm.some((km) => km > 0);

  if (!type) {
    return (
      <Screen>
        <ScreenHeader back kicker="Cardio" title="Activity" />
        <Card><EmptyState title="Activity not found" /></Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader back kicker="Cardio" title={type.name} />

      <Card>
        <CardLabel action={<Segmented options={VIEWS} value={view} onChange={setView} />}>
          Distance
        </CardLabel>
        {hasData ? (
          <View style={styles.chart}>
            <BarChart
              data={bars}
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

      <Card>
        <CardLabel>Records</CardLabel>
        {sessions.length === 0 ? (
          <EmptyState
            title="No sessions yet"
            hint="Start one from the Today tab and it will appear here."
          />
        ) : (
          sessions.map((session) => (
            <Row
              key={session.id}
              label={session.title ?? session.sessionDate}
              sub={`${session.sessionDate} · ${formatDuration(session.durationSeconds)}`}
              value={`${formatKm(session.distanceM)} · ${formatPace(paceSecondsPerKm(session.durationSeconds, session.distanceM), ' /km')}`}
            />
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

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 10, paddingBottom: spacing.md },
  axisLabel: { color: colors.textFaint, fontSize: 10 },
  goal: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
});
