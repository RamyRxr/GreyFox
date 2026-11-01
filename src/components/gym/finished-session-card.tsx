import { Text, View } from 'react-native';
import { BarbellIcon, CheckCircleIcon, ClockIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { useBasisResolver, useLoadResolver, useSessionVolume } from '@/features/gym';
import { useWeightOn } from '@/features/body';
import { useStrings, type Strings } from '@/i18n';
import { countSets } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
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
  const styles = useStyles();
  const t = useStrings();
  const words = t.workout;

  /*
    The weight in force on the day this session happened, not today's. A
    card for last Tuesday must not change because you stepped on the scales
    this morning — see `weightOn`.
  */
  const bodyweight = useWeightOn(session.date);
  const load = useLoadResolver();
  const basisOf = useBasisResolver();
  const volumeOf = useSessionVolume();

  // Sets, not rows: a set dropped into a second weight is still one set.
  const sets = session.entries.reduce((count, entry) => count + countSets(entry.sets), 0);

  /*
    Volume through the shared rule, not `reps × weightKg`.

    Computing it here by hand was wrong for exactly the exercises the body
    weight exists for: a pull-up logs no weight, so multiplying by
    `weightKg` scored a whole session of them as nothing moved.
  */
  const volume = volumeOf(session);

  /** True when a bodyweight movement here had no weight to be scored against. */
  const unweighed = bodyweight === 0 && session.entries.some((entry) => {
    const basis = basisOf(entry.exerciseId);
    return basis === 'bodyweight' || basis === 'bodyweight_plus';
  });

  return (
    <Card>
      <View style={styles.head}>
        <CheckCircleIcon size={17} color={colors.accent} weight="fill" />
        <View style={styles.headText}>
          <Text style={styles.title} numberOfLines={1}>
            {session.templateName ?? words.untitled}
          </Text>
          {/* Only worth numbering once there is more than one to tell apart. */}
          <Text style={styles.sub}>
            {[
              total > 1 ? words.finished.sessionOf(index + 1, total) : null,
              words.exercises(session.entries.length),
              words.sets(sets),
            ].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      <View style={styles.stats}>
        <Stat icon={<ClockIcon size={13} color={colors.textSecondary} />} value={`${session.minutes} min`} />
        <Stat icon={<BarbellIcon size={13} color={colors.gold} />} value={t.format.kg(volume)} />
      </View>

      {/*
        Says why the total looks light rather than leaving you to wonder.
        A bodyweight set moves you, and with nothing recorded there is no
        honest number to multiply by.
      */}
      {unweighed ? (
        <Text style={styles.unweighed}>{words.finished.unweighed}</Text>
      ) : null}

      <View style={styles.list}>
        {session.entries.map((entry) => (
          <View key={entry.exerciseId} style={styles.row}>
            <Text style={styles.name} numberOfLines={1}>{entry.name}</Text>
            <Text style={styles.count}>
              {countSets(entry.sets)} × {topOf(
                entry.sets,
                (set) => load(entry.exerciseId, session.date, set),
                t,
              )}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/**
 * The heaviest set of the lot, by what it actually moved.
 *
 * **Ranked and printed through the resolved load, not through `weightKg`.**
 * The stored number is zero for a pull-up and the belt alone for a weighted
 * dip, so this used to pick whichever row came first among a session of equal
 * zeroes and then report it as a rep count. Falling back to reps is still
 * right when there is no body weight on record — that is a real "we cannot
 * say", not a bodyweight exercise being scored as nothing.
 */
function topOf(
  sets: { reps: number; weightKg: number }[],
  loadOf: (set: { reps: number; weightKg: number }) => number,
  t: Strings,
): string {
  if (sets.length === 0) return '—';
  const heaviest = sets.reduce((best, set) => (loadOf(set) > loadOf(best) ? set : best));
  const kg = loadOf(heaviest);
  return kg > 0 ? t.format.kg(kg) : t.workout.repsShort(heaviest.reps);
}

function Stat({ icon, value }: { icon: React.ReactNode; value: string }) {
  const styles = useStyles();

  return (
    <View style={styles.stat}>
      {icon}
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingTop: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
  },
  headText: { flex: 1, gap: 2 },
  title: { ...typography.row, fontWeight: '600', color: t.colors.text },
  sub: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  stats: {
    flexDirection: 'row',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.md,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
  },
  statValue: {
    ...typography.label,
    fontSize: 12.5,
    fontWeight: '600',
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  unweighed: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.textFaint,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.md,
  },
  list: { paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md, gap: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingVertical: 5 },
  name: { flex: 1, ...typography.caption, color: t.colors.textSecondary },
  count: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
}));
