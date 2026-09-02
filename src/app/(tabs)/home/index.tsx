import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import {
  BarbellIcon, ClockIcon, ForkKnifeIcon, GearIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  Card, CardLabel, CategoryBar, DeltaChip, EmptyState, PeriodNav, PressableScale, Row,
  Screen, ScreenHeader, SectionDivider, StatRow, StatTile, chartPointer,
} from '@/components';
import { useHourCategories } from '@/features/hours';
import { useNutritionFields } from '@/features/nutrition';
import { useCardioSessions } from '@/features/cardio';
import { usePeriodData, type PeriodData } from '@/features/home';
import { useStreak } from '@/features/settings';
import { formatKg, formatPace, paceSecondsPerKm, todayKey } from '@/lib';
import { chart, colors, spacing, typography } from '@/theme';
import type { GraphView, HourCategory, NutritionField } from '@/types';

/**
 * How many series one chart can carry and stay readable.
 *
 * Not a library limit any more — `dataSet` takes as many as you give it, and
 * the old `data`/`data2`/`data3` props capped it at three lines plus two goals
 * however many switches were turned on. It is a legibility limit: past about
 * six lines a chart of one person's day stops answering questions and starts
 * needing a legend to read the legend.
 */
const MAX_SERIES = 6;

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
  const fields = useNutritionFields();
  const sessions = useCardioSessions();

  // Three independent cursors, one per section.
  const [hoursView, setHoursView] = useState<GraphView>('week');
  const [hoursOffset, setHoursOffset] = useState(0);
  const [nutritionView, setNutritionView] = useState<GraphView>('week');
  const [nutritionOffset, setNutritionOffset] = useState(0);
  const [gymView, setGymView] = useState<GraphView>('week');
  const [gymOffset, setGymOffset] = useState(0);
  const [cardioView, setCardioView] = useState<GraphView>('week');
  const [cardioOffset, setCardioOffset] = useState(0);

  const hoursData = usePeriodData(hoursView, hoursOffset);
  const nutritionData = usePeriodData(nutritionView, nutritionOffset);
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

      <NutritionSection
        data={nutritionData}
        view={nutritionView}
        offset={nutritionOffset}
        fields={fields}
        onView={(next) => { setNutritionView(next); setNutritionOffset(0); }}
        onStep={(direction) => setNutritionOffset((current) => current + direction)}
        onNow={() => setNutritionOffset(0)}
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

/**
 * The way from a chart to the switches that control it.
 *
 * A chart raises the question "why is that line missing?" exactly where it is
 * drawn, and the answer used to be three taps away in Settings with no sign
 * that it existed.
 */
function GraphSettingsButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <PressableScale
      style={styles.sectionSettings}
      onPress={() => router.push('/settings/graphs')}
      accessibilityRole="button"
      accessibilityLabel={`Graph settings for ${label}`}
    >
      <GearIcon size={14} color={colors.textSecondary} />
    </PressableScale>
  );
}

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

/**
 * What a chart of this unit is called.
 *
 * "By day" said nothing about which of four charts you were looking at. The
 * unit is the only thing that distinguishes them, so it leads.
 */
