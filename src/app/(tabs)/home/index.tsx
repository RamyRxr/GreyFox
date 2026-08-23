import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { BarbellIcon, ClockIcon, SneakerMoveIcon } from 'phosphor-react-native';

import {
  Card, CardLabel, CategoryBar, DeltaChip, EmptyState, PeriodNav, Row, Screen,
  ScreenHeader, SectionDivider, StatRow, StatTile,
} from '@/components';
import { useHourCategories } from '@/features/hours';
import { useCardioSessions } from '@/features/cardio';
import { usePeriodData } from '@/features/home';
import { useStreak } from '@/features/settings';
import { formatKg, formatPace, paceSecondsPerKm, todayKey } from '@/lib';
import { colors, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

/** The chart library takes at most five series; one is spent on the goal line. */
const MAX_SERIES = 4;

/**
 * `home` — every domain's trends, on one page.
 *
 * This used to be three summary cards that each pushed to a separate stats
 * screen: three taps between opening the tab and seeing a chart, on a tab
 * whose entire job is showing charts. Everything is inline now, split by
 * labelled rules, with one period control governing all three sections.
 *
 * The charts pass `disableScroll` deliberately. gifted-charts renders its own
 * horizontal ScrollView by default, and three of those inside the page's
 * vertical one swallowed the scroll gesture entirely — the tab would not move
 * past the first chart.
 *
 * This tab never writes. Every figure is an aggregate computed on read.
 */
export default function HomeScreen() {
  const router = useRouter();
  const [period, setPeriod] = useState<GraphView>('week');
  /** 0 is the current period; -1 the one before it. */
  const [offset, setOffset] = useState(0);

  const streak = useStreak();
  const categories = useHourCategories();
  const data = usePeriodData(period, offset);
  const sessions = useCardioSessions();

  /**
   * Which date a bar stands for.
   *
   * Only the week and month views have one day per bar; a year bar is a month
   * and a day-view bar is a category, so neither has a single day to open.
   */
  const openDay = (index: number) => {
    if (period !== 'week' && period !== 'month') return;
    const [year, month, day] = todayKey().split('-').map(Number);
    const start = period === 'week'
      ? new Date(Date.UTC(year, month - 1, day + offset * 7 - ((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7)))
      : new Date(Date.UTC(year, month - 1 + offset, 1));
    start.setUTCDate(start.getUTCDate() + index);
    router.push(`/home/day/${start.toISOString().slice(0, 10)}`);
  };

  const axisLabels = data.buckets.map((bucket) =>
    bucket.showLabel ? bucket.label : '',
  );
  // A month is 31 bars wide; they have to be thin enough to fit.
  const barWidth = data.buckets.length > 14 ? 6 : 18;
  const barSpacing = data.buckets.length > 14 ? 3 : 16;

  /* ------------------------------------------------------------------ hours */
  const visible = categories
    .filter((category) => category.showOnGraph && data.hoursByCategory[category.id])
    .slice(0, MAX_SERIES);
  const series = visible.map((category) =>
    data.hoursByCategory[category.id].map((hours, index) => ({
      value: hours,
      label: axisLabels[index],
    })),
  );
  const totalHours = Object.values(data.hoursByCategory)
    .flat()
    .reduce((sum, hours) => sum + hours, 0);

  // A daily target is a flat line across the period, drawn as a series of
  // identical values — gifted-charts has no reference-line prop. Only the
  // first goal is shown; four overlapping dashed lines would be unreadable.
  const goalCategory = visible.find((category) => category.targetHoursPerDay !== null);
  const goalLine = goalCategory
    ? data.buckets.map(() => ({ value: goalCategory.targetHoursPerDay as number }))
    : undefined;

  const categoryTotals = visible.map((category) => ({
    category,
    total: data.hoursByCategory[category.id].reduce((sum, h) => sum + h, 0),
  }));
  const peakCategory = Math.max(...categoryTotals.map((item) => item.total), 1);

  /* -------------------------------------------------------------------- gym */
  // Time is the chart, not volume: "how long was I in the gym" is the question
  // a training log is actually being asked, and kilograms answer a different
  // one. Volume moves to a stat tile.
  const timeBars = data.gym.map((day, index) => ({
    value: day.minutes,
    label: axisLabels[index],
    frontColor: day.minutes === 0
      ? colors.inset
      : day.planned ? colors.accent : colors.neutral700,
  }));
  const exerciseBars = data.gym.map((day, index) => ({
    value: day.exercises,
    label: axisLabels[index],
    frontColor: day.exercises === 0 ? colors.inset : colors.today,
  }));

  const totalKg = data.gym.reduce((sum, day) => sum + day.kg, 0);
  const totalMinutes = data.gym.reduce((sum, day) => sum + day.minutes, 0);
  const totalExercises = data.gym.reduce((sum, day) => sum + day.exercises, 0);
  const gymSessions = data.gym.filter((day) => day.minutes > 0).length;

  /* ----------------------------------------------------------------- cardio */
  const cardioBars = data.cardioKm.map((km, index) => ({
    value: km,
    label: axisLabels[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));
  const totalKm = data.cardioKm.reduce((sum, km) => sum + km, 0);
  const activeDays = data.cardioKm.filter((km) => km > 0).length;

  // Average pace across the whole period, not the mean of each session's pace —
  // averaging ratios would weight a 2 km jog as heavily as a 20 km run.
  const totalSeconds = sessions.reduce((sum, s) => sum + s.durationSeconds, 0);
  const totalMeters = sessions.reduce((sum, s) => sum + s.distanceM, 0);
  const avgPace = paceSecondsPerKm(totalSeconds, totalMeters);

  const unit = period === 'year' ? 'month' : period === 'day' ? 'category' : 'day';

  /**
   * Charts had labelled x axes and a bare y, so a bar's height meant nothing
   * without tapping it. Each chart now names its own scale, rounded up to a
   * clean step so the gridline labels are readable numbers rather than
   * whatever the maximum happened to be.
   */
  const axisSteps = (peak: number, step: number) => {
    const top = Math.max(step, Math.ceil(peak / step) * step);
    return { maxValue: top, noOfSections: Math.min(5, Math.max(2, top / step)) };
  };

  const hoursPeak = Math.max(
    ...Object.values(data.hoursByCategory).flat(),
    1,
  );
  const hoursAxis = axisSteps(hoursPeak, 2);
  const timeAxis = axisSteps(Math.max(...data.gym.map((day) => day.minutes), 1), 30);
  const cardioAxis = axisSteps(Math.max(...data.cardioKm, 1), 2);

  return (
    <Screen>
      <ScreenHeader variant="root" title="Home" subtitle={data.label} streak={streak} />

      <PeriodNav
        period={period}
        onPeriodChange={(next) => { setPeriod(next); setOffset(0); }}
        label={data.label}
        onStep={(direction) => setOffset((current) => current + direction)}
        canGoForward={data.canGoForward}
        onNow={() => setOffset(0)}
        atNow={offset === 0}
      />

      {/* ------------------------------------------------------------ hours */}
      <SectionDivider
        label="Hours"
        icon={<ClockIcon size={13} color={colors.textSecondary} />}
        value={`${totalHours.toFixed(0)} h`}
      />

      <Card>
        <CardLabel
          action={<DeltaChip current={totalHours} previous={data.previous.hours} unit="h" />}
        >
          By {unit}
        </CardLabel>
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
                disableScroll
                color1={visible[0]?.color}
                color2={visible[1]?.color}
                color3={visible[2]?.color}
                color4={visible[3]?.color}
                color5={colors.neutral700}
                strokeDashArray5={[4, 4]}
                thickness={2}
                curved
                hideDataPoints
                hideRules
                xAxisColor={colors.divider}
                xAxisLabelTextStyle={styles.axisLabel}
                initialSpacing={10}
                height={140}
                adjustToWidth
                yAxisTextStyle={styles.axisLabel}
                yAxisColor="transparent"
                yAxisLabelSuffix=" h"
                maxValue={hoursAxis.maxValue}
                noOfSections={hoursAxis.noOfSections}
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
        <CardLabel>Totals</CardLabel>
        {categoryTotals.map(({ category, total }) => (
          <CategoryBar
            key={category.id}
            name={category.name}
            color={category.color}
            total={total}
            goal={
              category.targetHoursPerDay === null
                ? null
                : category.targetHoursPerDay * data.buckets.length
            }
            peak={peakCategory}
          />
        ))}
      </Card>

      {/* -------------------------------------------------------------- gym */}
      <SectionDivider
        label="Gym"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={formatMinutes(totalMinutes)}
      />

      <Card>
        <CardLabel>Time at the gym</CardLabel>
        {period === 'day' || totalMinutes === 0 ? (
          <EmptyState
            title={period === "day" ? `${formatMinutes(totalMinutes)} trained` : "No sessions here"}
            hint={period === "day" ? "Switch to Week to see it charted." : "Log a workout from the Today tab."}
          />
        ) : (
          <>
            <View style={styles.chart}>
              <BarChart
                data={timeBars}
                disableScroll
                barWidth={barWidth}
                barBorderRadius={3}
                spacing={barSpacing}
                initialSpacing={8}
                height={130}
                hideRules
                yAxisColor="transparent"
                xAxisColor={colors.divider}
                xAxisLabelTextStyle={styles.axisLabel}
              />
            </View>
            <View style={styles.legend}>
              <LegendSwatch color={colors.accent} label="Planned session" />
              <LegendSwatch color={colors.neutral700} label="Extra" />
              <Text style={styles.legendLabel}>minutes per {unit}</Text>
            </View>
          </>
        )}
      </Card>

      <Card>
        <CardLabel>Exercises done</CardLabel>
        {period === 'day' || totalExercises === 0 ? (
          <EmptyState
            title={period === "day" ? `${totalExercises} exercises` : "Nothing logged here"}
            hint={period === "day" ? "Switch to Week to see it charted." : "Log a workout from the Today tab."}
          />
        ) : (
          <>
            <View style={styles.chart}>
              <BarChart
                data={exerciseBars}
                disableScroll
                barWidth={barWidth}
                barBorderRadius={3}
                spacing={barSpacing}
                initialSpacing={8}
                height={110}
                hideRules
                yAxisColor="transparent"
                xAxisColor={colors.divider}
                xAxisLabelTextStyle={styles.axisLabel}
              />
            </View>
            <View style={styles.legend}>
              <Text style={styles.legendLabel}>exercises per {unit}</Text>
            </View>
          </>
        )}
      </Card>

      <StatRow>
        <StatTile value={formatMinutes(totalMinutes)} label="time trained" accent />
        <StatTile value={String(gymSessions)} label="sessions" />
        <StatTile value={formatKg(totalKg)} label="volume" />
      </StatRow>

      {/* ----------------------------------------------------------- cardio */}
      <SectionDivider
        label="Cardio"
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={`${totalKm.toFixed(1)} km`}
      />

      <Card>
        <CardLabel
          action={<DeltaChip current={totalKm} previous={data.previous.cardioKm} unit="km" />}
        >
          Distance
        </CardLabel>
        {totalKm === 0 ? (
          <EmptyState title="Nothing here" hint="Record a session from the Today tab." />
        ) : (
          <View style={styles.chart}>
            <BarChart
              data={cardioBars}
              disableScroll
              barWidth={barWidth}
              barBorderRadius={3}
              spacing={barSpacing}
              initialSpacing={8}
              height={130}
              hideRules
              yAxisColor="transparent"
              yAxisTextStyle={styles.axisLabel}
              yAxisLabelSuffix=" km"
              maxValue={cardioAxis.maxValue}
              noOfSections={cardioAxis.noOfSections}
              xAxisColor={colors.divider}
              xAxisLabelTextStyle={styles.axisLabel}
              onPress={(_item: unknown, index: number) => openDay(index)}
            />
          </View>
        )}
      </Card>

      <StatRow>
        <StatTile value={totalKm.toFixed(1)} label="km total" accent />
        <StatTile value={String(activeDays)} label={`active ${unit}s`} />
        <StatTile value={formatPace(avgPace)} label="avg min/km" />
      </StatRow>

      <SectionDivider label="Browse" />

      <Card>
        <Row
          label="Day details"
          sub="Everything logged on a single day"
          onPress={() => router.push(`/home/day/${todayKey()}`)}
        />
      </Card>

      <Text style={styles.note}>
        Past periods are generated until history is stored — the shapes are
        stable, the numbers are not yours yet.
      </Text>
    </Screen>
  );
}

/** 145 becomes "2h 25m" — nobody reads a training week in minutes. */
function formatMinutes(total: number): string {
  if (total < 60) return `${total}m`;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { paddingHorizontal: 8, paddingBottom: spacing.sm },
  axisLabel: { color: colors.textFaint, fontSize: 9 },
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
  swatch: { width: 8, height: 8, borderRadius: 2 },
  note: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 14,
  },
});
