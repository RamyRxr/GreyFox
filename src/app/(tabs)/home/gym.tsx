import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import {
  Card, CardLabel, EmptyState, Screen, ScreenHeader, Segmented, StatRow, StatTile,
} from '@/components';
import { useWeekGymVolume, useWeekLabel } from '@/features/home';
import { formatKg } from '@/lib';
import { colors, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * `stats-gym` — volume per day, with planned sessions distinguished from extras.
 *
 * "Planned" means the workout came from a saved template. There is no weekday
 * schedule in the data model, so that is the only definition available — and
 * the useful one anyway.
 *
 * Volume is kilograms, not tonnes. Sets are logged in kg, and reporting the
 * total in a different unit forces the reader to do arithmetic to relate it
 * back to what they actually lifted.
 */
export default function GymStatsScreen() {
  const [view, setView] = useState<GraphView>('week');
  const weekGymVolume = useWeekGymVolume();
  const weekLabel = useWeekLabel();

  const bars = weekGymVolume.map((day, index) => ({
    value: day.kg,
    label: DAYS[index],
    frontColor: day.kg === 0
      ? colors.inset
      : day.planned
        ? colors.accent
        : colors.neutral700,
  }));

  const total = weekGymVolume.reduce((sum, day) => sum + day.kg, 0);
  const sessions = weekGymVolume.filter((day) => day.kg > 0).length;
  const best = Math.max(...weekGymVolume.map((day) => day.kg));

  return (
    <Screen>
      <ScreenHeader variant="page" kicker={weekLabel} title="Gym" />

      {/*
        The period switch sits in its own full-width row rather than
        crammed into the header. Three options across a 30px sliver was
        an unreliable tap target, and all three stats screens now put it
        in the same place.
      */}
      <Segmented options={VIEWS} value={view} onChange={setView} full />

      <Card>
        <CardLabel>Volume</CardLabel>
        {total === 0 ? (
          <EmptyState title="No sessions this week" hint="Log a workout from the Today tab." />
        ) : (
          <>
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
            <View style={styles.legend}>
              <LegendItem color={colors.accent} label="Planned session" />
              <LegendItem color={colors.neutral700} label="Extra" />
            </View>
          </>
        )}
      </Card>

      <StatRow>
        <StatTile value={formatKg(total)} label="total volume" accent />
        <StatTile value={String(sessions)} label="sessions" />
        <StatTile value={formatKg(best)} label="best day" />
      </StatRow>

      <Text style={styles.note}>
        Volume is reps × weight lifted, in kilograms. Bodyweight exercises count
        only the weight you added.
      </Text>
    </Screen>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 10, paddingBottom: spacing.sm },
  axisLabel: { color: colors.textFaint, fontSize: 10 },
  legend: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  legendLabel: { ...typography.caption, color: colors.textMuted },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
