import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import {
  Card, CardLabel, Screen, ScreenHeader, Segmented, StatRow, StatTile,
} from '@/components';
import { cardioSessions, weekCardioKm, weekLabel } from '@/mocks';
import { colors, spacing } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** `stats-cardio` — distance per day, with distance, sessions and average pace. */
export default function CardioStatsScreen() {
  const [view, setView] = useState<GraphView>('week');

  const bars = weekCardioKm.map((km, index) => ({
    value: km,
    label: DAYS[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));

  const totalKm = weekCardioKm.reduce((sum, km) => sum + km, 0);
  const sessions = weekCardioKm.filter((km) => km > 0).length;

  // Average pace is computed across the period, not averaged from per-session
  // paces — averaging ratios would weight a short session as heavily as a long one.
  const totalSeconds = cardioSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
  const totalMeters = cardioSessions.reduce((sum, s) => sum + s.distanceM, 0);
  const avgPace = totalMeters > 0 ? (totalSeconds / totalMeters) * 1000 : 0;

  return (
    <Screen>
      <ScreenHeader back kicker={weekLabel} title="Cardio" />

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
            height={130}
            hideRules
            hideYAxisText
            yAxisColor="transparent"
            xAxisColor={colors.divider}
            xAxisLabelTextStyle={styles.axisLabel}
          />
        </View>
      </Card>

      <StatRow>
        <StatTile value={`${totalKm.toFixed(1)}`} label="km total" accent />
        <StatTile value={String(sessions)} label="sessions" />
        <StatTile value={formatPace(avgPace)} label="avg min/km" />
      </StatRow>
    </Screen>
  );
}

function formatPace(secondsPerKm: number): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return '—';
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = Math.round(secondsPerKm % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 10, paddingBottom: spacing.md },
  axisLabel: { color: colors.textFaint, fontSize: 10 },
});
