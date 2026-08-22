import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import {
  Card, CardLabel, Screen, ScreenHeader, Segmented, StatRow, StatTile,
} from '@/components';
import { weekGymVolume, weekLabel } from '@/mocks';
import { colors, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * `stats-gym` — volume per day, with planned sessions distinguished from extras.
 *
 * "Planned" means the workout came from a saved template. There is no weekday
 * schedule in the data model, so this is the only definition available — and
 * it is the useful one anyway.
 *
 * Volume counts external load only: bodyweight work contributes the plates on
 * the belt and nothing else. That undercounts, but it is at least consistent,
 * which a half-applied bodyweight figure would not be.
 */
export default function GymStatsScreen() {
  const [view, setView] = useState<GraphView>('week');

  const bars = weekGymVolume.map((day, index) => ({
    value: day.tonnes,
    label: DAYS[index],
    frontColor: day.tonnes === 0
      ? colors.inset
      : day.planned
        ? colors.accent
        : colors.neutral700,
  }));

  const total = weekGymVolume.reduce((sum, day) => sum + day.tonnes, 0);
  const sessions = weekGymVolume.filter((day) => day.tonnes > 0).length;
  const best = Math.max(...weekGymVolume.map((day) => day.tonnes));

  return (
    <Screen>
      <ScreenHeader back kicker={weekLabel} title="Gym" />

      <Card>
        <CardLabel action={<Segmented options={VIEWS} value={view} onChange={setView} />}>
          Volume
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
        <View style={styles.legend}>
          <LegendItem color={colors.accent} label="Planned session" />
          <LegendItem color={colors.neutral700} label="Extra" />
        </View>
      </Card>

      <StatRow>
        <StatTile value={`${total.toFixed(1)} t`} label="total volume" accent />
        <StatTile value={String(sessions)} label="sessions" />
        <StatTile value={`${best.toFixed(1)} t`} label="best day" />
      </StatRow>

      <Text style={styles.note}>
        Volume is reps × weight lifted. Bodyweight exercises count only the
        weight you added.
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
