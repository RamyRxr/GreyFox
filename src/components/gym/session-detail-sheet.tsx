import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle, useSharedValue, withDelay, withSpring,
} from 'react-native-reanimated';
import { BarbellIcon, FireIcon, NoteIcon, TimerIcon } from 'phosphor-react-native';

import { Card, CardLabel } from '../layout/card';
import { SectionDivider } from '../layout/section-divider';
import { SheetFrame } from '../layout/sheet-frame';
import { StatRow, StatTile } from '../layout/stat-tile';
import { countSets, loadKg, round1, volumeKg } from '@/lib';
import { useWeightResolver } from '@/features/body';
import { useStrings } from '@/i18n';
import { colors, makeStyles, springs, typography } from '@/theme';
import type { ExerciseHistoryEntry, MeasurementKind } from '@/types';

interface Props {
  visible: boolean;
  /** Render as a whole screen instead of a window. See `SheetFrame`. */
  inline?: boolean;
  exerciseName: string;
  entry: ExerciseHistoryEntry | null;
  /**
   * Which arithmetic this exercise is measured by — see `measurementBasis`.
   *
   * Without it every figure on this sheet was the *stored* number, which is
   * not the number lifted for two of the three kinds: a session of pull-ups
   * read "bodyweight" on every row, a top set of 0 kg and a volume of nothing.
   */
  basis: MeasurementKind;
  /** The rest that was in force, for the third stat tile. */
  restSeconds: number;
  onClose: () => void;
}

/**
 * One day of one exercise, set by set.
 *
 * **Horizontal bars, not vertical ones.** A session is three to five sets, and
 * vertical bars for five values is more chrome than data — a column of rows
 * reads as the table it actually is, and the bar behind each row carries the
 * comparison a bare number cannot. Length is weight relative to the day's top
 * set, so the shape of the session is visible at a glance: a flat block is
 * straight sets, a staircase is a ramp up, a drop at the end is a back-off.
 *
 * The heaviest set of the day takes the flame, matching the exercise page.
 */
