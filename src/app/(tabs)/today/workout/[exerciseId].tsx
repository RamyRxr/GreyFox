import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PlusIcon, TimerIcon, TrashIcon } from 'phosphor-react-native';

import { Button, Card, CardLabel, Field, Screen, ScreenHeader } from '@/components';
import { exercises } from '@/mocks';
import { colors, radius, spacing, typography } from '@/theme';

interface DraftSet {
  reps: string;
  weight: string;
}

/**
 * `set-logger` — reps and weight for one exercise.
 *
 * The weight column means different things depending on the exercise's
 * `measurementKind`: an absolute load for `weight_reps`, and *added* weight
 * for `bodyweight_plus`. The header suffix makes that visible so the number
 * is never ambiguous at the point it is typed.
 */
export default function SetLoggerScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const exercise = exercises.find((item) => item.id === exerciseId) ?? exercises[0];

  const added = exercise.measurementKind === 'bodyweight_plus';
  const [sets, setSets] = useState<DraftSet[]>([
    { reps: '8', weight: added ? '10' : '75' },
    { reps: '8', weight: added ? '10' : '75' },
    { reps: '6', weight: added ? '12.5' : '77.5' },
  ]);
  const [note, setNote] = useState('');

  const addSet = () =>
    setSets((current) => [...current, current[current.length - 1] ?? { reps: '', weight: '' }]);

  const removeSet = (index: number) =>
    setSets((current) => current.filter((_, i) => i !== index));

  const update = (index: number, key: keyof DraftSet, value: string) =>
    setSets((current) =>
      current.map((set, i) => (i === index ? { ...set, [key]: value } : set)),
    );

  return (
    <Screen>
      <ScreenHeader back kicker={exercise.equipment ?? 'Exercise'} title={exercise.name} />

      <Card>
        <CardLabel
          action={<Text style={styles.unit}>{added ? 'added kg' : 'kg'}</Text>}
        >
          Sets
        </CardLabel>

        <View style={styles.head}>
          <Text style={[styles.headCell, styles.numberCol]}>Set</Text>
          <Text style={styles.headCell}>Reps</Text>
          <Text style={styles.headCell}>Weight</Text>
          <View style={styles.trashCol} />
        </View>

        {sets.map((set, index) => (
          <View key={index} style={styles.setRow}>
            <Text style={[styles.index, styles.numberCol]}>{index + 1}</Text>
            <TextCell
              value={set.reps}
              onChangeText={(text) => update(index, 'reps', text)}
            />
            <TextCell
              value={set.weight}
              onChangeText={(text) => update(index, 'weight', text)}
              prefix={added ? '+' : undefined}
            />
            <Pressable
              style={styles.trashCol}
              onPress={() => removeSet(index)}
              hitSlop={8}
              accessibilityLabel={`Remove set ${index + 1}`}
            >
              <TrashIcon size={15} color={colors.textFaint} />
            </Pressable>
          </View>
        ))}

        <Pressable style={styles.addSet} onPress={addSet} accessibilityRole="button">
          <PlusIcon size={13} color={colors.accent} />
          <Text style={styles.addSetLabel}>Add set</Text>
        </Pressable>
      </Card>

      <Card>
        <View style={styles.timerRow}>
          <TimerIcon size={17} color={colors.accent} />
          <Text style={styles.timerLabel}>Rest timer</Text>
          <Text style={styles.timerValue}>1:30</Text>
        </View>
      </Card>

      <View style={styles.noteWrap}>
        <Field
          label="Note"
          multiline
          value={note}
          onChangeText={setNote}
          placeholder="Felt strong — try +12.5 kg next session"
        />
      </View>

      <Button label="Save sets" />
    </Screen>
  );
}

function TextCell({
  value, onChangeText, prefix,
}: {
  value: string;
  onChangeText: (text: string) => void;
  prefix?: string;
}) {
  return (
    <View style={styles.cell}>
      {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
      <Text style={styles.cellValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  unit: { ...typography.caption, color: colors.textMuted },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: 4,
  },
  headCell: { flex: 1, ...typography.caption, color: colors.textFaint, textAlign: 'center' },
  numberCol: { flex: 0, width: 24 },
  trashCol: { width: 24, alignItems: 'center' },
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
    gap: 1,
    paddingVertical: 5,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.sm,
  },
  prefix: { ...typography.value, color: colors.textMuted },
  cellValue: {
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
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
  noteWrap: { paddingHorizontal: 2 },
});
