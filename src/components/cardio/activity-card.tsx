import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { KindIcon } from './kind-icon';
import { useStrings } from '@/i18n';
import type { ActivityStats } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioType } from '@/types';

interface Props {
  type: CardioType;
  stats: ActivityStats;
  onOpen: () => void;
}

/**
 * One activity on the Cardio tab: its icon, its average distance beside the
 * name, when it was last done, and its bests.
 *
 * An activity never done says so and shows "—" in every figure. A zero would
 * be a measurement — "your best run was 0 km" — of something that has not
 * happened.
 */
export function ActivityCard({ type, stats, onOpen }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.activityCard;
  const none = stats.sessions === 0;

  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={words.open(
        type.name,
        none ? t.cardio.noSessionsYet : t.cardio.sessionCount(stats.sessions),
      )}
    >
      <View style={styles.circle}>
        <KindIcon kind={type.kind} size={24} color={colors.accent} />
      </View>

      <View style={styles.text}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{type.name}</Text>
          {stats.averageDistanceM === null ? null : (
            <Text style={styles.average} numberOfLines={1}>
              {words.average(t.format.km(stats.averageDistanceM, 1))}
            </Text>
          )}
        </View>
        {none ? (
          <Text style={styles.line}>{t.cardio.noSessionsYet}</Text>
        ) : (
          <>
            <Line
              label={words.lastSession}
              value={stats.lastSessionDate ? t.dates.dayLabel(stats.lastSessionDate) : '—'}
            />
            <Line
              label={words.bestDuration}
              value={stats.bestDurationSeconds === null ? '—' : t.format.duration(stats.bestDurationSeconds)}
            />
            <Line
              label={words.bestDistance}
              value={stats.bestDistanceM === null ? '—' : t.format.km(stats.bestDistanceM)}
            />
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
  text: { flex: 1, minWidth: 0, gap: 2 },
  /* Baseline-aligned, so the small average reads as a note on the name. */
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm, marginBottom: 2 },
  name: { ...typography.row, fontSize: 15, fontWeight: '600', color: t.colors.text, flexShrink: 1 },
  average: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  line: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  lineValue: { color: t.colors.textSecondary, fontVariant: ['tabular-nums'] },
}));
