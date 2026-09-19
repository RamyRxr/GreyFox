import { StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CheckCircleIcon, ClockIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { formatKg } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { WorkoutSession } from '@/types';

interface Props {
  session: WorkoutSession;
  /** Its place in the day, when a day holds more than one. */
  index: number;
  total: number;
}

/**
 * A workout that is already done, on the day it was done.
 *
 * **The page used to go back to empty the moment you pressed Finish.** The
 * rows were written and nothing read them back, so finishing looked
 * identical to throwing the session away — and the one screen that should
 * be able to answer "what did I already do today" answered "nothing
 * planned yet".
 *
 * It reads rather than links. The numbers are the ones worth seeing without
 * going anywhere: how long it took, how much was moved, and what was in it.
 * The exercise's own page still holds every set.
 */
export function FinishedSessionCard({ session, index, total }: Props) {
  const sets = session.entries.reduce((count, entry) => count + entry.sets.length, 0);
  const volume = session.entries.reduce(
    (sum, entry) => sum + entry.sets.reduce((s, set) => s + set.reps * set.weightKg, 0),
    0,
  );

  return (
    <Card>
      <View style={styles.head}>
        <CheckCircleIcon size={17} color={colors.accent} weight="fill" />
        <View style={styles.headText}>
          <Text style={styles.title} numberOfLines={1}>
            {session.templateName ?? 'Workout'}
          </Text>
          {/* Only worth numbering once there is more than one to tell apart. */}
          <Text style={styles.sub}>
            {total > 1 ? `Session ${index + 1} of ${total} · ` : ''}
            {session.entries.length} exercise{session.entries.length === 1 ? '' : 's'}
            {' · '}{sets} set{sets === 1 ? '' : 's'}
          </Text>
        </View>
      </View>

      <View style={styles.stats}>
        <Stat icon={<ClockIcon size={13} color={colors.textSecondary} />} value={`${session.minutes} min`} />
        <Stat icon={<BarbellIcon size={13} color={colors.gold} />} value={formatKg(volume)} />
      </View>

      <View style={styles.list}>
        {session.entries.map((entry) => (
          <View key={entry.exerciseId} style={styles.row}>
            <Text style={styles.name} numberOfLines={1}>{entry.name}</Text>
            <Text style={styles.count}>
              {entry.sets.length} × {topOf(entry.sets)}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** The heaviest set of the lot, or the rep count when nothing was loaded. */
function topOf(sets: { reps: number; weightKg: number }[]): string {
  if (sets.length === 0) return '—';
  const heaviest = sets.reduce((best, set) => (set.weightKg > best.weightKg ? set : best));
  return heaviest.weightKg > 0 ? formatKg(heaviest.weightKg) : `${heaviest.reps} reps`;
}

function Stat({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <View style={styles.stat}>
      {icon}
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  headText: { flex: 1, gap: 2 },
  title: { ...typography.row, fontWeight: '600', color: colors.text },
  sub: { ...typography.caption, fontSize: 12, color: colors.textMuted },
  stats: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.inset,
  },
  statValue: {
    ...typography.label,
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  list: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 5 },
  name: { flex: 1, ...typography.caption, color: colors.textSecondary },
  count: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
