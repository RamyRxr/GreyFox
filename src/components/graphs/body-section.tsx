import { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import { ScalesIcon } from 'phosphor-react-native';

import { Card, CardLabel } from '../layout/card';
import { PeriodNav } from '../layout/period-nav';
import { SectionDivider } from '../layout/section-divider';
import { StatRow, StatTile } from '../layout/stat-tile';
import { EmptyState } from '../ui/empty-state';
import { axisFor, useGraphStyles, type SectionProps } from './graph-parts';
import { useStrings } from '@/i18n';
import { weightAxis } from '@/lib';
import { chart, colors } from '@/theme';

/** Room on the left for "82.5". */
const Y_LABEL_WIDTH = 34;
/** Space before the first point and after the last, so neither the dot nor its day letter is cut. */
const EDGE = 12;
/** Wide enough for "28" under a point a month packs ten pixels apart. */
const LABEL_WIDTH = 26;
const CHART_HEIGHT = 140;

/**
 * Body weight over the period: where it ended, how far it moved, and the line
 * between.
 *
 * Each point is the weight in force at that bar's end — see `PeriodData.body`
 * — so a week with two weigh-ins still draws a line across the week, the way
 * the Today card reads it. Days still to come draw nothing rather than a
 * guess, which is why the missing values are neither interpolated nor
 * extrapolated.
 *
 * The scale starts just under the lightest reading (`weightAxis`): from zero,
 * a two-kilo change would be a flat line along the top.
 */
export function BodySection({ data, view, offset, onView, onStep, onNow }: SectionProps) {
  const styles = useGraphStyles();
  const t = useStrings();
  const words = t.graphs.body;
  const [width, setWidth] = useState(0);

  const { labels } = axisFor(data.timeBuckets);
  const { kg, latest, change, weighIns } = data.body;
  const known = kg.filter((value): value is number => value !== null);
  const axis = weightAxis(known);

  // Spread the buckets over the card's width, however many there are.
  const plotWidth = Math.max(0, width - Y_LABEL_WIDTH - 24);
  const spacing = kg.length > 1 ? (plotWidth - 2 * EDGE) / (kg.length - 1) : plotWidth;

  /*
    Each label drawn wider than the gap between two points and centred on its
    own: given only the gap, a month's "14" came out as "…". Most of a month's
    labels are empty strings anyway — see `axisFor`.
  */
  const points = kg.map((value, index) => ({
    value: value ?? undefined,
    hideDataPoint: value === null,
    labelComponent: labels[index]
      ? () => (
        <View style={{ width: LABEL_WIDTH, marginLeft: (spacing - LABEL_WIDTH) / 2 }}>
          <Text style={[styles.axisLabel, { textAlign: 'center' }]} numberOfLines={1}>{labels[index]}</Text>
        </View>
      )
      : undefined,
  }));
  /* Written out rather than left to the chart, which rounded 81.5 to 82 and printed each twice. */
  const yLabels = Array.from(
    { length: axis.noOfSections + 1 },
    (_, index) => t.format.count(axis.offset + index * axis.stepValue, 1),
  );

  return (
    <>
      <SectionDivider
        label={words.title}
        icon={<ScalesIcon size={13} color={colors.textSecondary} />}
        value={latest === null ? undefined : words.kg(latest)}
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
        <CardLabel>{words.weight}</CardLabel>
        {known.length === 0 ? (
          <EmptyState title={words.nothingHere} hint={words.logHint} />
        ) : (
          <View
            style={styles.chart}
            onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
          >
            {width > 0 ? (
              <LineChart
                data={points}
                width={plotWidth}
                height={CHART_HEIGHT}
                spacing={spacing}
                initialSpacing={EDGE}
                endSpacing={EDGE}
                disableScroll
                thickness={2}
                color={colors.accent}
                dataPointsColor={colors.accent}
                dataPointsRadius={kg.length > 20 ? 1.5 : 3}
                interpolateMissingValues={false}
                extrapolateMissingValues={false}
                yAxisOffset={axis.offset}
                maxValue={axis.maxValue}
                stepValue={axis.stepValue}
                noOfSections={axis.noOfSections}
                yAxisLabelWidth={Y_LABEL_WIDTH}
                yAxisColor="transparent"
                yAxisTextStyle={styles.axisLabel}
                yAxisLabelTexts={yLabels}
                xAxisColor={colors.divider}
                xAxisLabelTextStyle={styles.axisLabel}
                rulesType="solid"
                rulesColor={chart.grid}
              />
            ) : null}
          </View>
        )}
      </Card>

      <StatRow>
        <StatTile value={latest === null ? '—' : words.kg(latest)} label={words.latest} accent />
        <StatTile value={change === null ? '—' : words.change(change)} label={words.overPeriod} />
        <StatTile value={String(weighIns)} label={words.weighIns(weighIns)} />
      </StatRow>
    </>
  );
}
