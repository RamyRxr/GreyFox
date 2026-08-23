import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { BarbellIcon, ClockIcon, SneakerMoveIcon } from 'phosphor-react-native';

import {
  Card, CardLabel, DeltaChip, EmptyState, Row, Screen, ScreenHeader, SectionDivider,
  Segmented, StatRow, StatTile,
} from '@/components';
import { useHourCategories } from '@/features/hours';
import { useCardioSessions } from '@/features/cardio';
import {
  usePreviousWeek, useWeekCardioKm, useWeekGymVolume, useWeekHours, useWeekLabel,
} from '@/features/home';
import { useStreak } from '@/features/settings';
import { formatKg, formatPace, paceSecondsPerKm, todayKey } from '@/lib';
import { colors, spacing, typography } from '@/theme';
import type { GraphView } from '@/types';

const VIEWS = ['week', 'month', 'year'] as const;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
/** The chart library takes at most five series. */
const MAX_SERIES = 4;

/**
 * `home` — every domain's trends, on one page.
 *
 * This used to be three summary cards that each pushed to a separate stats
 * screen. That put three taps between opening the tab and seeing a chart, for
 * a tab whose entire job is showing charts. Everything is inline now, split by
 * labelled rules, with one period control at the top that governs all three
 * sections — a single question ("which week?") asked once rather than three
 * times.
 *
 * This tab never writes. Every figure on it is an aggregate computed on read
 * rather than a stored total.
 */
