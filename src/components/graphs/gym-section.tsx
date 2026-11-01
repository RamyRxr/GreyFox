import { Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { BarbellIcon } from 'phosphor-react-native';

import { Card, CardLabel } from '../layout/card';
import { PeriodNav } from '../layout/period-nav';
import { SectionDivider } from '../layout/section-divider';
import { StatRow, StatTile } from '../layout/stat-tile';
import { EmptyState } from '../ui/empty-state';
import { axisFor, LegendSwatch, useGraphStyles, type SectionProps } from './graph-parts';
import { useStrings } from '@/i18n';
import { chart, colors } from '@/theme';

export function GymSection({
  data, view, offset, onView, onStep, onNow, onOpenDay,
}: SectionProps & { onOpenDay: (index: number) => void }) {
  const styles = useGraphStyles();
  const t = useStrings();
  const words = t.graphs.gym;

  const { labels, barWidth, barSpacing } = axisFor(data.timeBuckets);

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
    frontColor: day.exercises === 0 ? colors.inset : colors.todayFill,
  }));

  // Counted over the period's dates, not added up from the bars — see
  // `gymTotals` for what adding up the bars used to report.
  const {
    minutes: totalMinutes, exercises: totalExercises, kg: totalKg, sessions: gymSessions,
  } = data.gymTotals;

  const peakMinutes = Math.max(...hourBars.map((bar) => bar.value), 1);
  // Rounded up to a clean multiple of ten, capped at a sensible ceiling so the
  // gridlines stay 0, 20, 40 … rather than arbitrary numbers.
  const maxMinutes = Math.max(20, Math.ceil(peakMinutes / 20) * 20);
  const isDay = view === 'day';

  return (
    <>
      <SectionDivider
        label={words.title}
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={t.format.minutes(totalMinutes)}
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
        <CardLabel>{words.timeAtGym}</CardLabel>
        {isDay || totalMinutes === 0 ? (
          <EmptyState
            title={isDay ? words.trained(t.format.minutes(totalMinutes)) : words.noSessions}
            hint={isDay ? t.graphs.switchToWeek : t.graphs.logWorkout}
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
                      {t.format.minutes(item.value)}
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
              <LegendSwatch color={colors.accent} label={words.planned} />
              <LegendSwatch color={colors.neutral700} label={words.extra} />
              <Text style={styles.legendLabel}>{words.tapBar}</Text>
            </View>
          </>
        )}
      </Card>

      <Card>
        <CardLabel>{words.exercisesDone}</CardLabel>
        {isDay || totalExercises === 0 ? (
          <EmptyState
            title={isDay ? words.exercises(totalExercises) : words.nothingLogged}
            hint={isDay ? t.graphs.switchToWeek : t.graphs.logWorkout}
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
                  <Text style={styles.barTooltipText}>{words.done(item.value)}</Text>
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
        <StatTile value={t.format.minutes(totalMinutes)} label={words.timeTrained} accent />
        <StatTile value={String(gymSessions)} label={words.sessions(gymSessions)} />
        <StatTile value={t.format.kg(totalKg)} label={words.volume} />
      </StatRow>
    </>
  );
}
