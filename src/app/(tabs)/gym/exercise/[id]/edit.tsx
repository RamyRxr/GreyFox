import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Button, Card, CardLabel, Chip, ChipRow, EmptyState, Field, MediaStrip,
  Screen, ScreenHeader,
} from '@/components';
import {
  useExercise, useExerciseMedia, useGymActions, useMediaActions, useMuscleGroups,
} from '@/features/gym';
import { colors, radius, spacing, typography } from '@/theme';
import type { MeasurementKind } from '@/types';

const MEASUREMENTS: { kind: MeasurementKind; label: string; hint: string }[] = [
  { kind: 'weight_reps', label: 'kg × reps', hint: 'Barbell, dumbbell, machine' },
  { kind: 'bodyweight', label: 'Bodyweight', hint: 'Push-ups, pull-ups' },
  { kind: 'bodyweight_plus', label: 'Bodyweight + kg', hint: 'Weighted dips or pull-ups' },
];

/**
 * `exercise-edit` — everything about one library entry.
 *
 * The same form as `exercise-new`, prefilled, plus the media it could not
 * offer: photos and clips attach to an exercise that exists, so this is the
 * only screen that can manage them.
 *
 * **Media saves immediately; the text fields do not.** Adding a photo writes
 * straight through, because the picker has already left the app and come back
 * and there is nothing sensible to roll back to. The typed fields are held
 * until Save, so Discard can put them back.
 */
export default function ExerciseEditScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useExercise(id);
  const groups = useMuscleGroups();
  const media = useExerciseMedia(id);
  const { updateExercise } = useGymActions();
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();

  const [name, setName] = useState(exercise?.name ?? '');
  const [groupId, setGroupId] = useState(exercise?.muscleGroupId ?? '');
  const [equipment, setEquipment] = useState(exercise?.equipment ?? '');
  const [description, setDescription] = useState(exercise?.description ?? '');
  const [videoUrl, setVideoUrl] = useState(exercise?.videoUrl ?? '');
  const [measurementKind, setMeasurementKind] = useState<MeasurementKind>(
    exercise?.measurementKind ?? 'weight_reps',
  );

  if (!exercise) {
    return (
      <Screen>
        <ScreenHeader variant="modal" subtitle="Gym" title="Edit exercise" />
        <Card>
          <EmptyState
            title="Exercise not found"
            hint="It may have been archived since this screen was opened."
          />
        </Card>
      </Screen>
    );
  }

  const dirty =
    name !== exercise.name
    || groupId !== exercise.muscleGroupId
    || equipment !== (exercise.equipment ?? '')
    || description !== (exercise.description ?? '')
    || videoUrl !== (exercise.videoUrl ?? '')
    || measurementKind !== exercise.measurementKind;

  const save = () => {
    if (name.trim().length === 0) {
      Alert.alert('Name required', 'Give the exercise a name before saving.');
      return;
    }
    updateExercise(exercise.id, {
      name: name.trim(),
      muscleGroupId: groupId,
      equipment: equipment.trim(),
      description: description.trim(),
      videoUrl: videoUrl.trim(),
      measurementKind,
    });
    router.back();
  };

  /*
    Discard asks only when there is something to lose.

    A confirm on every exit trains you to dismiss it without reading, which is
    exactly when it stops catching the case it exists for.
  */
  const discard = () => {
    if (!dirty) {
      router.back();
      return;
    }
    Alert.alert(
      'Discard changes?',
      `Your edits to ${exercise.name} will be lost.`,
      [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => router.back() },
      ],
    );
  };

  return (
    <Screen>
      <ScreenHeader variant="modal" subtitle="Gym" title={`Edit ${exercise.name}`} />

      <Card>
        <CardLabel>Details</CardLabel>
        <View style={[styles.pad, styles.fields]}>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Weighted Dips" />
          <Field
            label="Equipment" value={equipment} onChangeText={setEquipment}
            placeholder="Bodyweight + belt"
          />
          <Field
            label="Description" multiline value={description} onChangeText={setDescription}
            placeholder="Lean forward, elbows ~45°, full depth."
          />
          <Field
            label="Video link" value={videoUrl} onChangeText={setVideoUrl}
            placeholder="youtube.com/watch?v=… or instagram.com/reel/…"
          />
        </View>
      </Card>

      <Card>
        <CardLabel>Muscle group</CardLabel>
        <View style={styles.pad}>
          <ChipRow>
            {groups.map((group) => (
              <Chip
                key={group.id}
                label={group.name}
                selected={group.id === groupId}
                onPress={() => setGroupId(group.id)}
              />
            ))}
          </ChipRow>
        </View>
      </Card>

      <Card>
        <CardLabel>Measured in</CardLabel>
        <View style={[styles.pad, styles.measurements]}>
          {MEASUREMENTS.map((option) => {
            const selected = option.kind === measurementKind;
            return (
              <Pressable
                key={option.kind}
                onPress={() => setMeasurementKind(option.kind)}
                style={[styles.measurement, selected && styles.measurementSelected]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.measureLabel, selected && { color: colors.accent }]}>
                  {option.label}
                </Text>
                <Text style={styles.measureHint}>{option.hint}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <CardLabel>Photos & videos</CardLabel>
        <MediaStrip
          media={media}
          editable
          onAdd={(kind, uri) => addExerciseMedia(exercise.id, kind, uri)}
          onRemove={(mediaId) => removeExerciseMedia(exercise.id, mediaId)}
        />
        <Text style={styles.mediaHint}>
          Saved as you add them, so a photo survives leaving this screen without
          pressing Save.
        </Text>
      </Card>

      <View style={styles.actions}>
        <Button variant="secondary" label="Discard" onPress={discard} style={styles.action} />
        <Button label="Save changes" onPress={save} style={styles.action} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 12, paddingBottom: 12 },
  fields: { gap: spacing.md },
  measurements: { gap: 6 },
  measurement: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.inset,
    gap: 2,
  },
  measurementSelected: { borderColor: colors.accent, backgroundColor: colors.accentMuted },
  measureLabel: { ...typography.row, color: colors.text },
  measureHint: { ...typography.caption, color: colors.textMuted },
  mediaHint: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textFaint,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    lineHeight: 15,
  },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
