import { Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { SneakerMoveIcon } from 'phosphor-react-native';

import { Card, CardLabel } from '../layout/card';
import { PeriodNav } from '../layout/period-nav';
import { SectionDivider } from '../layout/section-divider';
import { StatRow, StatTile } from '../layout/stat-tile';
import { DeltaChip } from '../ui/delta-chip';
import { EmptyState } from '../ui/empty-state';
import { axisFor, unitFor, useGraphStyles, type SectionProps } from './graph-parts';
import { formatPace, paceSecondsPerKm } from '@/lib';
import { chart, colors } from '@/theme';

export function CardioSection({
  data, view, offset, sessions, onView, onStep, onNow, onOpenDay,
}: SectionProps & {
  sessions: { durationSeconds: number; distanceM: number }[];
  onOpenDay: (index: number) => void;
}) {
  const styles = useGraphStyles();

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
