import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import {
  BarbellIcon, ClockIcon, ForkKnifeIcon, GearIcon, SneakerMoveIcon,
} from 'phosphor-react-native';

import {
  Card, CardLabel, CategoryBar, DeltaChip, EmptyState, PeriodNav, PressableScale, Row,
  Screen, ScreenHeader, SectionDivider, StatRow, StatTile, TrendChart,
} from '@/components';
import { useHourCategories } from '@/features/hours';
import { useNutritionFields } from '@/features/nutrition';
import { useCardioSessions } from '@/features/cardio';
import { usePeriodData, type PeriodData } from '@/features/home';
import { useSettings, useStreak } from '@/features/settings';
import { formatKg, formatPace, paceSecondsPerKm, todayKey } from '@/lib';
import { chart, colors, makeStyles, typography } from '@/theme';
import type { GraphView, HourCategory, NutritionField } from '@/types';

/**
 * How many series one chart can carry and stay readable.
 *
 * Not a library limit — `TrendChart` draws every series it is handed, and does
 * so with the same code for the eighth as for the first. This is a legibility
 * limit and nothing else: past about eight lines a chart of one person's day
 * stops answering questions and starts needing a legend to read the legend.
 *
 * It used to be six, against a chart that in practice drew four. The old one
 * appended each goal line to the same list as the values, so switching on a
 * fifth category made a chart of ten series and the last few landed wherever
 * the library had room. Goals now belong to the series they describe, so this
 * number counts what it says it counts.
 */
