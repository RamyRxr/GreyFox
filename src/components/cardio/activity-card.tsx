import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { formatDayLabel, formatDuration, formatKm, type ActivityStats } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioType } from '@/types';

interface Props {
  type: CardioType;
  stats: ActivityStats;
  onOpen: () => void;
}

/**
 * One activity on the Cardio tab: its average distance in the circle, when it
 * was last done, and its bests.
 *
 * An activity never done says so and shows "—" in every figure. A zero would
 * be a measurement — "your best run was 0 km" — of something that has not
 * happened.
 */
export function ActivityCard({ type, stats, onOpen }: Props) {
  const styles = useStyles();
  const none = stats.sessions === 0;

  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${type.name}. ${none ? 'No sessions yet' : `${stats.sessions} sessions`}. Open the activity.`}
    >
      <View style={styles.circle}>
        <Text style={styles.circleValue} numberOfLines={1} adjustsFontSizeToFit>
          {stats.averageDistanceM === null ? '—' : (stats.averageDistanceM / 1000).toFixed(1)}
        </Text>
        <Text style={styles.circleUnit}>avg km</Text>
      </View>

      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>{type.name}</Text>
        {none ? (
          <Text style={styles.line}>No sessions yet</Text>
        ) : (
          <>
            <Line label="Last session" value={stats.lastSessionDate ? formatDayLabel(stats.lastSessionDate) : '—'} />
            <Line
              label="Best duration"
              value={stats.bestDurationSeconds === null ? '—' : formatDuration(stats.bestDurationSeconds)}
            />
            <Line label="Best distance" value={stats.bestDistanceM === null ? '—' : formatKm(stats.bestDistanceM)} />
          </>
        )}
      </View>

      <CaretRightIcon size={15} color={colors.textFaint} />
    </Pressable>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <Text style={styles.line} numberOfLines={1}>
      {label} · <Text style={styles.lineValue}>{value}</Text>
    </Text>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  pressed: { opacity: 0.75 },
  circle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1.5,
    borderColor: t.colors.accent,
  },
  circleValue: {
    fontSize: 17,
    fontWeight: '700',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  circleUnit: { ...typography.caption, fontSize: 9, color: t.colors.textMuted, marginTop: -2 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { ...typography.row, fontSize: 15, fontWeight: '600', color: t.colors.text, marginBottom: 2 },
  line: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  lineValue: { color: t.colors.textSecondary, fontVariant: ['tabular-nums'] },
}));
