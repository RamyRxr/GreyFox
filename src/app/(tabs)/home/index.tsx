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
import { usePeriodData, type PeriodData } from '@/features/home';
import { useSettings, useStreak } from '@/features/settings';
import { formatKg, formatPace, paceSecondsPerKm, todayKey } from '@/lib';
import { colors, spacing, typography } from '@/theme';
import type { GraphView, HourCategory } from '@/types';

/** The chart library takes at most five series; one is spent on the goal line. */
const MAX_SERIES = 4;

/**
 * `home` — every domain's trends, on one page.
 *
 * **Each section keeps its own period.** Hours, Gym and Cardio each carry their
 * own week/month/year switch and their own position in history, because they
 * are separate questions: looking at March's training says nothing about
 * wanting to see March's sleep. A single shared control forced all three to
 * move together and reset each other, which made scrolling between them lose
 * your place.
 *
 * The charts pass `disableScroll` deliberately. gifted-charts renders its own
 * horizontal ScrollView by default, and several of those inside the page's
 * vertical one swallow the scroll gesture entirely.
 *
 * This tab never writes. Every figure is an aggregate computed on read.
 */
export default function HomeScreen() {
  const router = useRouter();
  const streak = useStreak();
  const categories = useHourCategories();
  const sessions = useCardioSessions();

  // Three independent cursors, one per section.
  const [hoursView, setHoursView] = useState<GraphView>('week');
  const [hoursOffset, setHoursOffset] = useState(0);
  const [gymView, setGymView] = useState<GraphView>('week');
  const [gymOffset, setGymOffset] = useState(0);
  const [cardioView, setCardioView] = useState<GraphView>('week');
  const [cardioOffset, setCardioOffset] = useState(0);

  const hoursData = usePeriodData(hoursView, hoursOffset);
  const gymData = usePeriodData(gymView, gymOffset);
  const cardioData = usePeriodData(cardioView, cardioOffset);

  /**
   * Which date a bar stands for.
   *
   * Only the week and month views have one day per bar; a year bar is a month
   * and a day-view bar is a category, so neither has a single day to open.
   */
  const openDay = (view: GraphView, offset: number, index: number) => {
    if (view !== 'week' && view !== 'month') return;
    const [year, month, day] = todayKey().split('-').map(Number);
    const start = view === 'week'
      ? new Date(Date.UTC(
          year, month - 1,
          day + offset * 7 - ((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7),
        ))
      : new Date(Date.UTC(year, month - 1 + offset, 1));
    start.setUTCDate(start.getUTCDate() + index);
    router.push(`/home/day/${start.toISOString().slice(0, 10)}`);
  };

  return (
    <Screen>
      <ScreenHeader variant="root" title="Home" subtitle="Your trends" streak={streak} />

      <HoursSection
        data={hoursData}
        view={hoursView}
        offset={hoursOffset}
        categories={categories}
        onView={(next) => { setHoursView(next); setHoursOffset(0); }}
        onStep={(direction) => setHoursOffset((current) => current + direction)}
        onNow={() => setHoursOffset(0)}
      />

      <GymSection
        data={gymData}
        view={gymView}
        offset={gymOffset}
        onView={(next) => { setGymView(next); setGymOffset(0); }}
        onStep={(direction) => setGymOffset((current) => current + direction)}
        onNow={() => setGymOffset(0)}
        onOpenDay={(index) => openDay(gymView, gymOffset, index)}
      />

      <CardioSection
        data={cardioData}
        view={cardioView}
        offset={cardioOffset}
        sessions={sessions}
        onView={(next) => { setCardioView(next); setCardioOffset(0); }}
        onStep={(direction) => setCardioOffset((current) => current + direction)}
        onNow={() => setCardioOffset(0)}
        onOpenDay={(index) => openDay(cardioView, cardioOffset, index)}
      />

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

/* ------------------------------------------------------------------ shared */

interface SectionProps {
  data: PeriodData;
  view: GraphView;
  offset: number;
  onView: (view: GraphView) => void;
  onStep: (direction: -1 | 1) => void;
  onNow: () => void;
}

/** Axis labels only where they fit — a month is 31 bars wide. */
function axisFor(data: PeriodData) {
  const labels = data.buckets.map((bucket) => (bucket.showLabel ? bucket.label : ''));
  const dense = data.buckets.length > 14;
  return { labels, barWidth: dense ? 6 : 18, barSpacing: dense ? 3 : 16 };
}

function unitFor(view: GraphView): string {
  return view === 'year' ? 'month' : view === 'day' ? 'category' : 'day';
}

/* ------------------------------------------------------------------- hours */

function HoursSection({
  data, view, offset, categories, onView, onStep, onNow,
}: SectionProps & { categories: HourCategory[] }) {
  const { labels, barWidth } = axisFor(data);

  const visible = categories
    .filter((category) => category.showOnGraph && data.hoursByCategory[category.id])
    .slice(0, MAX_SERIES);
  const series = visible.map((category) =>
    data.hoursByCategory[category.id].map((hours, index) => ({
      value: hours,
      label: labels[index],
    })),
  );
  const total = Object.values(data.hoursByCategory).flat().reduce((sum, h) => sum + h, 0);

  const { showHourTargets } = useSettings();
  // Collect goal lines for all visible categories with targets when showHourTargets is on
  const goalCategories = showHourTargets
    ? visible.filter((category) => category.targetHoursPerDay && category.targetHoursPerDay > 0)
    : [];
  const goalLine = goalCategories.length > 0
    ? data.buckets.map(() => ({ value: goalCategories[0].targetHoursPerDay as number }))
    : undefined;
  const goalLine2 = goalCategories.length > 1
    ? data.buckets.map(() => ({ value: goalCategories[1].targetHoursPerDay as number }))
    : undefined;

  const peak = Math.max(...Object.values(data.hoursByCategory).flat(), 1);
  const maxValue = Math.max(2, Math.ceil(peak / 2) * 2);

  const totals = visible.map((category) => ({
    category,
    total: data.hoursByCategory[category.id].reduce((sum, h) => sum + h, 0),
  }));
  const peakCategory = Math.max(...totals.map((item) => item.total), 1);

  return (
    <>
      <SectionDivider
        label="Hours"
        icon={<ClockIcon size={13} color={colors.textSecondary} />}
        value={`${total.toFixed(0)} h`}
      />

      <PeriodNav
        period={view}
        onPeriodChange={onView}
        label={data.label}
        onStep={onStep}
        canGoForward={data.canGoForward}
        onNow={onNow}
        atNow={offset === 0}
      />

      <Card>
        <CardLabel
          action={<DeltaChip current={total} previous={data.previous.hours} unit="h" />}
        >
          By {unitFor(view)}
        </CardLabel>
        {series.length === 0 ? (
          <EmptyState title="Nothing to chart yet" hint="Log a few days first." />
        ) : (
          <>
            <View style={styles.chart}>
              <LineChart
                data={series[0]}
                data2={series[1]}
                data3={series[2]}
                data4={goalLine}
                data5={goalLine2}
                disableScroll
                color1={visible[0]?.color}
                color2={visible[1]?.color}
                color3={visible[2]?.color}
                color4={goalLine ? goalCategories[0]?.color : colors.neutral700}
                color5={goalLine2 ? goalCategories[1]?.color : colors.neutral700}
                strokeDashArray4={goalLine ? [4, 4] : undefined}
                strokeDashArray5={goalLine2 ? [4, 4] : undefined}
                thickness={2}
                curved
                hideDataPoints
                hideRules
                xAxisColor={colors.divider}
                xAxisLabelTextStyle={styles.axisLabel}
                yAxisColor="transparent"
                yAxisTextStyle={styles.axisLabel}
                yAxisLabelSuffix=" h"
                maxValue={maxValue}
                noOfSections={Math.min(5, maxValue / 2)}
                initialSpacing={10}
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
              {goalCategories.map((category) => (
                <View key={`${category.id}-goal`} style={styles.legendItem}>
                  <View style={[styles.dot, styles.dotDashed, { backgroundColor: category.color }]} />
                  <Text style={styles.legendLabel}>{category.name} goal</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </Card>

      <Card>
        <CardLabel>Totals</CardLabel>
        {totals.map(({ category, total: categoryTotal }) => (
          <CategoryBar
            key={category.id}
            name={category.name}
            color={category.color}
            total={categoryTotal}
            goal={
              category.targetHoursPerDay === null
                ? null
                : category.targetHoursPerDay * data.buckets.length
            }
            peak={peakCategory}
          />
        ))}
      </Card>
    </>
  );
}

/* --------------------------------------------------------------------- gym */

function GymSection({
  data, view, offset, onView, onStep, onNow, onOpenDay,
}: SectionProps & { onOpenDay: (index: number) => void }) {
  const { labels, barWidth, barSpacing } = axisFor(data);

  // Minutes, in tens. A session is remembered as "about forty minutes", not as
  // 0.7 of an hour, so the axis speaks the same language the user does.
  const hourBars = data.gym.map((day, index) => ({
    value: day.minutes,
    label: labels[index],
    frontColor: day.minutes === 0
      ? colors.inset
      : day.planned ? colors.accent : colors.neutral700,
  }));
  const exerciseBars = data.gym.map((day, index) => ({
    value: day.exercises,
    label: labels[index],
    frontColor: day.exercises === 0 ? colors.inset : colors.today,
  }));

  const totalMinutes = data.gym.reduce((sum, day) => sum + day.minutes, 0);
  const totalExercises = data.gym.reduce((sum, day) => sum + day.exercises, 0);
  const totalKg = data.gym.reduce((sum, day) => sum + day.kg, 0);
  const gymSessions = data.gym.filter((day) => day.minutes > 0).length;

  const peakMinutes = Math.max(...hourBars.map((bar) => bar.value), 1);
  // Rounded up to a clean multiple of ten, capped at a sensible ceiling so the
  // gridlines stay 0, 20, 40 … rather than arbitrary numbers.
  const maxMinutes = Math.max(20, Math.ceil(peakMinutes / 20) * 20);
  const isDay = view === 'day';

  return (
    <>
      <SectionDivider
        label="Gym"
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={formatMinutes(totalMinutes)}
      />

      <PeriodNav
        period={view}
        onPeriodChange={onView}
        label={data.label}
        onStep={onStep}
        canGoForward={data.canGoForward}
        onNow={onNow}
        atNow={offset === 0}
      />

      <Card>
        <CardLabel>Time at the gym</CardLabel>
        {isDay || totalMinutes === 0 ? (
          <EmptyState
            title={isDay ? `${formatMinutes(totalMinutes)} trained` : 'No sessions here'}
            hint={isDay ? 'Switch to Week to see it charted.' : 'Log a workout from Today.'}
          />
        ) : (
          <>
            <View style={styles.chart}>
              <BarChart
                data={hourBars}
                disableScroll
                barWidth={barWidth}
                barBorderRadius={3}
                spacing={barSpacing}
                initialSpacing={8}
                height={140}
                hideRules
                yAxisColor="transparent"
                yAxisTextStyle={styles.axisLabel}
                yAxisLabelSuffix=" min"
                maxValue={maxMinutes}
                noOfSections={6}
                xAxisColor={colors.divider}
                xAxisLabelTextStyle={styles.axisLabel}
                // Tapping a day opens what was actually done that day, which is
                // the question a bar in a training chart always provokes.
                onPress={(_item: unknown, index: number) => onOpenDay(index)}
              />
            </View>
            <View style={styles.legend}>
              <LegendSwatch color={colors.accent} label="Planned session" />
              <LegendSwatch color={colors.neutral700} label="Extra" />
              <Text style={styles.legendLabel}>tap a bar for that day</Text>
            </View>
          </>
        )}
      </Card>

      <Card>
        <CardLabel>Exercises done</CardLabel>
        {isDay || totalExercises === 0 ? (
          <EmptyState
            title={isDay ? `${totalExercises} exercises` : 'Nothing logged here'}
            hint={isDay ? 'Switch to Week to see it charted.' : 'Log a workout from Today.'}
          />
        ) : (
          <View style={styles.chart}>
            <BarChart
              data={exerciseBars}
              disableScroll
              barWidth={barWidth}
              barBorderRadius={3}
              spacing={barSpacing}
              initialSpacing={8}
              height={150}
              hideRules
              yAxisColor="transparent"
              yAxisTextStyle={styles.axisLabel}
              // A fixed 0–20 scale in steps of two. Exercise counts live in a
              // narrow band, and an auto-scaled axis would make four exercises
              // look like a record week.
              maxValue={20}
              noOfSections={10}
              xAxisColor={colors.divider}
              xAxisLabelTextStyle={styles.axisLabel}
              onPress={(_item: unknown, index: number) => onOpenDay(index)}
            />
          </View>
        )}
      </Card>

      <StatRow>
        <StatTile value={formatMinutes(totalMinutes)} label="time trained" accent />
        <StatTile value={String(gymSessions)} label="sessions" />
        <StatTile value={formatKg(totalKg)} label="volume" />
      </StatRow>
    </>
  );
}

/* ------------------------------------------------------------------ cardio */

function CardioSection({
  data, view, offset, sessions, onView, onStep, onNow, onOpenDay,
}: SectionProps & {
  sessions: { durationSeconds: number; distanceM: number }[];
  onOpenDay: (index: number) => void;
}) {
  const { labels, barWidth, barSpacing } = axisFor(data);

  const bars = data.cardioKm.map((km, index) => ({
    value: km,
    label: labels[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));
  const total = data.cardioKm.reduce((sum, km) => sum + km, 0);
  const activeDays = data.cardioKm.filter((km) => km > 0).length;

  // Average pace across the whole period, not the mean of each session's pace —
  // averaging ratios would weight a 2 km jog as heavily as a 20 km run.
  const totalSeconds = sessions.reduce((sum, s) => sum + s.durationSeconds, 0);
  const totalMeters = sessions.reduce((sum, s) => sum + s.distanceM, 0);
  const avgPace = paceSecondsPerKm(totalSeconds, totalMeters);

  const peak = Math.max(...data.cardioKm, 1);
  const maxValue = Math.max(2, Math.ceil(peak / 2) * 2);

  return (
    <>
      <SectionDivider
        label="Cardio"
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={`${total.toFixed(1)} km`}
      />

      <PeriodNav
        period={view}
        onPeriodChange={onView}
        label={data.label}
        onStep={onStep}
        canGoForward={data.canGoForward}
        onNow={onNow}
        atNow={offset === 0}
      />

      <Card>
        <CardLabel
          action={<DeltaChip current={total} previous={data.previous.cardioKm} unit="km" />}
        >
          Distance
        </CardLabel>
        {total === 0 ? (
          <EmptyState title="Nothing here" hint="Record a session from the Today tab." />
        ) : (
          <View style={styles.chart}>
            <BarChart
              data={bars}
              disableScroll
              barWidth={barWidth}
              barBorderRadius={3}
              spacing={barSpacing}
              initialSpacing={8}
              height={140}
              hideRules
              yAxisColor="transparent"
              yAxisTextStyle={styles.axisLabel}
              yAxisLabelSuffix=" km"
              maxValue={maxValue}
              noOfSections={Math.min(5, maxValue / 2)}
              xAxisColor={colors.divider}
              xAxisLabelTextStyle={styles.axisLabel}
              onPress={(_item: unknown, index: number) => onOpenDay(index)}
            />
          </View>
        )}
      </Card>

      <StatRow>
        <StatTile value={total.toFixed(1)} label="km total" accent />
        <StatTile value={String(activeDays)} label={`active ${unitFor(view)}s`} />
        <StatTile value={formatPace(avgPace)} label="avg min/km" />
      </StatRow>
    </>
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
  dotDashed: { borderWidth: 1, backgroundColor: 'transparent' },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  note: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 14,
  },
});