function unitName(unit: string): string {
  if (unit === 'kcal') return 'Energy';
  if (unit === 'g') return 'Grams';
  if (unit === 'mg') return 'Milligrams';
  if (unit === 'L') return 'Litres';
  return unit;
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

  /*
    Each category decides whether its own goal is drawn — see Settings → Graphs.
    It replaced one global switch, which could only say "all goals or none" on
    a chart where one of five is usually the one worth seeing.
  */
  const goalCategories = visible.filter(
    (category) => category.showTargetOnGraph
      && category.targetHoursPerDay
      && category.targetHoursPerDay > 0,
  );
  /*
    One entry per line, values first and goals after.

    This was five fixed props — `data` through `data5` — which drew three
    categories and two goals and silently ignored the rest, so switching a
    fourth category on did nothing. `dataSet` takes the whole list.
  */
  /*
    One series is drawn as an area, several as lines.

    A filled area says "how much" at a glance, which is the right reading when
    there is one thing to read. Four translucent fills stacked over each other
    is mud — you cannot tell which colour you are looking at, and the axis
    labels behind them stop being legible. So the fill appears exactly when it
    helps and steps aside when it would not.
  */
  const asArea = visible.length === 1;
  const lines = [
    ...visible.map((category, index) => ({
      data: series[index],
      color: category.color,
      thickness: 2,
      curved: true,
      // Markers on the line: a filled dot ringed in the page colour, so it
      // reads as a point on the line rather than a hole in it.
      hideDataPoints: false,
      dataPointsRadius: chart.markerRadius - chart.markerRingGap,
      dataPointsColor: category.color,
      areaChart: asArea,
      startFillColor: category.color,
      endFillColor: category.color,
      startOpacity: chart.fillTopOpacity,
      endOpacity: chart.fillBottomOpacity,
    })),
    ...goalCategories.map((category) => ({
      data: data.buckets.map(() => ({ value: category.targetHoursPerDay as number })),
      color: category.color,
      thickness: 1.5,
      strokeDashArray: [4, 4],
      hideDataPoints: true,
    })),
  ];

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
          action={
            <View style={styles.cardActions}>
              <DeltaChip current={total} previous={data.previous.hours} unit="h" />
              <GraphSettingsButton label="hours" />
            </View>
          }
        >
          Hours per {unitFor(view)}
        </CardLabel>
        {series.length === 0 ? (
          <EmptyState title="Nothing to chart yet" hint="Log a few days first." />
        ) : (
          <>
            <View style={styles.chart}>
              <LineChart
                dataSet={lines}
                disableScroll
                thickness={2}
                curved
                isAnimated
                animationDuration={chart.animationMs}
                // Horizontal rules only. Vertical ones fence every bucket into
                // a cell and turn a trend into a table.
                rulesType="solid"
                rulesColor={chart.grid}
                pointerConfig={chartPointer(
                  visible.map((category) => ({
                    name: category.name,
                    color: category.color,
                    unit: 'h',
                  })),
                  { decimals: 1 },
                )}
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

/* --------------------------------------------------------------- nutrition */

/**
 * One chart per unit, not one chart for the section.
 *
 * Kcal runs to a couple of thousand and fat to seventy. Sharing a y-axis makes
 * every gram-scale field a flat line along the bottom, and a line nobody can
 * read is worse than no line. Grouping by unit is also the only honest
 * reading: an axis carries one unit, so kcal and grams were never on the same
 * one to begin with. This is the rule the Today panel's bars already follow.
 *
 * Which fields appear is the graph toggle on Settings → Food, exactly as the
 * Hours section reads its own.
 */
function NutritionSection({
  data, view, offset, fields, onView, onStep, onNow,
}: SectionProps & { fields: NutritionField[] }) {
  const { labels } = axisFor(data);

  const visible = fields.filter(
    (field) => field.showOnGraph && data.nutritionByField[field.id],
  );

  // Grouped in the order the fields are already in, so the charts arrive in
  // the same order as the cells on Today.
  const unitGroups: { unit: string; fields: NutritionField[] }[] = [];
  for (const field of visible) {
    const group = unitGroups.find((candidate) => candidate.unit === field.unit);
    if (group) group.fields.push(field);
    else unitGroups.push({ unit: field.unit, fields: [field] });
  }

  const kcalField = fields.find((field) => field.unit === 'kcal');
  const kcalTotal = kcalField
    ? (data.nutritionByField[kcalField.id] ?? []).reduce((sum, value) => sum + value, 0)
    : 0;

  return (
    <>
      <SectionDivider
        label="Nutrition"
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        value={kcalTotal > 0 ? `${Math.round(kcalTotal).toLocaleString()} kcal` : undefined}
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

      {unitGroups.length === 0 ? (
        <Card>
          <CardLabel>By {unitFor(view)}</CardLabel>
          <EmptyState
            title="Nothing to chart yet"
            hint="Turn a value on under Settings → Food."
          />
        </Card>
      ) : (
        unitGroups.map((group) => (
          <UnitChart key={group.unit} group={group} data={data} labels={labels} view={view} />
        ))
      )}

      <Card>
        <CardLabel>Totals</CardLabel>
        {visible.map((field) => {
          const values = data.nutritionByField[field.id] ?? [];
          const total = values.reduce((sum, value) => sum + value, 0);
          // Scaled against the biggest total *in the same unit*, so a bar
          // compares against something comparable.
          const peak = Math.max(
            ...visible
              .filter((other) => other.unit === field.unit)
              .map((other) =>
                (data.nutritionByField[other.id] ?? []).reduce((sum, v) => sum + v, 0),
              ),
            1,
          );
          return (
            <CategoryBar
              key={field.id}
              name={`${field.name} (${field.unit})`}
              color={field.color}
              total={total}
              goal={
                field.dailyTarget === null
                  ? null
                  : field.dailyTarget * data.buckets.length
              }
              peak={peak}
            />
          );
        })}
      </Card>
    </>
  );
}

/** One unit's fields on one axis, with a dashed goal line per target. */
function UnitChart({
  group, data, labels, view,
}: {
  group: { unit: string; fields: NutritionField[] };
  data: PeriodData;
  labels: string[];
  view: GraphView;
}) {
  const plotted = group.fields.slice(0, MAX_SERIES);
  const series = plotted.map((field) =>
    (data.nutritionByField[field.id] ?? []).map((value, index) => ({
      value,
      label: labels[index],
    })),
  );

  // Two goal lines is the ceiling: the chart takes five series and three are
  // already spent on the values.
  const goalFields = plotted.filter(
    (field) => field.showTargetOnGraph && field.dailyTarget !== null && field.dailyTarget > 0,
  );
  // One entry per line, values first and goals after. See the hours chart.
  const asArea = plotted.length === 1;
  const lines = [
    ...plotted.map((field, index) => ({
      data: series[index],
      color: field.color,
      thickness: 2,
      curved: true,
      hideDataPoints: false,
      dataPointsRadius: chart.markerRadius - chart.markerRingGap,
      dataPointsColor: field.color,
      areaChart: asArea,
      startFillColor: field.color,
      endFillColor: field.color,
      startOpacity: chart.fillTopOpacity,
      endOpacity: chart.fillBottomOpacity,
    })),
    ...goalFields.map((field) => ({
      data: data.buckets.map(() => ({ value: field.dailyTarget as number })),
      color: field.color,
      thickness: 1.5,
      strokeDashArray: [4, 4],
      hideDataPoints: true,
    })),
  ];

  const values = plotted.flatMap((field) => data.nutritionByField[field.id] ?? []);
  const goals = goalFields.map((field) => field.dailyTarget as number);
  // The goals count toward the ceiling too, so a target above every logged
  // value still lands on the chart rather than off the top of it.
  const peak = Math.max(...values, ...goals, 1);
  const step = niceStep(peak);
  const maxValue = Math.ceil(peak / step) * step;

  return (
    <Card>
      <CardLabel action={<GraphSettingsButton label="nutrition" />}>
        {unitName(group.unit)} per {unitFor(view)}
      </CardLabel>
      <View style={styles.chart}>
        <LineChart
          dataSet={lines}
          disableScroll
          thickness={2}
          curved
          isAnimated
          animationDuration={chart.animationMs}
          rulesType="solid"
          rulesColor={chart.grid}
          pointerConfig={chartPointer(
            plotted.map((field) => ({
              name: field.name,
              color: field.color,
              unit: field.unit === 'kcal' ? '' : field.unit,
            })),
          )}
          xAxisColor={colors.divider}
          xAxisLabelTextStyle={styles.axisLabel}
          yAxisColor="transparent"
          yAxisTextStyle={styles.axisLabel}
          yAxisLabelSuffix={group.unit === 'kcal' ? '' : ` ${group.unit}`}
          maxValue={maxValue}
          noOfSections={4}
          initialSpacing={10}
          height={140}
          adjustToWidth
        />
      </View>

      <View style={styles.legend}>
        {plotted.map((field) => (
          <View key={field.id} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: field.color }]} />
            <Text style={styles.legendLabel}>{field.name}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/**
 * A round number to step the y-axis by.
 *
 * Nutrition spans three orders of magnitude — 70 g of fat, 2400 kcal, 1500 mg
 * of sodium — so one fixed step cannot suit them all. This picks 0.5, 1 or 2
 * times a power of ten, which is what gives every chart gridlines a person can
 * actually read a number off.
 */
function niceStep(peak: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(peak, 1)));
  const normalized = peak / magnitude;
  const step = normalized <= 2 ? 0.5 : normalized <= 5 ? 1 : 2;
  return step * magnitude;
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
                // Rounded caps, the way the reference draws them. Only the top
                // is rounded: a bar rises from the axis, it does not float.
                barBorderTopLeftRadius={barWidth / 2}
                barBorderTopRightRadius={barWidth / 2}
                spacing={barSpacing}
                initialSpacing={8}
                height={140}
                isAnimated
                rulesType="solid"
                rulesColor={chart.grid}
                renderTooltip={(item: { value: number }) => (
                  <View style={styles.barTooltip}>
                    <Text style={styles.barTooltipText}>
                      {formatMinutes(item.value)}
                    </Text>
                  </View>
                )}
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
              barBorderTopLeftRadius={barWidth / 2}
              barBorderTopRightRadius={barWidth / 2}
              spacing={barSpacing}
              initialSpacing={8}
              height={150}
              isAnimated
              rulesType="solid"
              rulesColor={chart.grid}
              renderTooltip={(item: { value: number }) => (
                <View style={styles.barTooltip}>
                  <Text style={styles.barTooltipText}>{item.value} done</Text>
                </View>
              )}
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
              barBorderTopLeftRadius={barWidth / 2}
              barBorderTopRightRadius={barWidth / 2}
              spacing={barSpacing}
              initialSpacing={8}
              height={140}
              isAnimated
              rulesType="solid"
              rulesColor={chart.grid}
              renderTooltip={(item: { value: number }) => (
                <View style={styles.barTooltip}>
                  <Text style={styles.barTooltipText}>
                    {item.value.toFixed(1)} km
                  </Text>
                </View>
              )}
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
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  /* Beside the chart's own name, where the question about it is asked. */
  barTooltip: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    marginBottom: 6,
  },
  barTooltipText: {
    ...typography.caption,
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  sectionSettings: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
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
