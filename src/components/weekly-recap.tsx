import { StyleSheet, Text, View } from 'react-native';
import { XIcon } from 'phosphor-react-native';
import { Pressable } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

export interface RecapStat {
  label: string;
  value: string;
}

interface Props {
  title: string;
  stats: RecapStat[];
  onDismiss: () => void;
}

/**
 * Last week, handed to you.
 *
 * Home already holds all of this, but only if you go and look. Surfacing it
 * once, on the screen you open anyway, turns the data from something you have
 * to dig for into something the app volunteers.
 *
 * Dismissible, and it stays dismissed — a recap that reappears is nagging.
 */
export function WeeklyRecap({ title, stats, onDismiss }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.kicker}>LAST WEEK</Text>
        <Pressable
          onPress={onDismiss}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Dismiss recap"
        >
          <XIcon size={14} color={colors.textFaint} />
        </Pressable>
      </View>

      <Text style={styles.title}>{title}</Text>

      <View style={styles.stats}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.stat}>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { ...typography.kicker, color: colors.gold },
  title: { ...typography.row, color: colors.text },
  stats: { flexDirection: 'row', gap: spacing.lg, marginTop: 2 },
  stat: { gap: 1 },
  statValue: {
    ...typography.statValue,
    fontSize: 16,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { ...typography.caption, fontSize: 10, color: colors.textMuted },
});
