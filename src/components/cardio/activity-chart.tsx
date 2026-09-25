import { useWindowDimensions, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { PeriodNav } from '../layout/period-nav';
import { axisScale, ChartTooltip, useChartStyles, Y_LABEL_WIDTH } from './chart-kit';
import type { ActivityView } from './window-stack';
import { useSettings } from '@/features/settings';
import {
  distanceByDay, distanceByMonth, formatDayLabel, periodDates, periodLabel, weekdayInitials,
  type SessionLike,
} from '@/lib';
import { chart } from '@/theme/tokens';
import { colors } from '@/theme';

const VIEWS = ['week', 'month', 'year'] as const;
const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface Props {
  sessions: readonly SessionLike[];
  typeId: string;
  view: ActivityView;
  onChangeView: (view: ActivityView) => void;
}

/**
 * Distance per day for one activity — a week of days, a month of days, or a
 * year of months — with arrows back through history.
 *
 * Every day of the period has a slot, including the ones without a session,
 * which are simply empty: a gap in the week is information, and closing it
 * up would make three runs in seven days look like three in three.
 */
export function ActivityChart({ sessions, typeId, view, onChangeView }: Props) {
  const styles = useChartStyles();
  const settings = useSettings();
  const { width } = useWindowDimensions();

  const dates = periodDates(view.period, view.offset, settings.startOfWeek);
  const year = Number(dates[0].slice(0, 4));
  const metres = view.period === 'year'
    ? distanceByMonth(sessions, typeId, year)
    : distanceByDay(sessions, typeId, dates);
  const km = metres.map((value) => value / 1000);

  const initials = weekdayInitials(settings.startOfWeek);
  const labelFor = (index: number): string => {
    if (view.period === 'week') return initials[index];
    if (view.period === 'year') return MONTH_INITIALS[index];
    const day = index + 1;
    return day === 1 || day % 5 === 0 ? String(day) : '';
  };
  const nameFor = (index: number): string => (view.period === 'year'
    ? MONTH_NAMES[index]
    : formatDayLabel(dates[index]));

  /* Bars sized to fill the width: seven fat ones for a week, thirty thin ones for a month. */
  const plotWidth = Math.max(200, width - 2 * 16 - 2 * 14 - Y_LABEL_WIDTH - 24);
  const slot = plotWidth / km.length;
  const barWidth = Math.max(4, Math.min(22, slot * 0.6));
  const spacing = Math.max(2, slot - barWidth);

  const scale = axisScale(Math.max(0, ...km));
  const total = km.reduce((sum, value) => sum + value, 0);

  return (
    <View style={styles.wrapGap}>
      <PeriodNav
        views={VIEWS}
        period={view.period}
        onPeriodChange={(period) => onChangeView({ ...view, period: period === 'day' ? 'week' : period, offset: 0 })}
        label={periodLabel(view.period, dates)}
        onStep={(direction) => onChangeView({ ...view, offset: view.offset + direction })}
        canGoForward={view.offset < 0}
        onNow={() => onChangeView({ ...view, offset: 0 })}
        atNow={view.offset === 0}
      />
      <View
        style={styles.chartWrap}
        accessible
        accessibilityLabel={`${total.toFixed(1)} km in ${periodLabel(view.period, dates)}.`}
      >
        <BarChart
          data={km.map((value, index) => ({ value, label: labelFor(index), frontColor: colors.accent }))}
          width={plotWidth}
          height={140}
          disableScroll
          barWidth={barWidth}
          spacing={spacing}
          initialSpacing={spacing / 2}
          endSpacing={0}
          barBorderTopLeftRadius={Math.min(4, barWidth / 2)}
          barBorderTopRightRadius={Math.min(4, barWidth / 2)}
          labelWidth={Math.max(slot, 18)}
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
          renderTooltip={(item: { value: number }, index: number) => (
            <ChartTooltip text={`${nameFor(index)} · ${item.value.toFixed(1)} km`} />
          )}
        />
      </View>
    </View>
  );
}
