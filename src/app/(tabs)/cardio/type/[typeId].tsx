import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import {
  Button, Card, CardLabel, EmptyState, Row, Screen, ScreenHeader, Segmented,
} from '@/components';
import { cardioSessions, cardioTypes, weekCardioKm } from '@/mocks';
import { colors, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;

/** `cardio-type-detail` — one activity's graph and its saved records. */
export default function CardioTypeScreen() {
  const router = useRouter();
  const { typeId } = useLocalSearchParams<{ typeId: string }>();
  const [view, setView] = useState<GraphView>('week');

  const type = cardioTypes.find((item) => item.id === typeId) ?? cardioTypes[0];
  const sessions = cardioSessions.filter((session) => session.cardioTypeId === type.id);

  const bars = weekCardioKm.map((km, index) => ({
    value: km,
    label: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));

  return (
    <Screen>
      <ScreenHeader back kicker="Cardio" title={type.name} />

      <Card>
        <CardLabel action={<Segmented options={VIEWS} value={view} onChange={setView} />}>
          Distance
        </CardLabel>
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
      </Card>

      <Card>
        <CardLabel>Records</CardLabel>
        {sessions.length === 0 ? (
          <EmptyState
            title="No sessions yet"
            hint="Start one from the Today tab and it will appear here."
          />
        ) : (
          sessions.map((session) => {
            const km = session.distanceM / 1000;
            const paceSPerKm = session.distanceM > 0
              ? (session.durationSeconds / session.distanceM) * 1000
              : 0;
            return (
              <Row
                key={session.id}
                label={session.title ?? session.sessionDate}
                sub={`${session.sessionDate} · ${formatDuration(session.durationSeconds)}`}
                value={`${km.toFixed(2)} km · ${formatPace(paceSPerKm)}`}
              />
            );
          })
        )}
      </Card>

      {type.weeklyDistanceGoalM ? (
        <Text style={styles.goal}>
          Weekly goal: {(type.weeklyDistanceGoalM / 1000).toFixed(0)} km
        </Text>
      ) : null}

      <Button label="Start a session" onPress={() => router.push('/today/record/new')} />
    </Screen>
  );
}

function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return `${minutes} min`;
}

/** Pace is always computed, never stored — it goes stale the moment distance changes. */
function formatPace(secondsPerKm: number): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return '—';
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = Math.round(secondsPerKm % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')} /km`;
}

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 10, paddingBottom: spacing.md },
  axisLabel: { color: colors.textFaint, fontSize: 10 },
  goal: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
});
