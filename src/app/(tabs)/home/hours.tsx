import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { Card, CardLabel, EmptyState, Row, Screen, ScreenHeader, Segmented } from '@/components';
import { useHourCategories } from '@/features/hours';
import { useWeekHours, useWeekLabel } from '@/features/home';
import { todayKey } from '@/lib';
import { colors, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** The chart library takes at most five series. */
const MAX_SERIES = 4;

/**
 * `stats-hours` — one line per category over the selected period.
 *
 * Only categories with `showOnGraph` are drawn. Archived categories keep their
 * history and still appear here — that is the whole reason archiving exists
 * instead of deletion.
 */
export default function HoursStatsScreen() {
  const router = useRouter();
  const [view, setView] = useState<GraphView>('week');
  const categories = useHourCategories();
  const weekHoursByCategory = useWeekHours();
  const weekLabel = useWeekLabel();

  const visible = categories
    .filter((category) => category.showOnGraph && weekHoursByCategory[category.id])
    .slice(0, MAX_SERIES);

  const series = visible.map((category) =>
    weekHoursByCategory[category.id].map((hours, index) => ({
      value: hours,
      label: DAYS[index],
    })),
  );

  /**
   * Goal lines.
   *
   * A daily target is a flat line across the period, so it is drawn as a series
   * of identical values rather than as a chart feature — gifted-charts has no
   * reference-line prop. Only the first category's goal is shown; four
   * overlapping dashed lines would be unreadable.
   */
  const goalCategory = visible.find((category) => category.targetHoursPerDay !== null);
  const goalLine = goalCategory
    ? DAYS.map(() => ({ value: goalCategory.targetHoursPerDay as number }))
    : undefined;

  return (
    <Screen>
      <ScreenHeader variant="page" kicker={weekLabel} title="Hours" />

      {/*
        The period switch sits in its own full-width row rather than
        crammed into the header. Three options across a 30px sliver was
        an unreliable tap target, and all three stats screens now put it
        in the same place.
      */}
      <Segmented options={VIEWS} value={view} onChange={setView} full />

      <Card>
        <CardLabel>Trend</CardLabel>
        {series.length === 0 ? (
          <EmptyState
            title="Nothing to chart yet"
            hint="Log a few days and your categories appear here."
          />
        ) : (
          <>
            <View style={styles.chart}>
              <LineChart
                data={series[0]}
                data2={series[1]}
                data3={series[2]}
                data4={series[3]}
                data5={goalLine}
                color1={visible[0]?.color}
                color2={visible[1]?.color}
                color3={visible[2]?.color}
                color4={visible[3]?.color}
                color5={colors.neutral700}
                strokeDashArray5={[4, 4]}
                isAnimated
                animationDuration={700}
                thickness={2}
                curved
                hideDataPoints
                hideRules
                hideYAxisText
                yAxisColor="transparent"
                xAxisColor={colors.divider}
                xAxisLabelTextStyle={styles.axisLabel}
                initialSpacing={14}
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
              {goalCategory ? (
                <View style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: colors.neutral700 }]} />
                  <Text style={styles.legendLabel}>{goalCategory.name} goal</Text>
                </View>
              ) : null}
            </View>
          </>
        )}
      </Card>

      <Card>
        <CardLabel>Totals this week</CardLabel>
        {visible.map((category) => {
          const total = weekHoursByCategory[category.id].reduce((sum, h) => sum + h, 0);
          return (
            <Row
              key={category.id}
              label={category.name}
              sub={
                category.targetHoursPerDay
                  ? `Goal ${(category.targetHoursPerDay * 7).toFixed(0)} h/week`
                  : 'No daily target'
              }
              value={`${total.toFixed(1)} h`}
              icon={<View style={[styles.dot, { backgroundColor: category.color }]} />}
            />
          );
        })}
      </Card>

      <Card>
        <CardLabel>Drill down</CardLabel>
        <Row label="Open a specific day" onPress={() => router.push(`/home/day/${todayKey()}`)} />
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
