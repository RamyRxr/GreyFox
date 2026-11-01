import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useStrings, type Strings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';
import type { MeasurementKind, WorkoutSet } from '@/types';

interface MarkProps {
  tone: 'gold' | 'plain';
  icon: ReactNode;
  label: string;
  set: WorkoutSet | null;
  basis: MeasurementKind;
  detail: string;
}

/**
 * One of the two records at the top.
 *
 * The figure is the largest thing on the panel and the caption under it says
 * what produced it, because "77.5 kg" is only a target if you also know it was
 * a six-rep set rather than a single.
 */
export function MarkPanel({ tone, icon, label, set, basis, detail }: MarkProps) {
  const styles = useStyles();
  const t = useStrings();

  const gold = tone === 'gold';
  return (
    <View style={[styles.mark, gold && styles.markGold]}>
      <View style={styles.markHead}>
        {icon}
        <Text style={styles.markLabel}>{label.toUpperCase()}</Text>
      </View>
      <Text style={[styles.markValue, gold && { color: colors.gold }]}>
        {set ? measure(set, basis, t) : '—'}
      </Text>
      {/*
        Two lines at most: every English caption fits on one, and a French
        one ("3 séries · la semaine dernière") wraps rather than being cut.
      */}
      <Text style={styles.markDetail} numberOfLines={2}>{detail}</Text>
    </View>
  );
}


/** How one set reads as a headline figure, in the language `t` is. */
export function measure(set: WorkoutSet, basis: MeasurementKind, t: Strings): string {
  if (basis === 'bodyweight') return t.workout.repsShort(set.reps);
  return `${basis === 'bodyweight_plus' ? '+' : ''}${t.format.kg(set.weightKg)}`;
}

const useStyles = makeStyles((t) => ({
  mark: {
    flex: 1,
    gap: 2,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    paddingVertical: t.spacing.lg,
    paddingHorizontal: t.spacing.lg,
  },
  markGold: { backgroundColor: t.colors.goldMuted },
  markHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  markLabel: { ...typography.cardLabel, letterSpacing: 1.2, color: t.colors.textMuted },
  markValue: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  markDetail: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
}));
