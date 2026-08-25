import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

export interface SessionBars {
  /** 'YYYY-MM-DD'. */
  date: string;
  sets: { reps: number; weightKg: number }[];
}

interface Props {
  sessions: SessionBars[];
  /** Height of the tallest bar, in px. */
  height?: number;
}

const BAR_WIDTH = 15;
const BAR_GAP = 4;
const GROUP_GAP = 18;

/**
 * Every set you have ever done of one exercise.
 *
 * A line chart could only show one number per session — usually the top set —
 * which throws away the shape of the session. `12×25, 12×25, 10×30` and
 * `10×30, 12×25, 12×25` are different workouts and a line draws them
 * identically.
 *
 * So: one bar per set, height by weight, grouped by session. Reps sit above
 * each bar and the date under each group, which makes the whole history
 * readable without a legend or a tooltip.
 *
 * Drawn with plain views rather than a chart library. The library has no
 * grouped-bar-with-per-bar-labels mode, and — more practically — it renders
 * its own horizontal ScrollView, which fights the page's vertical one. One
 * deliberate horizontal ScrollView here is the only nested scroll on the
 * screen, and horizontal inside vertical does not conflict.
 */
export function SetHistoryChart({ sessions, height = 130 }: Props) {
  const allWeights = sessions.flatMap((session) =>
    session.sets.map((set) => set.weightKg),
  );
  // A ceiling slightly above the best set keeps the tallest bar off the
  // reps label sitting above it.
  const peak = Math.max(...allWeights, 1) * 1.12;
  const best = Math.max(...allWeights, 0);

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.track}
        // Newest sessions are on the right, so that is where to start.
        ref={(node) => node?.scrollToEnd({ animated: false })}
      >
        {sessions.map((session) => (
          <View key={session.date} style={styles.group}>
            <View style={[styles.bars, { height }]}>
              {session.sets.map((set, index) => {
                const isBest = set.weightKg === best && best > 0;
                return (
                  <View key={index} style={styles.barColumn}>
                    <Text style={styles.reps}>{set.reps}</Text>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: Math.max(4, (set.weightKg / peak) * height),
                          backgroundColor: isBest ? colors.gold : colors.accent,
                        },
                      ]}
                    />
                  </View>
                );
              })}
            </View>

            <View style={styles.axisTick} />
            <Text style={styles.date}>{formatTick(session.date)}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.axisLabel}>Swipe for earlier sessions · reps above each bar</Text>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.gold }]} />
          <Text style={styles.axisLabel}>best</Text>
        </View>
      </View>
    </View>
  );
}

/** 'YYYY-MM-DD' -> '22/08/26', the form the axis labels use. */
function formatTick(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year.slice(2)}`;
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  track: { paddingHorizontal: spacing.lg, gap: GROUP_GAP, alignItems: 'flex-end' },
  group: { alignItems: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: BAR_GAP },
  barColumn: { alignItems: 'center', gap: 3 },
  reps: {
    ...typography.caption,
    fontSize: 9.5,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  bar: { width: BAR_WIDTH, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  // The rule under each group, standing in for an x axis.
  axisTick: {
    height: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.divider,
    marginTop: 5,
    marginBottom: 5,
  },
  date: {
    ...typography.caption,
    fontSize: 9,
    color: colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 7, height: 7, borderRadius: 2 },
  axisLabel: { ...typography.caption, fontSize: 9.5, color: colors.textFaint },
});
