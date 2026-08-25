import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Button, Card, CardLabel, Chip, ChipRow, EmptyState, Field, MediaStrip, Screen,
  ScreenHeader,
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
 * Edit an exercise.
 *
 * Deliberately a separate screen from `exercise-new` rather than one form with
 * a mode flag: the two differ in more than their submit button — this one can
 * archive, and it opens on values instead of placeholders.
 *
 * Archiving rather than deleting, because an exercise with months of sets
 * behind it would take that history with it. It also drops out of any template
 * that referenced it, so no template is left pointing at nothing.
 */
export default function EditExerciseScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useExercise(id);
  const groups = useMuscleGroups();
  const { updateExercise, archiveExercise } = useGymActions();
  const media = useExerciseMedia(id);
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();

  const [name, setName] = useState(exercise?.name ?? '');
  const [groupId, setGroupId] = useState(exercise?.muscleGroupId ?? groups[0]?.id ?? '');
  const [equipment, setEquipment] = useState(exercise?.equipment ?? '');
  const [description, setDescription] = useState(exercise?.description ?? '');
  const [videoUrl, setVideoUrl] = useState(exercise?.videoUrl ?? '');
  const [measurementKind, setMeasurementKind] = useState<MeasurementKind>(
    exercise?.measurementKind ?? 'weight_reps',
  );

  if (!exercise || !id) {
    return (
      <Screen>
        <ScreenHeader variant="modal" title="Edit exercise" subtitle="Gym" />
        <Card><EmptyState title="Exercise not found" /></Card>
      </Screen>
    );
  }

  const save = () => {
    if (name.trim().length === 0) {
      Alert.alert('Name required', 'Give the exercise a name before saving.');
      return;
    }
    updateExercise(id, {
      name: name.trim(),
      muscleGroupId: groupId,
      equipment: equipment.trim(),
      description: description.trim(),
      videoUrl: videoUrl.trim(),
      measurementKind,
    });
    router.back();
  };

  const archive = () =>
    Alert.alert(
      `Archive ${exercise.name}?`,
      'It disappears from the library and from any template, but every set you have logged against it stays in your history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: () => {
            archiveExercise(id);
            router.dismissTo('/gym');
          },
        },
      ],
    );

  return (
    <Screen>
      <ScreenHeader variant="modal" title="Edit exercise" subtitle={exercise.name} />

      <Card>
        <CardLabel>Details</CardLabel>
        <View style={[styles.pad, styles.fields]}>
          <Field label="Name" value={name} onChangeText={setName} />
          <Field
            label="Equipment" value={equipment} onChangeText={setEquipment}
            placeholder="Bodyweight + belt"
          />
          <Field
            label="Description" multiline value={description} onChangeText={setDescription}
            placeholder="Lean forward, elbows ~45°, full depth."
          />
          {/*
            A link rather than a hosted clip: a photo cannot show tempo or bar
            path, and video storage is not something a local-first app should
            take on.
          */}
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
          onAdd={(kind, uri) => id && addExerciseMedia(id, kind, uri)}
          onRemove={(mediaId) => id && removeExerciseMedia(id, mediaId)}
        />
      </Card>

      <Button label="Save changes" onPress={save} />
      <Button variant="danger" label={`Archive ${exercise.name}`} onPress={archive} />

      <Text style={styles.note}>
        Archiving keeps every set you have logged. Nothing is ever deleted.
      </Text>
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
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