export default function HomeScreen() {
  const router = useRouter();
  const [view, setView] = useState<GraphView>('week');

  const streak = useStreak();
  const categories = useHourCategories();
  const weekHoursByCategory = useWeekHours();
  const weekGymVolume = useWeekGymVolume();
  const weekCardioKm = useWeekCardioKm();
  const weekLabel = useWeekLabel();
  const previous = usePreviousWeek();
  const sessions = useCardioSessions();

  /* ------------------------------------------------------------------ hours */
  const visible = categories
    .filter((category) => category.showOnGraph && weekHoursByCategory[category.id])
    .slice(0, MAX_SERIES);
  const series = visible.map((category) =>
    weekHoursByCategory[category.id].map((hours, index) => ({
      value: hours,
      label: DAYS[index],
    })),
  );
  const totalHours = Object.values(weekHoursByCategory)
    .flat()
    .reduce((sum, hours) => sum + hours, 0);

  // A daily target is a flat line across the period, drawn as a series of
  // identical values — gifted-charts has no reference-line prop. Only the first
  // goal is shown; four overlapping dashed lines would be unreadable.
  const goalCategory = visible.find((category) => category.targetHoursPerDay !== null);
  const goalLine = goalCategory
    ? DAYS.map(() => ({ value: goalCategory.targetHoursPerDay as number }))
    : undefined;

  /* -------------------------------------------------------------------- gym */
  const gymBars = weekGymVolume.map((day, index) => ({
    value: day.kg,
    label: DAYS[index],
    frontColor: day.kg === 0
      ? colors.inset
      : day.planned
        ? colors.accent
        : colors.neutral700,
  }));
  const totalKg = weekGymVolume.reduce((sum, day) => sum + day.kg, 0);
  const gymSessions = weekGymVolume.filter((day) => day.kg > 0).length;
  const bestDayKg = Math.max(...weekGymVolume.map((day) => day.kg));

  /* ----------------------------------------------------------------- cardio */
  const cardioBars = weekCardioKm.map((km, index) => ({
    value: km,
    label: DAYS[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));
  const totalKm = weekCardioKm.reduce((sum, km) => sum + km, 0);
  const activeDays = weekCardioKm.filter((km) => km > 0).length;

  // Average pace across the whole period, not the mean of each session's pace —
  // averaging ratios would weight a 2 km jog as heavily as a 20 km run.
  const totalSeconds = sessions.reduce((sum, s) => sum + s.durationSeconds, 0);
  const totalMeters = sessions.reduce((sum, s) => sum + s.distanceM, 0);
  const avgPace = paceSecondsPerKm(totalSeconds, totalMeters);

  return (
    <Screen>
      <ScreenHeader variant="root" title="Home" subtitle={weekLabel} streak={streak} />

      <Segmented options={VIEWS} value={view} onChange={setView} full />

      {/* ------------------------------------------------------------ hours */}
      <SectionDivider
        label="Hours"
        icon={<ClockIcon size={13} color={colors.textSecondary} />}
        value={`${totalHours.toFixed(1)} h`}
      />

      <Card>
        <CardLabel
          action={<DeltaChip current={totalHours} previous={previous.hours} unit="h" />}
        >
          Trend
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
                color1={visible[0]?.color}
                color2={visible[1]?.color}
                color3={visible[2]?.color}
                color4={visible[3]?.color}
                color5={colors.neutral700}
                strokeDashArray5={[4, 4]}
                thickness={2}
                curved
                isAnimated
                animationDuration={700}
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
        <CardLabel>Totals</CardLabel>
        {visible.map((category) => {
          const total = weekHoursByCategory[category.id].reduce((sum, h) => sum + h, 0);
          return (
            <Row
              key={category.id}
              label={category.name}
              sub={
                category.targetHoursPerDay
                  ? `Goal ${(category.targetHoursPerDay * 7).toFixed(0)} h`
                  : 'No daily target'
              }
              value={`${total.toFixed(1)} h`}
              icon={<View style={[styles.dot, { backgroundColor: category.color }]} />}
            />
          );
        })}
      </Card>

      {/* -------------------------------------------------------------- gym */}
      <SectionDivider
        label="Gym"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={formatKg(totalKg)}
      />

      <Card>
        <CardLabel action={<DeltaChip current={totalKg} previous={previous.gymKg} unit="kg" />}>
          Volume
        </CardLabel>
        {totalKg === 0 ? (
          <EmptyState title="No sessions this week" hint="Log a workout from the Today tab." />
        ) : (
          <>
            <View style={styles.chart}>
              <BarChart
                data={gymBars}
                barWidth={18}
                barBorderRadius={4}
                spacing={16}
                initialSpacing={10}
                height={130}
                isAnimated
                animationDuration={700}
                hideRules
                hideYAxisText
                yAxisColor="transparent"
                xAxisColor={colors.divider}
                xAxisLabelTextStyle={styles.axisLabel}
              />
            </View>
            <View style={styles.legend}>
              <LegendSwatch color={colors.accent} label="Planned session" />
              <LegendSwatch color={colors.neutral700} label="Extra" />
            </View>
          </>
        )}
      </Card>

      <StatRow>
        <StatTile value={formatKg(totalKg)} label="total volume" accent />
        <StatTile value={String(gymSessions)} label="sessions" />
        <StatTile value={formatKg(bestDayKg)} label="best day" />
      </StatRow>

      <Text style={styles.note}>
        Volume is reps × weight lifted, in kilograms. Bodyweight exercises count
        only the weight you added.
      </Text>

      {/* ----------------------------------------------------------- cardio */}
      <SectionDivider
        label="Cardio"
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={`${totalKm.toFixed(1)} km`}
      />

      <Card>
        <CardLabel
          action={<DeltaChip current={totalKm} previous={previous.cardioKm} unit="km" />}
        >
          Distance
        </CardLabel>
        {totalKm === 0 ? (
          <EmptyState title="Nothing this week" hint="Record a session from the Today tab." />
        ) : (
          <View style={styles.chart}>
            <BarChart
              data={cardioBars}
              barWidth={18}
              barBorderRadius={4}
              spacing={16}
              initialSpacing={10}
              height={130}
              isAnimated
              animationDuration={700}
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
        <StatTile value={String(activeDays)} label="active days" />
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
    </Screen>
  );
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
  swatch: { width: 8, height: 8, borderRadius: 2 },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
