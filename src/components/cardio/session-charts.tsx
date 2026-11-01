import { Text, useWindowDimensions, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';

import { axisScale, ChartTooltip, useChartStyles, Y_LABEL_WIDTH } from './chart-kit';
import { chart } from '@/theme/tokens';
import { useStrings, type Strings } from '@/i18n';
import type { CalorieCurvePoint, KmSplit } from '@/lib';
import { colors } from '@/theme';

/*
  The three charts in a session's details. Each is one series in the accent
  colour, so none has a legend box: the section divider above it names it.
  One y-axis each, labelled in text tokens; bars have rounded tops and rise
  from the axis. Tap a bar, or long-press the line, for its exact value — the
  line is long-press so that an ordinary drag still scrolls it sideways.
*/

/** Every fifth minute is labelled: 0, 5, 10… A label on every bar would be a smear. */
const LABEL_EVERY_MINUTES = 5;
/** One bar per minute: thin, with a gap wider than a hairline between them. */
const MINUTE_BAR_WIDTH = 6;
const MINUTE_BAR_GAP = 4;

/** What a chart may take inside a full-size window: the screen, less the window's and the body's padding. */
function useChartWidth(): number {
  const { width } = useWindowDimensions();
  return Math.max(200, width - 2 * 16 - 2 * 14 - Y_LABEL_WIDTH - 24);
}

const minuteLabel = (index: number) => (index % LABEL_EVERY_MINUTES === 0 ? String(index) : '');

/* ------------------------------------------------------------------ speed */

export function SpeedChart({ speed }: { speed: readonly { minute: number; kmh: number }[] }) {
  const styles = useChartStyles();
  const width = useChartWidth();
  const t = useStrings();
  const words = t.cardio.charts;

  const peak = speed.reduce((best, bucket) => Math.max(best, bucket.kmh), 0);
  const scale = axisScale(peak);
  const data = speed.map((bucket, index) => ({
    value: bucket.kmh,
    label: minuteLabel(index),
    frontColor: colors.accent,
  }));
  const fastest = speed.findIndex((bucket) => bucket.kmh === peak);

  return (
    <View
      style={styles.chartWrap}
      accessible
      accessibilityLabel={words.speedSummary(t.format.speed(peak), fastest + 1)}
    >
      <BarChart
        data={data}
        width={width}
        height={150}
        barWidth={MINUTE_BAR_WIDTH}
        spacing={MINUTE_BAR_GAP}
        initialSpacing={6}
        endSpacing={6}
        barBorderTopLeftRadius={3}
        barBorderTopRightRadius={3}
        labelWidth={MINUTE_BAR_WIDTH + MINUTE_BAR_GAP * 2 + 16}
        maxValue={scale.maxValue}
        stepValue={scale.stepValue}
        noOfSections={scale.noOfSections}
        yAxisLabelWidth={Y_LABEL_WIDTH}
        yAxisColor="transparent"
        yAxisTextStyle={styles.axisLabel}
        xAxisColor={colors.divider}
        xAxisLabelTextStyle={styles.axisLabel}
        rulesType="solid"
        rulesColor={chart.grid}
        showScrollIndicator={false}
        renderTooltip={(item: { value: number }, index: number) => (
          <ChartTooltip text={words.speedTooltip(index + 1, t.format.speed(item.value))} />
        )}
      />
      <Text style={[styles.caption, styles.axisCaption]}>{words.speedCaption}</Text>
    </View>
  );
}

/* --------------------------------------------------------------- calories */

export function CalorieChart({ curve }: { curve: readonly CalorieCurvePoint[] }) {
  const styles = useChartStyles();
  const width = useChartWidth();
  const t = useStrings();
  const words = t.cardio.charts;

  const total = curve[curve.length - 1]?.kcal ?? 0;
  const scale = axisScale(total);
  /*
    A line's label slot is one point-spacing wide — ten points, too narrow for
    "15" — so the labelled minutes draw their own, wider and centred on the
    point. The line chart has no `labelWidth` of its own to do it with.
  */
  const data = curve.map((point, index) => ({
    value: point.kcal,
    labelComponent: minuteLabel(index)
      ? () => (
        <Text style={[styles.axisLabel, styles.lineLabel]} numberOfLines={1}>
          {minuteLabel(index)}
        </Text>
      )
      : undefined,
  }));

  return (
    <View
      style={styles.chartWrap}
      accessible
      accessibilityLabel={words.calorieSummary(total)}
    >
      <LineChart
        data={data}
        width={width}
        height={150}
        curved
        areaChart
        hideDataPoints
        thickness={2}
        color={colors.accent}
        startFillColor={colors.accent}
        endFillColor={colors.accent}
        startOpacity={chart.fillTopOpacity}
        endOpacity={chart.fillBottomOpacity}
        spacing={MINUTE_BAR_WIDTH + MINUTE_BAR_GAP}
        initialSpacing={6}
        endSpacing={10}
        maxValue={scale.maxValue}
        stepValue={scale.stepValue}
        noOfSections={scale.noOfSections}
        yAxisLabelWidth={Y_LABEL_WIDTH}
        yAxisColor="transparent"
        yAxisTextStyle={styles.axisLabel}
        xAxisColor={colors.divider}
        xAxisLabelTextStyle={styles.axisLabel}
        rulesType="solid"
        rulesColor={chart.grid}
        showScrollIndicator={false}
        pointerConfig={{
          activatePointersOnLongPress: true,
          pointerStripColor: colors.textFaint,
          pointerStripUptoDataPoint: true,
          pointerColor: colors.accent,
          radius: 4,
          pointerLabelWidth: 110,
          autoAdjustPointerLabelPosition: true,
          pointerLabelComponent: (items: { value: number }[]) => (
            <ChartTooltip text={t.format.kcal(items[0]?.value ?? 0)} />
          ),
        }}
      />
      <Text style={[styles.caption, styles.axisCaption]}>{words.calorieCaption}</Text>
    </View>
  );
}

/* ----------------------------------------------------------------- splits */

/** "6:12" — minutes and seconds, for a split. */
function splitClock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * Time per kilometre, one bar per km, and the partial one after them.
 *
 * **The last bar is labelled with its real distance** ("0.43") and drawn
 * lighter, because 0.43 km in three minutes is not a slow kilometre and must
 * not read as one beside the full bars. A table under the chart gives every
 * split in words, for anyone who would rather not read bar heights at all.
 */
export function SplitsChart({ splits }: { splits: readonly KmSplit[] }) {
  const styles = useChartStyles();
  const width = useChartWidth();
  const t = useStrings();
  const words = t.cardio.charts;
  const partialKm = (split: KmSplit) => (split.distanceM / 1000).toFixed(2).replace('.', t.numbers.decimal);

  const minutes = splits.map((split) => split.seconds / 60);
  const scale = axisScale(Math.max(0, ...minutes), 6);
  const barWidth = 18;
  const data = splits.map((split, index) => ({
    value: minutes[index],
    label: split.partial ? partialKm(split) : String(split.km),
    frontColor: split.partial ? colors.accent + '66' : colors.accent,
  }));

  return (
    <View style={styles.chartWrap}>
      <View
        accessible
        accessibilityLabel={splits
          .map((split) => words.splitTook(splitName(t, split), splitClock(split.seconds)))
          .join('. ')}
      >
        <BarChart
          data={data}
          width={width}
          height={150}
          barWidth={barWidth}
          spacing={12}
          initialSpacing={8}
          endSpacing={8}
          barBorderTopLeftRadius={4}
          barBorderTopRightRadius={4}
          labelWidth={barWidth + 12}
          maxValue={scale.maxValue}
          stepValue={scale.stepValue}
          noOfSections={scale.noOfSections}
          yAxisLabelWidth={Y_LABEL_WIDTH}
          yAxisColor="transparent"
          yAxisTextStyle={styles.axisLabel}
          xAxisColor={colors.divider}
          xAxisLabelTextStyle={styles.axisLabel}
          rulesType="solid"
          rulesColor={chart.grid}
          showScrollIndicator={false}
          renderTooltip={(_item: unknown, index: number) => (
            <ChartTooltip text={`${splitName(t, splits[index])} · ${splitClock(splits[index].seconds)}`} />
          )}
        />
      </View>
      <Text style={[styles.caption, styles.axisCaption]}>
        {words.splitsCaption}{splits.some((split) => split.partial) ? words.splitsPartialNote : ''}
      </Text>
      <View style={styles.table}>
        {splits.map((split) => (
          <Text key={split.km} style={[styles.caption, styles.tableCell]}>
            {split.partial ? t.format.km(split.distanceM, 2) : words.splitKm(split.km)}
            {'  '}
            <Text style={styles.tableFigure}>{splitClock(split.seconds)}</Text>
          </Text>
        ))}
      </View>
    </View>
  );
}

function splitName(t: Strings, split: KmSplit): string {
  const words = t.cardio.charts;
  return split.partial
    ? words.splitPartial((split.distanceM / 1000).toFixed(2).replace('.', t.numbers.decimal))
    : words.splitKm(split.km);
}
