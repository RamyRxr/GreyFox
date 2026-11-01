import { useEffect, useId, useState } from 'react';
import { type LayoutChangeEvent, Text, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { chartFocus, useChartFocus } from '../charts/chart-focus';
import {
  AXIS_W, ChartReading, LABEL_H, PAD_RIGHT, PAD_TOP, ReadingRow, YAxis,
} from '../charts/chart-parts';
import { PeriodNav } from '../layout/period-nav';
import { axisScale } from './chart-kit';
import type { ActivityView } from './window-stack';
import { useSettings } from '@/features/settings';
import { useStrings } from '@/i18n';
import {
  periodDates, periodLabel, totalsByDay, totalsByMonth, type PeriodSlot, type SessionLike,
} from '@/lib';
import type { DateKey } from '@/types';
import { colors, makeStyles, typography } from '@/theme';

const VIEWS = ['week', 'month', 'year'] as const;

const HEIGHT = 150;
const TOOLTIP_W = 150;
/** Four steps up the axis at most — enough to read a value off, few enough to stay quiet. */
const MAX_SECTIONS = 4;
/**
 * How far a tap may land from a bar and still read it. A month's bars are
 * about nine points apart, a quarter of a fingertip; a tap on an empty day
 * reads the nearest day that has something within reach instead of nothing.
 */
const TAP_REACH = 20;

interface Props {
  sessions: readonly SessionLike[];
  typeId: string;
  view: ActivityView;
  onChangeView: (view: ActivityView) => void;
}

/**
 * One activity's distance: seven days of a week, the days of a month, or the
 * twelve months of a year — with arrows back through history.
 *
 * **Built from the Graphs chart's pieces, not a third chart style.** The same
 * gutter with its numbers, the same quiet rules and y-axis line, the same
 * labels under the baseline, the same card for a reading, and the same
 * app-wide focus (`chart-focus`): a tap on a bar opens its date, distance and
 * time, and a touch anywhere else puts it away.
 *
 * Every slot of the period is drawn, including the empty ones: a gap in the
 * week is information, and closing it up would make three runs in seven days
 * look like three in three.
 */
export function ActivityChart({ sessions, typeId, view, onChangeView }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.chart;
  const settings = useSettings();

  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState<number | null>(null);

  const chartId = useId();
  const focused = useChartFocus(chartId);
  useEffect(() => () => chartFocus.release(chartId), [chartId]);

  const dates = periodDates(view.period, view.offset, settings.startOfWeek);
  const year = Number(dates[0].slice(0, 4));
  const slots: PeriodSlot[] = view.period === 'year'
    ? totalsByMonth(sessions, typeId, year)
    : totalsByDay(sessions, typeId, dates);
  const count = slots.length;

  /*
    Open only while this chart still holds the app's focus, and only on a slot
    that has something in it — combined here, during render, as the Graphs
    chart does, so a reading that should be gone is never drawn for a frame.
  */
  const active = focused && touched !== null && touched < count && slots[touched].sessions > 0
    ? touched
    : null;

  const km = slots.map((slot) => slot.distanceM / 1000);
  const scale = axisScale(Math.max(0, ...km), MAX_SECTIONS);
  const ticks = Array.from(
    { length: scale.noOfSections + 1 },
    (_, index) => scale.stepValue * (scale.noOfSections - index),
  );

  const plotW = Math.max(0, width - AXIS_W - PAD_RIGHT);
  const slotW = count > 0 ? plotW / count : 0;
  const barW = Math.max(3, Math.min(22, slotW * 0.62));
  const xCentre = (index: number) => AXIS_W + slotW * (index + 0.5);
  const yAt = (value: number) => {
    const usable = HEIGHT - PAD_TOP;
    const ratio = scale.maxValue > 0 ? Math.min(Math.max(value / scale.maxValue, 0), 1) : 0;
    return PAD_TOP + usable - ratio * usable;
  };
  const baseY = yAt(0);

  /** The first of a year view's month, for its names. */
  const monthOf = (index: number): DateKey => `${year}-${String(index + 1).padStart(2, '0')}-01`;
  const labelFor = (index: number): string => {
    if (view.period === 'year') return t.dates.monthShort(monthOf(index));
    if (view.period === 'week') return words.weekday(dates[index]);
    const day = index + 1;
    return day === 1 || day % 5 === 0 ? String(day) : '';
  };
  const nameFor = (index: number): string => (view.period === 'year'
    ? t.dates.monthYear(monthOf(index))
    : t.dates.dayLabel(dates[index]));
  const heading = periodLabel(view.period, dates, t.dates);

  const indexFor = (locationX: number): number | null => {
    if (slotW <= 0) return null;
    const index = Math.floor((locationX - AXIS_W) / slotW);
    return index >= 0 && index < count ? index : null;
  };
  /** The slot a tap means: the one under it if it has something, else the nearest that does, within reach. */
  const slotFor = (locationX: number): number | null => {
    const under = indexFor(locationX);
    if (under !== null && slots[under].sessions > 0) return under;
    let best: number | null = null;
    slots.forEach((slot, index) => {
      if (slot.sessions === 0) return;
      const distance = Math.abs(xCentre(index) - locationX);
      if (distance > TAP_REACH) return;
      if (best === null || distance < Math.abs(xCentre(best) - locationX)) best = index;
    });
    return best;
  };
  const take = (locationX: number) => {
    const index = slotFor(locationX);
    if (index === null) {
      chartFocus.release(chartId);
      return;
    }
    chartFocus.claim(chartId);
    setTouched(index);
  };

  const total = km.reduce((sum, value) => sum + value, 0);
  const totalM = slots.reduce((sum, slot) => sum + slot.distanceM, 0);

  return (
    <View style={styles.wrap}>
      <PeriodNav
        views={VIEWS}
        period={view.period}
        onPeriodChange={(period) => onChangeView({ ...view, period: period === 'day' ? 'week' : period, offset: 0 })}
        label={heading}
        onStep={(direction) => onChangeView({ ...view, offset: view.offset + direction })}
        canGoForward={view.offset < 0}
        onNow={() => onChangeView({ ...view, offset: 0 })}
        atNow={view.offset === 0}
      />

      <View style={styles.card}>
        <View
          style={{ height: HEIGHT + LABEL_H }}
          onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(event) => take(event.nativeEvent.locationX)}
          accessibilityRole="image"
          accessibilityLabel={words.summary(t.format.km(totalM, 1), heading)}
        >
          {width > 0 ? (
            <Svg width={width} height={HEIGHT + LABEL_H}>
              <YAxis ticks={ticks} yAt={yAt} width={width} />

              {/* One bar per slot, rounded where it ends and square on the baseline. */}
              {km.map((value, index) => {
                if (value <= 0) return null;
                const top = yAt(value);
                const left = xCentre(index) - barW / 2;
                const r = Math.min(barW / 2, 4, baseY - top);
                return (
                  <Path
                    key={`bar-${index}`}
                    d={`M ${left} ${baseY} L ${left} ${top + r} Q ${left} ${top} ${left + r} ${top}`
                      + ` L ${left + barW - r} ${top} Q ${left + barW} ${top} ${left + barW} ${top + r}`
                      + ` L ${left + barW} ${baseY} Z`}
                    fill={active === index ? colors.accentBright : colors.accent}
                    opacity={active === null || active === index ? 1 : 0.45}
                  />
                );
              })}

              {/* The x axis, under the baseline. */}
              {slots.map((_, index) => {
                const label = labelFor(index);
                return label ? (
                  <SvgText
                    key={`label-${index}`}
                    x={xCentre(index)}
                    y={HEIGHT + 14}
                    fill={active === index ? colors.text : colors.textFaint}
                    fontSize={11}
                    fontWeight={active === index ? '700' : '400'}
                    textAnchor="middle"
                  >
                    {label}
                  </SvgText>
                ) : null;
              })}
            </Svg>
          ) : null}

          {active !== null && width > 0 ? (
            <ChartReading title={nameFor(active)} x={xCentre(active)} chartWidth={width} width={TOOLTIP_W}>
              <ReadingRow label={t.cardio.figures.distance} value={t.format.km(slots[active].distanceM)} />
              <ReadingRow
                label={t.cardio.figures.duration}
                value={t.format.duration(slots[active].durationSeconds)}
              />
              {slots[active].sessions > 1 ? (
                <ReadingRow label={t.cardio.figures.sessions} value={String(slots[active].sessions)} />
              ) : null}
            </ChartReading>
          ) : null}
        </View>

        <Text style={styles.caption}>
          {total > 0 ? (view.period === 'year' ? words.perMonth : words.perDay) : words.empty}
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  card: {
    paddingTop: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    paddingBottom: t.spacing.sm,
    gap: t.spacing.xs,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  caption: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    paddingLeft: AXIS_W,
  },
}));
