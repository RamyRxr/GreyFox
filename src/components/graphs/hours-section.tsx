import { View } from 'react-native';
import { ClockIcon } from 'phosphor-react-native';

import { CategoryBar } from '../charts/category-bar';
import { TrendChart } from '../charts/trend-chart';
import { Card, CardLabel } from '../layout/card';
import { PeriodNav } from '../layout/period-nav';
import { SectionDivider } from '../layout/section-divider';
import { DeltaChip } from '../ui/delta-chip';
import { EmptyState } from '../ui/empty-state';
import {
  axisFor, ChartHeading, GraphSettingsButton, MAX_SERIES, periodWord, totalsLabel, unitFor,
  type SectionProps,
} from './graph-parts';
import { colors, makeStyles } from '@/theme';
import type { HourCategory } from '@/types';

export function HoursSection({
  data, view, offset, categories, onView, onStep, onNow,
}: SectionProps & { categories: HourCategory[] }) {
  const styles = useStyles();

  const { labels } = axisFor(data.buckets);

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

const useStyles = makeStyles((t) => ({
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}));
