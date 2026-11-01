import { ForkKnifeIcon } from 'phosphor-react-native';

import { CategoryBar } from '../charts/category-bar';
import { TrendChart } from '../charts/trend-chart';
import { Card, CardLabel } from '../layout/card';
import { PeriodNav } from '../layout/period-nav';
import { SectionDivider } from '../layout/section-divider';
import { EmptyState } from '../ui/empty-state';
import {
  axisFor, ChartHeading, GraphSettingsButton, MAX_SERIES, type SectionProps,
} from './graph-parts';
import type { PeriodData } from '@/features/home';
import { useStrings } from '@/i18n';
import { colors } from '@/theme';
import type { GraphView, NutritionField } from '@/types';

/**
 * One chart per unit, not one chart for the section.
 *
 * Kcal runs to a couple of thousand and fat to seventy. Sharing a y-axis makes
 * every gram-scale field a flat line along the bottom, and a line nobody can
 * read is worse than no line. Grouping by unit is also the only honest
 * reading: an axis carries one unit, so kcal and grams were never on the same
 * one to begin with. This is the rule the Today panel's bars already follow.
 *
 * Which fields appear is the graph toggle on Settings → Graphs, exactly as the
 * Hours section reads its own.
 */
export function NutritionSection({
  data, view, offset, fields, onView, onStep, onNow,
}: SectionProps & { fields: NutritionField[] }) {
  const t = useStrings();
  const words = t.graphs;
  const { labels } = axisFor(data.timeBuckets);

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
        label={words.nutrition.title}
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        value={kcalTotal > 0 ? t.format.kcal(kcalTotal) : undefined}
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
          <CardLabel>{words.nutrition.byBucket[view]}</CardLabel>
          <EmptyState
            title={words.nothingToChart}
            hint={words.nutrition.empty}
          />
        </Card>
      ) : (
        unitGroups.map((group) => (
          <UnitChart key={group.unit} group={group} data={data} labels={labels} view={view} />
        ))
      )}

      <Card>
        <CardLabel>{words.totals(spanDays)}</CardLabel>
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
  const words = useStrings().graphs.nutrition;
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
        title={words.chartTitle(group.unit, view)}
        caption={words.caption(plotted.map((field) => field.name), group.unit, view)}
        action={<GraphSettingsButton label={words.settings} />}
      />
      <TrendChart
        labels={labels}
        tooltipLabels={data.timeBuckets.map((bucket) => bucket.label)}
        series={trend}
        unit={group.unit === 'kcal' ? '' : group.unit}
      />

    </Card>
  );
}
