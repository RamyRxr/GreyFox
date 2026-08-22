import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { Card, CardLabel, Row, Screen, ScreenHeader, Segmented } from '@/components';
import { hourCategories, weekHoursByCategory, weekLabel } from '@/mocks';
import { colors, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * `stats-hours` — one line per category over the selected period.
 *
 * Only categories with `showOnGraph` are drawn. Archived categories keep
 * their history and would still appear here; that is the whole reason
 * archiving exists instead of deletion.
 */
export default function HoursStatsScreen() {
  const router = useRouter();
  const [view, setView] = useState<GraphView>('week');

  const visible = hourCategories
    .filter((category) => category.showOnGraph && weekHoursByCategory[category.id])
    .slice(0, 4);

  const series = visible.map((category) =>
    weekHoursByCategory[category.id].map((hours, index) => ({
      value: hours,
      label: DAYS[index],
    })),
  );

  return (
    <Screen>
      <ScreenHeader back kicker={weekLabel} title="Hours" />

      <Card>
        <CardLabel action={<Segmented options={VIEWS} value={view} onChange={setView} />}>
          Trend
        </CardLabel>
        <View style={styles.chart}>
          <LineChart
            data={series[0] ?? []}
            data2={series[1]}
            data3={series[2]}
            data4={series[3]}
            color1={visible[0]?.color}
            color2={visible[1]?.color}
            color3={visible[2]?.color}
            color4={visible[3]?.color}
            thickness={2}
            curved
            hideDataPoints
            hideRules
            hideYAxisText
            yAxisColor="transparent"
            xAxisColor={colors.divider}
            xAxisLabelTextStyle={styles.axisLabel}
            initialSpacing={14}
            spacing={44}
            height={140}
            adjustToWidth
          />
        </View>

        <View style={styles.legend}>
          {visible.map((category) => (
            <View key={category.id} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: category.color }]} />
              <Text style={styles.legendLabel}>{category.name}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <CardLabel>Totals this week</CardLabel>
        {visible.map((category) => {
          const total = weekHoursByCategory[category.id].reduce((sum, h) => sum + h, 0);
          const target = category.targetHoursPerDay
            ? `goal ${(category.targetHoursPerDay * 7).toFixed(0)} h`
            : undefined;
          return (
            <Row
              key={category.id}
              label={category.name}
              sub={target}
              value={`${total.toFixed(1)} h`}
              icon={<View style={[styles.dot, { backgroundColor: category.color }]} />}
            />
          );
        })}
      </Card>

      <Card>
        <CardLabel>Drill down</CardLabel>
        <Row
          label="Open a specific day"
          onPress={() => router.push('/home/day/2026-08-19')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 6, paddingBottom: spacing.sm },
  axisLabel: { color: colors.textFaint, fontSize: 10 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendLabel: { ...typography.caption, color: colors.textMuted },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
