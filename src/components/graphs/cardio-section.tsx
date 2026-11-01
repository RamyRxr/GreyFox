import { Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { SneakerMoveIcon } from 'phosphor-react-native';

import { Card, CardLabel } from '../layout/card';
import { PeriodNav } from '../layout/period-nav';
import { SectionDivider } from '../layout/section-divider';
import { StatRow, StatTile } from '../layout/stat-tile';
import { DeltaChip } from '../ui/delta-chip';
import { EmptyState } from '../ui/empty-state';
import { axisFor, useGraphStyles, type SectionProps } from './graph-parts';
import { useStrings } from '@/i18n';
import { paceSecondsPerKm } from '@/lib';
import { chart, colors } from '@/theme';

export function CardioSection({
  data, view, offset, onView, onStep, onNow, onOpenDay,
}: SectionProps & { onOpenDay: (index: number) => void }) {
  const styles = useGraphStyles();
  const t = useStrings();
  const words = t.graphs.cardio;

  const { labels, barWidth, barSpacing } = axisFor(data.timeBuckets);

  const bars = data.cardioKm.map((km, index) => ({
    value: km,
    label: labels[index],
    frontColor: km > 0 ? colors.accent : colors.inset,
  }));
  // Counted over the period's dates, not added up from the bars. The pace is
  // this period's sessions only: it used to be every session ever recorded,
  // so it read the same whichever week you were looking at.
  const { km: total, activeDays, seconds, meters } = data.cardioTotals;
  const avgPace = paceSecondsPerKm(seconds, meters);

  const peak = Math.max(...data.cardioKm, 1);
  const maxValue = Math.max(2, Math.ceil(peak / 2) * 2);

  return (
    <>
      <SectionDivider
        label={words.title}
        icon={<SneakerMoveIcon size={13} color={colors.textSecondary} />}
        value={words.km(total)}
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
          {words.distance}
        </CardLabel>
        {total === 0 ? (
          <EmptyState title={words.nothingHere} hint={words.record} />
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
                    {words.km(item.value)}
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
        <StatTile value={t.graphs.fixed(total, 1)} label={words.kmTotal} accent />
        <StatTile value={String(activeDays)} label={words.activeDays(activeDays)} />
        <StatTile value={t.format.pace(avgPace)} label={words.avgPace} />
      </StatRow>
    </>
  );
}
