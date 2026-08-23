import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PlusIcon, TimerIcon, TrashIcon } from 'phosphor-react-native';

import {
  Badge, Card, CardLabel, Celebration, DeltaChip, Field, RestTimerChip, Screen, ScreenHeader,
} from '@/components';
import { useExercise, useExerciseHistory, useGymActions, useWorkoutEntry } from '@/features/gym';
import { useSettings } from '@/features/settings';
import { useRestTimer } from '@/stores/rest-timer';
import { formatClock, isWeightRecord, parseNumber, topSetKg } from '@/lib';
import { colors, motion, radius, spacing, typography } from '@/theme';
import type { DraftSet } from '@/types';

/**
 * `set-logger` — reps and weight for one exercise.
 *
 * The weight column means different things depending on `measurementKind`: an
 * absolute load for `weight_reps`, and *added* weight for `bodyweight_plus`.
 * The header and the "+" prefix make that visible at the point the number is
 * typed, so the value is never ambiguous.
 */
export default function SetLoggerScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const exercise = useExercise(exerciseId);
  const entry = useWorkoutEntry(exerciseId);
  const history = useExerciseHistory(exerciseId);
  const { setWorkoutSets, setWorkoutNote } = useGymActions();
  const settings = useSettings();

  const remaining = useRestTimer((state) => state.remaining);
  const startTimer = useRestTimer((state) => state.start);
  const stopTimer = useRestTimer((state) => state.stop);

  // A PR fires once per weight, so holding down a digit does not retrigger it.
  const celebrated = useRef<Set<number>>(new Set());
  const [record, setRecord] = useState<number | null>(null);

  if (!exercise || !entry || !exerciseId) {
    return (
      <Screen>
        <ScreenHeader variant="page" subtitle="Gym" title="Exercise" />
        <Text style={styles.missing}>This exercise is not in today's workout.</Text>
      </Screen>
    );
  }

  const bodyweight = exercise.measurementKind === 'bodyweight';
  const added = exercise.measurementKind === 'bodyweight_plus';
  const sets = entry.sets;

  const historySets = history.flatMap((session) => session.sets);
  const previousBest = historySets.length > 0 ? topSetKg(historySets) : 0;

  const update = (index: number, key: keyof DraftSet, text: string) => {
    setWorkoutSets(exerciseId, sets.map((set, i) => (i === index ? { ...set, [key]: text } : set)));

    if (key !== 'weightKg') return;
    const weight = parseNumber(text);
    if (weight === null) return;
    if (!celebrated.current.has(weight) && isWeightRecord(weight, historySets)) {
      celebrated.current.add(weight);
      setRecord(weight);
    }
  };

  const addSet = () => {
    // Carry the previous set forward — the common case is repeating it.
    const previous = sets[sets.length - 1] ?? { reps: '', weightKg: '' };
    setWorkoutSets(exerciseId, [...sets, { ...previous }]);
    startTimer(settings.restTimerSeconds);
  };

  const removeSet = (index: number) =>
    setWorkoutSets(exerciseId, sets.filter((_, i) => i !== index));

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle={exercise.equipment ?? 'Exercise'} title={exercise.name} />

      <RestTimerChip />

      <Card>
        <CardLabel action={<Text style={styles.unit}>{weightHeader(bodyweight, added)}</Text>}>
          Sets
        </CardLabel>

        {previousBest > 0 ? (
          <View style={styles.reference}>
            <Text style={styles.referenceLabel}>Best so far</Text>
            <Badge label={`${previousBest} kg`} />
          </View>
        ) : null}

        <View style={styles.head}>
          <Text style={[styles.headCell, styles.numberCol]}>#</Text>
          <Text style={styles.headCell}>Reps</Text>
          {bodyweight ? null : <Text style={styles.headCell}>Weight</Text>}
          <View style={styles.trashCol} />
        </View>

        {sets.length === 0 ? (
          <Text style={styles.noSets}>No sets yet — add the first one below.</Text>
        ) : (
          sets.map((set, index) => {
            const weight = parseNumber(set.weightKg);
            return (
              <SetRow
                key={index}
                index={index}
                set={set}
                bodyweight={bodyweight}
                added={added}
                previousBest={previousBest}
                weight={weight}
                onChange={(key, text) => update(index, key, text)}
                onRemove={() => removeSet(index)}
              />
            );
          })
        )}

        <Pressable style={styles.addSet} onPress={addSet} accessibilityRole="button">
          <PlusIcon size={13} color={colors.accent} />
          <Text style={styles.addSetLabel}>Add set</Text>
        </Pressable>
      </Card>

      <Card>
        <Pressable
          style={styles.timerRow}
          onPress={() => (remaining === null ? startTimer(settings.restTimerSeconds) : stopTimer())}
          accessibilityRole="button"
        >
          <TimerIcon size={17} color={remaining === null ? colors.textSecondary : colors.accent} />
          <Text style={styles.timerLabel}>Rest timer</Text>
          <Text style={[styles.timerValue, remaining !== null && { color: colors.accent }]}>
            {formatClock(remaining ?? settings.restTimerSeconds)}
          </Text>
          <Text style={styles.timerHint}>{remaining === null ? 'Start' : 'Stop'}</Text>
        </Pressable>
      </Card>

      <Field
        label="Note"
        multiline
        value={entry.note}
        onChangeText={(text) => setWorkoutNote(exerciseId, text)}
        placeholder="Felt strong — try +2.5 kg next session"
      />

      <Text style={styles.hint}>
        Sets save as you type. The timer keeps running if you leave this screen.
      </Text>

      <Celebration
        visible={record !== null}
        title={exercise.name}
        value={`${record} kg`}
        detail={previousBest > 0 ? `Previous best ${previousBest} kg` : 'Your first logged set'}
        onDismiss={() => setRecord(null)}
      />
    </Screen>
  );
}

