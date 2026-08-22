import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import {
  Card, CardLabel, EmptyState, Screen, ScreenHeader, Segmented, StatRow, StatTile,
} from '@/components';
import { useCardioSessions } from '@/features/cardio';
import { useWeekCardioKm, useWeekLabel } from '@/features/home';
import { formatPace, paceSecondsPerKm } from '@/lib';
import { colors, spacing } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** `stats-cardio` — distance per day, with distance, sessions and average pace. */
export default function CardioStatsScreen() {
  const [view, setView] = useState<GraphView>('week');
  const sessions = useCardioSessions();
  const weekCardioKm = useWeekCardioKm();
  const weekLabel = useWeekLabel();

  const bars = weekCardioKm.map((km, index) => ({
    value: km,
    label: DAYS[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));

  const totalKm = weekCardioKm.reduce((sum, km) => sum + km, 0);
  const days = weekCardioKm.filter((km) => km > 0).length;

  // Average pace is computed across the whole period rather than by averaging
  // each session's pace — averaging ratios would weight a 2 km jog as heavily
  // as a 20 km run.
  const totalSeconds = sessions.reduce((sum, s) => sum + s.durationSeconds, 0);
  const totalMeters = sessions.reduce((sum, s) => sum + s.distanceM, 0);
  const avgPace = paceSecondsPerKm(totalSeconds, totalMeters);

  return (
    <Screen>
      <ScreenHeader variant="page" kicker={weekLabel} title="Cardio" />

      {/*
        The period switch sits in its own full-width row rather than
        crammed into the header. Three options across a 30px sliver was
        an unreliable tap target, and all three stats screens now put it
        in the same place.
      */}
      <Segmented options={VIEWS} value={view} onChange={setView} full />

      <Card>
        <CardLabel>Distance</CardLabel>
        {totalKm === 0 ? (
          <EmptyState title="Nothing this week" hint="Record a session from the Today tab." />
        ) : (
          <View style={styles.chart}>
            <BarChart
              data={bars}
              isAnimated
              animationDuration={700}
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
        )}
      </Card>

      <StatRow>
        <StatTile value={totalKm.toFixed(1)} label="km total" accent />
        <StatTile value={String(days)} label="active days" />
        <StatTile value={formatPace(avgPace)} label="avg min/km" />
      </StatRow>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 10, paddingBottom: spacing.md },
  axisLabel: { color: colors.textFaint, fontSize: 10 },
});
