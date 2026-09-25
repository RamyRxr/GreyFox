import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { KindIcon } from './kind-icon';
import { useLiveFigures, useNow } from '@/features/cardio';
import { formatClock, formatKm } from '@/lib';
import type { ActiveRecording } from '@/stores/cardio-recording';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  active: ActiveRecording;
  onPress: () => void;
}

/**
 * The session still running after its window was closed — tap to go back to it.
 *
 * Ticking, so it is visibly alive: a card that says "in progress" over a
 * frozen clock reads as a session that has stopped.
 */
export function InProgressCard({ active, onPress }: Props) {
  const styles = useStyles();
  const running = active.clock.runningSince !== null;
  const now = useNow(running);
  const figures = useLiveFigures(active, now);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${active.typeName}, ${running ? 'in progress' : 'paused'}. Open the session.`}
    >
      <View style={styles.disc}>
        <KindIcon kind={active.kind} size={20} color={colors.onAccent} weight="bold" />
      </View>
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>{active.typeName}</Text>
          <View style={[styles.badge, !running && styles.badgePaused]}>
            <Text style={[styles.badgeText, !running && styles.badgeTextPaused]}>
              {running ? 'In progress' : 'Paused'}
            </Text>
          </View>
        </View>
        <Text style={styles.figures}>
          {`${formatClock(figures.movingSeconds)} · ${formatKm(figures.distanceM)}`}
        </Text>
      </View>
      <CaretRightIcon size={15} color={colors.textSecondary} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '66',
  },
  pressed: { opacity: 0.75 },
  disc: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  text: { flex: 1, minWidth: 0, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  title: { ...typography.row, fontWeight: '600', color: t.colors.text, flexShrink: 1 },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accent,
  },
  badgePaused: { backgroundColor: t.colors.goldMuted },
  badgeText: { fontSize: 10.5, fontWeight: '700', color: t.colors.onAccent, letterSpacing: 0.3 },
  badgeTextPaused: { color: t.colors.gold },
  figures: {
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
}));