export function SessionDetailSheet({
  visible, inline, exerciseName, entry, basis, restSeconds, onClose,
}: Props) {
  const styles = useStyles();
  /* Above the guard: a hook cannot be called after an early return. */
  const weightOnDate = useWeightResolver();
  const t = useStrings();
  const words = t.workout.detail;

  if (!entry) return null;

  /*
    Every row scored by what it actually moved, against the weight in force on
    **this session's own date** — not today's. A sheet for last March that
    changes because you stepped on the scales this morning is a sheet that
    cannot be trusted about anything. See `loadKg` and `weightOn`.
  */
  const bodyweight = weightOnDate(entry.date);
  const sets = entry.sets.map((set) => ({
    ...set,
    weightKg: round1(loadKg(set, basis, bodyweight)),
  }));

  /* Sets, not rows: a set dropped into a second weight is still one set. */
  const setCount = countSets(sets);
  const top = sets.reduce((best, set) => Math.max(best, set.weightKg), 0);
  const totalReps = sets.reduce((sum, set) => sum + set.reps, 0);
  /*
    Volume is computed here and never stored. A stored total goes stale the
    first time a set is corrected, and nothing reports the staleness.

    From the stored sets through `volumeKg`, the rule every other session
    total uses — so this sheet and the workout log cannot disagree by the
    rounding of each row.
  */
  const volume = volumeKg(entry.sets, basis, bodyweight);

  return (
    <SheetFrame
      visible={visible}
      inline={inline}
      title={t.dates.dayLabel(entry.date)}
      subtitle={exerciseName}
      onClose={onClose}
    >
      <StatRow>
        <StatTile value={String(setCount)} label={t.workout.setWord(setCount)} />
        <StatTile value={t.format.kg(top)} label={words.topSet} accent />
        <StatTile value={String(totalReps)} label={words.totalReps(totalReps)} />
      </StatRow>

      <SectionDivider
        label={words.everySet}
        icon={<BarbellIcon size={13} color={colors.textSecondary} />}
        value={String(setCount)}
      />

      <Card>
        <View style={styles.rows}>
          {sets.map((set, index) => (
            <SetRow
              key={set.id}
              number={set.setNumber || index + 1}
              partNumber={set.partNumber}
              reps={set.reps}
              weightKg={set.weightKg}
              ratio={top > 0 ? set.weightKg / top : 1}
              isTop={set.weightKg === top && top > 0}
              delay={index * 60}
            />
          ))}
        </View>
      </Card>

      <SectionDivider
        label={words.thatSession}
        icon={<TimerIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <CardLabel>{words.totals}</CardLabel>
        <View style={styles.totals}>
          <Total label={words.volume} value={t.format.kg(volume)} hint={words.volumeHint} />
          <Total label={words.rest} value={t.format.rest(restSeconds)} hint={words.restHint} />
          <Total
            label={words.average}
            value={setCount > 0 ? t.format.kg(volume / totalReps) : '—'}
            hint={words.averageHint}
          />
        </View>
      </Card>

      {entry.note ? (
        <Card>
          <CardLabel icon={<NoteIcon size={13} color={colors.textMuted} />}>
            {words.note}
          </CardLabel>
          <Text style={styles.note}>{entry.note}</Text>
        </Card>
      ) : null}
    </SheetFrame>
  );
}

/**
 * One set as a row with a proportional bar behind it.
 *
 * The bar grows on mount, staggered down the column, so the session reads as
 * being laid out rather than appearing at once.
 */
function SetRow({
  number, partNumber, reps, weightKg, ratio, isTop, delay,
}: {
  number: number;
  /** 1 for a plain set; 2 and up mark a drop that continued the same set. */
  partNumber: number;
  reps: number;
  weightKg: number;
  ratio: number;
  isTop: boolean;
  delay: number;
}) {
  const styles = useStyles();
  const t = useStrings();

  const grown = useSharedValue(0);

  // In an effect, not during render: a shared value is a mutable box, and
  // writing to one while rendering is a side effect React may run twice.
  useEffect(() => {
    grown.value = withDelay(delay, withSpring(1, springs.lively));
  }, [delay, grown]);

  const fillStyle = useAnimatedStyle(() => ({
    // Percentage width so the bar tracks the row, whatever the sheet is wide.
    width: `${Math.max(6, ratio * 100) * grown.value}%`,
  }));

  return (
    <View style={styles.row}>
      <Animated.View
        style={[styles.fill, isTop && styles.fillTop, fillStyle]}
        pointerEvents="none"
      />
      <Text style={styles.setNumber}>
        {partNumber > 1 ? t.workout.detail.dropRow(partNumber - 1) : t.workout.detail.setRow(number)}
      </Text>
      <Text style={styles.reps}>{t.workout.reps(reps)}</Text>
      <View style={styles.weightWrap}>
        {isTop ? <FireIcon size={11} color={colors.gold} weight="fill" /> : null}
        <Text style={[styles.weight, isTop && styles.weightTop]}>
          {weightKg > 0 ? t.format.kg(weightKg) : t.workout.bodyweight}
        </Text>
      </View>
    </View>
  );
}

function Total({ label, value, hint }: { label: string; value: string; hint: string }) {
  const styles = useStyles();

  return (
    <View style={styles.total}>
      <Text style={styles.totalLabel}>{label}</Text>
      <Text style={styles.totalValue}>{value}</Text>
      <Text style={styles.totalHint}>{hint}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  rows: { padding: t.spacing.md, gap: 5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    height: 40,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    overflow: 'hidden',
  },
  /* Sits behind the text, so the row is the bar rather than having one. */
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: t.colors.accentDeep + '4d',
  },
  fillTop: { backgroundColor: t.colors.goldMuted },
  setNumber: {
    ...typography.caption,
    fontSize: 12,
    letterSpacing: 0.8,
    color: t.colors.textMuted,
    width: 42,
  },
  reps: {
    flex: 1,
    ...typography.row,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  weightWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  weight: {
    ...typography.row,
    fontWeight: '600',
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  weightTop: { color: t.colors.gold },

  totals: { flexDirection: 'row', paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.lg },
  total: { flex: 1, gap: 1 },
  totalLabel: {
    ...typography.caption,
    fontSize: 12,
    letterSpacing: 0.8,
    color: t.colors.textMuted,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  totalHint: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },

  note: {
    ...typography.row,
    color: t.colors.textSecondary,
    lineHeight: 20,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.lg,
  },
}));