function weightHeader(bodyweight: boolean, added: boolean): string {
  if (bodyweight) return 'bodyweight';
  return added ? 'added kg' : 'kg';
}

interface SetRowProps {
  index: number;
  set: DraftSet;
  bodyweight: boolean;
  added: boolean;
  previousBest: number;
  weight: number | null;
  onChange: (key: keyof DraftSet, text: string) => void;
  onRemove: () => void;
}

/**
 * One set.
 *
 * The delta chip compares this set against the best previously recorded, which
 * turns "75" from a number into "2.5 kg more than you have ever done". The
 * comparison data already existed; it was just never shown per set.
 */
function SetRow({
  index, set, bodyweight, added, previousBest, weight, onChange, onRemove,
}: SetRowProps) {
  const complete = parseNumber(set.reps) !== null && (bodyweight || weight !== null);

  // A completed set gets a small scale bounce so logging one reads as a win
  // rather than as a field losing focus.
  const bounce = useRef(new Animated.Value(complete ? 1 : 0)).current;
  const wasComplete = useRef(complete);
  if (complete !== wasComplete.current) {
    wasComplete.current = complete;
    Animated.sequence([
      Animated.timing(bounce, {
        toValue: complete ? 1.06 : 0, duration: motion.fast,
        easing: Easing.out(Easing.quad), useNativeDriver: true,
      }),
      Animated.spring(bounce, {
        toValue: complete ? 1 : 0, friction: 4, useNativeDriver: true,
      }),
    ]).start();
  }

  return (
    <View style={styles.setRow}>
      <Animated.Text
        style={[
          styles.index,
          styles.numberCol,
          complete && { color: colors.accent },
          { transform: [{ scale: bounce.interpolate({ inputRange: [0, 1.06], outputRange: [1, 1.06] }) }] },
        ]}
      >
        {index + 1}
      </Animated.Text>

      <NumberCell
        value={set.reps}
        onChangeText={(text) => onChange('reps', text)}
        label={`Set ${index + 1} reps`}
      />

      {bodyweight ? null : (
        <View style={styles.weightCol}>
          <NumberCell
            value={set.weightKg}
            onChangeText={(text) => onChange('weightKg', text)}
            prefix={added ? '+' : undefined}
            label={`Set ${index + 1} weight in kilograms`}
          />
          {weight !== null && previousBest > 0 && weight !== previousBest ? (
            <DeltaChip current={weight} previous={previousBest} unit="kg" />
          ) : null}
        </View>
      )}

      <Pressable
        style={styles.trashCol}
        onPress={onRemove}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Remove set ${index + 1}`}
      >
        <TrashIcon size={15} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}

interface CellProps {
  value: string;
  onChangeText: (text: string) => void;
  prefix?: string;
  label: string;
}

function NumberCell({ value, onChangeText, prefix, label }: CellProps) {
  return (
    <View style={styles.cell}>
      {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
      <TextInput
        style={styles.cellValue}
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        returnKeyType="done"
        selectTextOnFocus
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  missing: { ...typography.row, color: colors.textMuted, textAlign: 'center', paddingTop: 40 },
  unit: { ...typography.caption, color: colors.textMuted },
  reference: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  referenceLabel: { ...typography.caption, color: colors.textMuted },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: 4,
  },
  headCell: { flex: 1, ...typography.caption, color: colors.textFaint, textAlign: 'center' },
  numberCol: { flex: 0, width: 20 },
  weightCol: { flex: 1, gap: 3, alignItems: 'center' },
  trashCol: { width: 24, alignItems: 'center' },
  noSets: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  index: { ...typography.label, color: colors.textMuted, textAlign: 'center' },
  cell: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
  },
  prefix: { ...typography.value, color: colors.textMuted },
  cellValue: {
    flex: 1,
    paddingVertical: 6,
    textAlign: 'center',
    ...typography.value,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  addSet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  addSetLabel: { ...typography.label, color: colors.accent },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  timerLabel: { ...typography.row, color: colors.text, flex: 1 },
  timerValue: {
    ...typography.row,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  timerHint: { ...typography.caption, color: colors.textFaint, width: 36, textAlign: 'right' },
  hint: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
