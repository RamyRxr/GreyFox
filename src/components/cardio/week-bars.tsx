import { Text, View } from 'react-native';

import { formatKm, todayKey, weekdayInitials } from '@/lib';
import { makeStyles, typography } from '@/theme';
import type { DateKey } from '@/types';

interface Props {
  /** The seven dates, in the order the user's week runs. */
  dates: DateKey[];
  /** Metres covered on each date, same order. */
  byDay: number[];
  weekStartsOn: 0 | 1;
}

/**
 * The week as seven bars — which days you moved, and roughly how far.
 *
 * **The shape is the point, not the figures.** A week of cardio is a pattern
 * before it is a number: three short days and a long one reads differently
 * from four even ones, and the total alone cannot tell them apart. That is
 * why the bars are here and the sum sits above them rather than instead.
 *
 * Scaled to the week's own best day, not to a fixed ceiling. A 3 km week and
 * a 30 km week both fill the column, because the question this answers is
 * "which days" rather than "how does this compare to some other week" — the
 * delta chip beside the total answers that one.
 *
 * A day with nothing gets a visible floor rather than nothing at all. An
 * absent bar and a zero-height bar look identical, and the row has to read as
 * seven days either way; the rest day is part of the pattern.
 */
export function CardioWeekBars({ dates, byDay, weekStartsOn }: Props) {
  const styles = useStyles();

  const initials = weekdayInitials(weekStartsOn);
  const best = Math.max(...byDay, 0);
  const today = todayKey();

  return (
    <View style={styles.wrap}>
      {dates.map((date, at) => {
        const metres = byDay[at] ?? 0;
        const isToday = date === today;
        const ahead = date > today;

        return (
          <View key={date} style={styles.column}>
            <View style={styles.track}>
              <View
                style={[
                  styles.bar,
                  /*
                    A floor, so a rest day is still one of seven rather than a
                    gap in the row. Percent rather than points: the track's
                    height is the card's to decide.
                  */
                  { height: best > 0 ? `${Math.max(4, (metres / best) * 100)}%` : '4%' },
                  metres > 0 && styles.barDone,
                  isToday && metres > 0 && styles.barToday,
                ]}
              />
            </View>

            <Text
              style={[
                styles.day,
                isToday && styles.dayToday,
                /* A day that has not happened yet is not a day you skipped. */
                ahead && styles.dayAhead,
              ]}
            >
              {initials[at]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** The week's distance, for the accessible summary a bar chart cannot give. */
export function weekBarsLabel(byDay: number[]): string {
  const moved = byDay.filter((metres) => metres > 0).length;
  const total = byDay.reduce((sum, metres) => sum + metres, 0);
  return `${formatKm(total, 1)} across ${moved} day${moved === 1 ? '' : 's'} this week`;
}

const useStyles = makeStyles((t) => ({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.spacing.xs,
    height: 74,
  },
  column: { flex: 1, alignItems: 'center', gap: 6 },
  /*
    The track is the full height and the bar grows inside it, so every column
    shares one baseline. Bars sized from the row itself would each start
    wherever their own content ended.
  */
  track: {
    flex: 1,
    alignSelf: 'stretch',
    justifyContent: 'flex-end',
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
    overflow: 'hidden',
  },
  bar: {
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.divider,
  },
  barDone: { backgroundColor: t.colors.accent },
  /* Today earns the one colour that means today, not a second accent. */
  barToday: { backgroundColor: t.colors.today },
  day: {
    ...typography.caption,
    fontSize: 11,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  dayToday: { color: t.colors.today, fontWeight: '700' },
  dayAhead: { color: t.colors.textFaint },
}));
