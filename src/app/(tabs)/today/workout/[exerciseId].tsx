import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BookOpenIcon, PlusIcon, TrashIcon } from 'phosphor-react-native';

import {
  Card, CardLabel, Celebration, Field, MediaStrip, RestTimerRing, Screen, ScreenHeader,
} from '@/components';
import {
  useExercise, useExerciseHistory, useExerciseMedia, useGymActions,
  useMeasurementBasis, useWorkoutEntry,
} from '@/features/gym';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { formatKg, isWeightRecord, parseNumber, topSetKg } from '@/lib';
import { colors, motion, radius, spacing, typography } from '@/theme';
import type { DraftSet } from '@/types';

/**
 * `set-logger` — reps and weight for one exercise.
 *
 * The best weight leads the screen: it is the number you are working against,
 * and it used to be a small badge competing with unit labels in the corners.
 * Those labels are gone — the column headers already say Reps and Weight, and
 * repeating "kg" in the corner said nothing the header did not.
 *
 * The exercise's own description and media sit at the foot of the screen,
 * under the note, so form cues are reachable mid-set without navigating away.
 */
export default function SetLoggerScreen() {
  const router = useRouter();
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const exercise = useExercise(exerciseId);
  const entry = useWorkoutEntry(exerciseId);
  const history = useExerciseHistory(exerciseId);
  const media = useExerciseMedia(exerciseId);
  const basis = useMeasurementBasis(exercise?.measurementKind);
  const { setWorkoutSets, setWorkoutNote } = useGymActions();
  const settings = useSettings();
  const updateSettings = useUpdateSettings();

  // A PR fires once per weight, so holding down a digit does not retrigger it.
  const celebrated = useRef<Set<number>>(new Set());
  const [record, setRecord] = useState<number | null>(null);

  if (!exercise || !entry || !exerciseId) {
    return (
      <Screen>
        <ScreenHeader variant="page" title="Exercise" subtitle="Gym" />
        <Text style={styles.missing}>This exercise is not in today's workout.</Text>
      </Screen>
    );
  }

  /*
    Resolved through the option list rather than compared to a basis string.

    That comparison held only while the three built-in ids happened to equal
    the three bases; a custom option named "Weighted vest" filed under
    `bodyweight_plus` would have failed it and asked for total load instead of
    added load.
  */
  const bodyweight = basis === 'bodyweight';
  const added = basis === 'bodyweight_plus';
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

  /**
   * A new set starts empty.
   *
   * It used to copy the previous one, which looked helpful and was not: the
   * numbers were already filled in, so a set you had not done yet counted as
   * logged, and correcting them meant clearing a field before typing.
   *
   * Adding a set also does not start the rest timer — rest begins when the bar
   * is racked, not when the number is typed, and those can be minutes apart.
   */
  const addSet = () => setWorkoutSets(exerciseId, [...sets, { reps: '', weightKg: '' }]);

  const removeSet = (index: number) =>
    setWorkoutSets(exerciseId, sets.filter((_, i) => i !== index));

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title={exercise.name}
        subtitle={exercise.equipment ?? 'No equipment set'}
      />

      <Card>
        <View style={styles.bestWrap}>
          <Text style={styles.bestValue}>
            {previousBest > 0 ? formatKg(previousBest) : '—'}
          </Text>
          <Text style={styles.bestLabel}>
            {previousBest > 0 ? 'best set so far' : 'no sets logged yet'}
          </Text>
        </View>

        <View style={styles.head}>
          <Text style={[styles.headCell, styles.numberCol]}>#</Text>
          <Text style={styles.headCell}>Reps</Text>
          {bodyweight ? null : (
            <Text style={styles.headCell}>{added ? 'Added kg' : 'Weight'}</Text>
          )}
          <View style={styles.trashCol} />
        </View>

        {sets.length === 0 ? (
          <Text style={styles.noSets}>No sets yet — add the first one below.</Text>
        ) : (
          sets.map((set, index) => (
            <SetRow
              key={index}
              index={index}
              set={set}
              bodyweight={bodyweight}
              added={added}
              onChange={(key, text) => update(index, key, text)}
              onRemove={() => removeSet(index)}
            />
          ))
        )}

        <Pressable style={styles.addSet} onPress={addSet} accessibilityRole="button">
          <PlusIcon size={13} color={colors.accent} />
          <Text style={styles.addSetLabel}>Add set</Text>
        </Pressable>
      </Card>

      <Card>
        <RestTimerRing
          defaultSeconds={settings.restTimerSeconds}
          onChangeDefault={(seconds) => updateSettings({ restTimerSeconds: seconds })}
        />
      </Card>

      <Field
        label="Note"
        multiline
        value={entry.note}
        onChangeText={(text) => setWorkoutNote(exerciseId, text)}
        placeholder="Felt strong — try +2.5 kg next session"
      />

      {/*
        Form cues belong within reach of the set you are about to do, not on a
        different screen in a different tab.
      */}
      {/*
        A way out to the full exercise page, without losing the sets in
        progress — technique, media and history are all one tap away.
      */}
      <Pressable
        style={styles.detailsLink}
        onPress={() => router.push(`/gym/exercise/${exerciseId}`)}
        accessibilityRole="button"
      >
        <BookOpenIcon size={16} color={colors.accent} />
        <Text style={styles.detailsLabel}>Open exercise details</Text>
      </Pressable>

      <Card>
        <CardLabel>How to do it</CardLabel>
        {exercise.description ? (
          <Text style={styles.description}>{exercise.description}</Text>
        ) : (
          <Text style={styles.descriptionEmpty}>
            No description yet. Add one from the exercise in the Gym tab —
            technique cues are what you forget between sessions.
          </Text>
        )}
        <MediaStrip media={media} />
        {exercise.links.length > 0 ? (
          <Text style={styles.videoHint} numberOfLines={1}>
            {exercise.links.length} link{exercise.links.length === 1 ? '' : 's'} on
            {' '}its exercise page
          </Text>
        ) : null}
      </Card>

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

interface SetRowProps {
  index: number;
  set: DraftSet;
  bodyweight: boolean;
  added: boolean;
  onChange: (key: keyof DraftSet, text: string) => void;
  onRemove: () => void;
}

function SetRow({ index, set, bodyweight, added, onChange, onRemove }: SetRowProps) {
  const weight = parseNumber(set.weightKg);
  const complete = parseNumber(set.reps) !== null && (bodyweight || weight !== null);

  // A completed set gets a small scale bounce so logging one reads as a win
  // rather than as a field losing focus.
  const bounce = useRef(new Animated.Value(1)).current;
  const wasComplete = useRef(complete);
  if (complete !== wasComplete.current) {
    wasComplete.current = complete;
    Animated.sequence([
      Animated.timing(bounce, {
        toValue: complete ? 1.12 : 1, duration: motion.fast,
        easing: Easing.out(Easing.quad), useNativeDriver: true,
      }),
      Animated.spring(bounce, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  }

  return (
    <View style={styles.setRow}>
      <Animated.Text
        style={[
          styles.index,
          styles.numberCol,
          complete && { color: colors.accent },
          { transform: [{ scale: bounce }] },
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
        <NumberCell
          value={set.weightKg}
          onChangeText={(text) => onChange('weightKg', text)}
          prefix={added ? '+' : undefined}
          label={`Set ${index + 1} weight in kilograms`}
        />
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
  bestWrap: {
    alignItems: 'center',
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: 1,
  },
  bestValue: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -1,
    color: colors.gold,
    fontVariant: ['tabular-nums'],
  },
  bestLabel: { ...typography.caption, fontSize: 10, color: colors.textMuted },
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
    paddingVertical: 7,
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
    paddingVertical: 7,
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
  description: {
    ...typography.row,
    color: colors.textSecondary,
    lineHeight: 20,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  descriptionEmpty: {
    ...typography.caption,
    color: colors.textFaint,
    lineHeight: 16,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  detailsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: radius.md,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  detailsLabel: { ...typography.row, color: colors.accent, fontWeight: '500' },
  videoHint: {
    ...typography.caption,
    fontSize: 10,
    color: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  hint: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
