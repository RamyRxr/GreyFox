import { Text, View , Pressable } from 'react-native';
import { XIcon } from 'phosphor-react-native';

import { colors, makeStyles, typography } from '@/theme';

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
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    padding: t.spacing.lg,
    gap: t.spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { ...typography.kicker, color: t.colors.gold },
  title: { ...typography.row, color: t.colors.text },
  stats: { flexDirection: 'row', gap: t.spacing.lg, marginTop: 2 },
  stat: { gap: 1 },
  statValue: {
    ...typography.statValue,
    fontSize: 16,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
}));