const MAX_SERIES = 8;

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
  const styles = useStyles();

  const router = useRouter();
  const streak = useStreak();
  const categories = useHourCategories();
  const fields = useNutritionFields();
  const sessions = useCardioSessions();

  /*
    Four independent cursors, one per section, all following the setting.

    **"Default graph view" in Settings had nothing reading it.** It was
    written to the database, read back by its own control so the selection
    looked right, and consumed by nothing — so the only thing it did was
    remember what you had last pressed. Every section here opened on `week`
    whatever it said.

    Seeding `useState` with it was the obvious fix and only half of one: a
    tab screen mounts once and stays mounted, so an initialiser runs on the
    first visit and never again. Change the setting in Settings, come back,
    and this screen is still showing what it was built with — which looks
    exactly like the setting doing nothing, because from here it is.
  */
  const { defaultGraphView } = useSettings();

  const [hoursView, setHoursView] = useState<GraphView>(defaultGraphView);
  const [hoursOffset, setHoursOffset] = useState(0);
  const [nutritionView, setNutritionView] = useState<GraphView>(defaultGraphView);
  const [nutritionOffset, setNutritionOffset] = useState(0);
  const [gymView, setGymView] = useState<GraphView>(defaultGraphView);
  const [gymOffset, setGymOffset] = useState(0);
  const [cardioView, setCardioView] = useState<GraphView>(defaultGraphView);
  const [cardioOffset, setCardioOffset] = useState(0);

  /*
    So the setting is *followed*, not merely read once.

    Adjusted during render rather than from an effect. React documents this
    shape for "reset state when a value changes": the assignment below makes
    React throw away this render and immediately redo it with the new state,
    before anything is painted. An effect would paint the old period first
    and correct it a frame later, which is a visible flicker on four charts
    at once — and it would add another `set-state-in-effect` to a codebase
    already carrying eight of them.

    Each section keeps its own switch afterwards. This only moves them when
    the *setting* changes, so choosing "month" here and then flicking one
    section to "year" leaves the other three alone, which is the whole point
    of them being independent.
  */
  const [appliedDefault, setAppliedDefault] = useState(defaultGraphView);
  if (appliedDefault !== defaultGraphView) {
    setAppliedDefault(defaultGraphView);
    setHoursView(defaultGraphView);
    setNutritionView(defaultGraphView);
    setGymView(defaultGraphView);
    setCardioView(defaultGraphView);
    // The position in history means nothing across a period change: "three
    // back" is three weeks or three years depending on which you just chose.
    setHoursOffset(0);
    setNutritionOffset(0);
    setGymOffset(0);
    setCardioOffset(0);
  }

  const hoursData = usePeriodData(hoursView, hoursOffset);
  const nutritionData = usePeriodData(nutritionView, nutritionOffset);
  const gymData = usePeriodData(gymView, gymOffset);
  const cardioData = usePeriodData(cardioView, cardioOffset);

  /**
   * Which date a bar stands for.
   *
   * Asked of the bucket rather than worked out again from the view and the
   * offset. The old version rebuilt the week from scratch and hardcoded Monday
   * while doing it, so on a Sunday-start week every bar opened the wrong day.
   * A bucket already knows its dates; one day means one day to open, and a
   * year bar covering a whole month means there is nothing single to open.
   */
  const openDay = (data: PeriodData, index: number) => {
    const dates = data.buckets[index]?.dates;
    if (!dates || dates.length !== 1) return;
    router.push(`/home/day/${dates[0]}`);
  };

  return (
    <Screen>
      {/*
        "Home" said where you were, not what was here. The tab bar already
        says where you are; the header is the one line that can say what the
        screen is for — and this one is four domains of history under a
        period switch, which is a different promise from a landing page.
      */}
      <ScreenHeader
        variant="root"
        title="Graphs"
        subtitle="A closer look at your progress across the day, week, month and year"
        streak={streak}
      />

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
        onOpenDay={(index) => openDay(gymData, index)}
      />

      <CardioSection
        data={cardioData}
        view={cardioView}
        offset={cardioOffset}
        sessions={sessions}
        onView={(next) => { setCardioView(next); setCardioOffset(0); }}
        onStep={(direction) => setCardioOffset((current) => current + direction)}
        onNow={() => setCardioOffset(0)}
        onOpenDay={(index) => openDay(cardioData, index)}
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
        Days you have logged are your own. Past days with nothing stored are
        filled in with a stand-in figure until history is kept — the shapes are
        stable, those numbers are not yours yet.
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
  const styles = useStyles();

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

/** The span a chart covers, for a sentence rather than a switch label. */
function periodWord(view: GraphView): string {
  return view === 'day' ? 'day' : view;
}

/**
 * "Totals · 7 days" — what the goals underneath are the sum of.
 *
 * A week's goal is seven daily goals added together, so it is seven times the
 * number set in Settings. Said on the card, that is obvious; unsaid, it looks
 * like the goal has been multiplied by mistake.
 */
function totalsLabel(days: number): string {
  return days > 1 ? `Totals · ${days} days` : 'Totals';
}

/**
 * A chart's title, and one line saying what it is a chart *of*.
 *
 * A `CardLabel` alone gave every chart on the page a four-word heading in
 * 10pt uppercase — enough to tell them apart, not enough to say what any of
 * them meant. A chart with several coloured lines and a dashed one needs a
 * sentence: which lines those are, what the dashes mean, and over what span.
 * That sentence is cheap and it is the difference between a chart you read and
 * a chart you look at.
 */
function ChartHeading({
  title, caption, action,
}: {
  title: string;
  caption: string;
  action?: React.ReactNode;
}) {
  const styles = useStyles();

  return (
    <View style={styles.heading}>
      <View style={styles.headingRow}>
        <Text style={styles.headingTitle} numberOfLines={1}>{title}</Text>
        {action}
      </View>
      <Text style={styles.headingCaption}>{caption}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------- hours */

function HoursSection({
  data, view, offset, categories, onView, onStep, onNow,
}: SectionProps & { categories: HourCategory[] }) {
  const styles = useStyles();

  const { labels } = axisFor(data);

  const visible = categories
    .filter((category) => category.showOnGraph && data.hoursByCategory[category.id])
    .slice(0, MAX_SERIES);

  /*
    The heading figure comes off the period totals, not off the bars.

    Summing the bars gives the same answer only while every bar is one day. In
    the day view a bar is a category and in the year view it is a month, so the
    totals are the thing that stays true across all four — they are summed per
    calendar date before anything is grouped for drawing.
  */
  const total = Object.values(data.hourTotals).reduce((sum, entry) => sum + entry.total, 0);

  /*
    One entry per category, with its goal riding on it.

    Goals used to be appended to the same list as the values — a chart of four
    categories with four targets was eight series, and whichever line fell off
    the end of the library's fixed props simply stopped being drawn where its
    numbers said. A goal belongs *to* a series, not beside it, and saying so
    here is what makes "turn on a fifth category" mean one more line.

    Each category still decides whether its own goal is drawn — see
    Settings → Graphs. That replaced one global switch which could only say
    "all goals or none" on a chart where one of five is the one worth seeing.
  */
  const trend = visible.map((category) => ({
    id: category.id,
    name: category.name,
    color: category.color,
    values: data.hoursByCategory[category.id],
    /*
      The goal per bucket, not the daily one. A year bar is a month, so a
      dashed line drawn at the daily target sat along the bottom of a chart
      whose bars each carried thirty days of it.
    */
    goals: category.showTargetOnGraph ? data.hourGoals[category.id] : null,
  }));

  const totals = visible.map((category) => ({
    category,
    entry: data.hourTotals[category.id] ?? { total: 0, goal: null, days: 0 },
  }));
  const peakCategory = Math.max(...totals.map((item) => item.entry.total), 1);
  const spanDays = data.dates.length;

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
        <ChartHeading
          title={`Hours per ${unitFor(view)}`}
          caption={`Where your ${periodWord(view)} went, category by category. Dashed lines are your daily goals.`}
          action={
            <View style={styles.cardActions}>
              <DeltaChip current={total} previous={data.previous.hours} unit="h" />
              <GraphSettingsButton label="hours" />
            </View>
          }
        />
        {trend.length === 0 ? (
          <EmptyState title="Nothing to chart yet" hint="Log a few days first." />
        ) : (
          <TrendChart
            labels={labels}
            tooltipLabels={data.buckets.map((bucket) => bucket.label)}
            series={trend}
            unit="h"
            decimals={1}
          />
        )}
      </Card>

      <Card>
        <CardLabel>{totalsLabel(spanDays)}</CardLabel>
        {totals.map(({ category, entry }) => (
          <CategoryBar
            key={category.id}
            name={category.name}
            color={category.color}
            total={entry.total}
            goal={entry.goal}
            days={entry.days}
            peak={peakCategory}
            unit="h"
            decimals={1}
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
  const kcalTotal = kcalField ? data.nutritionTotals[kcalField.id]?.total ?? 0 : 0;
  const spanDays = data.dates.length;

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
        <CardLabel>{totalsLabel(spanDays)}</CardLabel>
        {visible.map((field) => {
          const entry = data.nutritionTotals[field.id] ?? { total: 0, goal: null, days: 0 };
          // Scaled against the biggest total *in the same unit*, so a bar
          // compares against something comparable.
          const peak = Math.max(
            ...visible
              .filter((other) => other.unit === field.unit)
              .map((other) => data.nutritionTotals[other.id]?.total ?? 0),
            1,
          );
          return (
            <CategoryBar
              key={field.id}
              name={field.name}
              color={field.color}
              total={entry.total}
              goal={entry.goal}
              days={entry.days}
              peak={peak}
              // Its own unit, rather than the hours suffix every row used to
              // borrow — a kcal total does not read in hours.
              unit={field.unit}
              decimals={0}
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

  // One entry per field, with its target riding on it. See the hours chart for
  // why a goal is part of its series rather than another series beside it.
  const trend = plotted.map((field) => ({
    id: field.id,
    name: field.name,
    color: field.color,
    values: data.nutritionByField[field.id] ?? [],
    goals: field.showTargetOnGraph ? data.nutritionGoals[field.id] : null,
  }));

  return (
    <Card>
      <ChartHeading
        title={`${unitName(group.unit)} per ${unitFor(view)}`}
        caption={`${plotted.map((field) => field.name).join(', ')} — measured in ${group.unit}, across this ${periodWord(view)}.`}
        action={<GraphSettingsButton label="nutrition" />}
      />
      <TrendChart
        labels={labels}
        tooltipLabels={data.buckets.map((bucket) => bucket.label)}
        series={trend}
        unit={group.unit === 'kcal' ? '' : group.unit}
      />

    </Card>
  );
}

/* --------------------------------------------------------------------- gym */

function GymSection({
  data, view, offset, onView, onStep, onNow, onOpenDay,
}: SectionProps & { onOpenDay: (index: number) => void }) {
  const styles = useStyles();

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
  const styles = useStyles();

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
  const styles = useStyles();

  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },

  /* A t.chart's own heading: a real title, and a line saying what it plots. */
  heading: {
    gap: 3,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
  },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  headingTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: t.colors.text,
  },
  headingCaption: { ...typography.caption, fontSize: 14, color: t.colors.textMuted, lineHeight: 19 },

  /* Beside the t.chart's own name, where the question about it is asked. */
  barTooltip: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    marginBottom: 6,
  },
  barTooltipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  sectionSettings: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  chart: { paddingHorizontal: 8, paddingBottom: t.spacing.sm },
  axisLabel: { color: t.colors.textFaint, fontSize: 12 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendLabel: { ...typography.caption, color: t.colors.textMuted },
  dotDashed: { borderWidth: 1, backgroundColor: 'transparent' },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 14,
  },
}));
