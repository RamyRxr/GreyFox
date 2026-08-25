import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { ImageIcon, PlusIcon, VideoCameraIcon } from 'phosphor-react-native';

import {
  Button, Card, CardLabel, Chip, ChipRow, Field, Screen, ScreenHeader,
} from '@/components';
import { useGymActions, useMuscleGroups } from '@/features/gym';
import { colors, radius, spacing, typography } from '@/theme';
import type { MeasurementKind } from '@/types';

const MEASUREMENTS: { kind: MeasurementKind; label: string; hint: string }[] = [
  { kind: 'weight_reps', label: 'kg × reps', hint: 'Barbell, dumbbell, machine' },
  { kind: 'bodyweight', label: 'Bodyweight', hint: 'Push-ups, pull-ups' },
  { kind: 'bodyweight_plus', label: 'Bodyweight + kg', hint: 'Weighted dips or pull-ups' },
];

/**
 * `exercise-new` — create a library entry.
 *
 * `measurementKind` is the field that matters most and is easiest to skip past.
 * It decides whether a logged weight means the total load or only the plates
 * added to bodyweight, which decides whether weekly volume means anything.
 */
export default function NewExerciseScreen() {
  const router = useRouter();
  const groups = useMuscleGroups();
  // The category is chosen before this screen opens, so it arrives as a param
  // rather than defaulting to whichever group happens to be first.
  const { groupId: initialGroup } = useLocalSearchParams<{ groupId?: string }>();
  const { addExercise } = useGymActions();

  const [name, setName] = useState('');
  const [groupId, setGroupId] = useState(initialGroup ?? groups[0]?.id ?? '');
  const [measurementKind, setMeasurementKind] = useState<MeasurementKind>('weight_reps');
  const [equipment, setEquipment] = useState('');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');

  const save = () => {
    if (name.trim().length === 0) {
      Alert.alert('Name required', 'Give the exercise a name before saving.');
      return;
    }
    addExercise({
      name: name.trim(), muscleGroupId: groupId, equipment: equipment.trim(),
      description: description.trim(), videoUrl: videoUrl.trim(), measurementKind,
    });
    router.back();
  };

  return (
    <Screen>
      <ScreenHeader variant="modal" subtitle="Gym" title="New exercise" />

      <Card>
        <CardLabel>Details</CardLabel>
        <View style={[styles.pad, styles.fields]}>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Weighted Dips" />
          <Field
            label="Equipment" value={equipment} onChangeText={setEquipment}
            placeholder="Bodyweight + belt"
          />
          {/*
            The description belongs with the name and equipment, not stranded
            at the bottom of the screen below the media slots — form cues are
            the thing you forget between sessions, so they should be as easy to
            write as the name.
          */}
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
        <CardLabel>Media</CardLabel>
        <View style={[styles.pad, styles.media]}>
          <MediaSlot icon={<ImageIcon size={18} color={colors.textMuted} />} label="Photo" />
          <MediaSlot icon={<VideoCameraIcon size={18} color={colors.textMuted} />} label="Video" />
          <MediaSlot icon={<PlusIcon size={18} color={colors.textMuted} />} label="Add" />
        </View>
        <Text style={styles.mediaHint}>
          Save the exercise first, then add photos and videos from its edit
          screen — they attach to an exercise that exists.
        </Text>
      </Card>

      <Button label="Save exercise" onPress={save} />
    </Screen>
  );
}

function MediaSlot({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.slot}>
      {icon}
      <Text style={styles.slotLabel}>{label}</Text>
    </View>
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
  media: { flexDirection: 'row', gap: spacing.sm },
  slot: {
    flex: 1,
    height: 72,
    borderRadius: radius.xl,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    opacity: 0.5,
  },
  slotLabel: { ...typography.caption, color: colors.textMuted },
  mediaHint: {
    ...typography.caption,
    color: colors.textFaint,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    lineHeight: 15,
  },
});
