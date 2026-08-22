import { useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PlusIcon, TimerIcon, TrashIcon } from 'phosphor-react-native';

import { Button, Card, CardLabel, Field, Screen, ScreenHeader } from '@/components';
import { useExercise, useGymActions, useWorkoutEntry } from '@/features/gym';
import { useSettings } from '@/features/settings';
import { useRestTimer } from '@/stores/rest-timer';
import { formatClock } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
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
  const { setWorkoutSets, setWorkoutNote } = useGymActions();
  const settings = useSettings();

  const remaining = useRestTimer((state) => state.remaining);
  const startTimer = useRestTimer((state) => state.start);
  const stopTimer = useRestTimer((state) => state.stop);

  if (!exercise || !entry || !exerciseId) {
    return (
      <Screen>
        <ScreenHeader back kicker="Gym" title="Exercise" />
        <Text style={styles.missing}>This exercise is not in today's workout.</Text>
      </Screen>
    );
  }

  const bodyweight = exercise.measurementKind === 'bodyweight';
  const added = exercise.measurementKind === 'bodyweight_plus';
  const sets = entry.sets;

  const update = (index: number, key: keyof DraftSet, text: string) =>
    setWorkoutSets(exerciseId, sets.map((set, i) => (i === index ? { ...set, [key]: text } : set)));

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
      <ScreenHeader back kicker={exercise.equipment ?? 'Exercise'} title={exercise.name} />

      <Card>
        <CardLabel action={<Text style={styles.unit}>{weightHeader(bodyweight, added)}</Text>}>
          Sets
        </CardLabel>

        <View style={styles.head}>
          <Text style={[styles.headCell, styles.numberCol]}>#</Text>
          <Text style={styles.headCell}>Reps</Text>
          {bodyweight ? null : <Text style={styles.headCell}>Weight</Text>}
          <View style={styles.trashCol} />
        </View>

        {sets.length === 0 ? (
          <Text style={styles.noSets}>No sets yet — add the first one below.</Text>
        ) : (
          sets.map((set, index) => (
            <View key={index} style={styles.setRow}>
              <Text style={[styles.index, styles.numberCol]}>{index + 1}</Text>
              <NumberCell
                value={set.reps}
                onChangeText={(text) => update(index, 'reps', text)}
                label={`Set ${index + 1} reps`}
              />
              {bodyweight ? null : (
                <NumberCell
                  value={set.weightKg}
                  onChangeText={(text) => update(index, 'weightKg', text)}
                  prefix={added ? '+' : undefined}
                  label={`Set ${index + 1} weight in kilograms`}
                />
              )}
              <Pressable
                style={styles.trashCol}
                onPress={() => removeSet(index)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove set ${index + 1}`}
              >
                <TrashIcon size={15} color={colors.textFaint} />
              </Pressable>
            </View>
          ))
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
          <TimerIcon
            size={17}
            color={remaining === null ? colors.textSecondary : colors.accent}
          />
          <Text style={styles.timerLabel}>Rest timer</Text>
          <Text style={[styles.timerValue, remaining !== null && { color: colors.accent }]}>
            {remaining === null ? formatClock(settings.restTimerSeconds) : formatClock(remaining)}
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
    </Screen>
  );
}

function weightHeader(bodyweight: boolean, added: boolean): string {
  if (bodyweight) return 'bodyweight';
  return added ? 'added kg' : 'kg';
}

interface CellProps {
  value: string;
  onChangeText: (text: string) => void;
  prefix?: string;
  label: string;
}

/**
 * A real input.
 *
 * The first version of this component accepted `value` and `onChangeText` and
 * rendered a `<Text>`, so the whole set editor looked finished and silently
 * discarded every keystroke.
 */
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
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: 4,
  },
  headCell: { flex: 1, ...typography.caption, color: colors.textFaint, textAlign: 'center' },
  numberCol: { flex: 0, width: 20 },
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
