import { ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretLeftIcon } from 'phosphor-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Screen } from '@/components';
import { TextField } from '@/components/text-field';
import { Card, CardLabel } from '@/components/card';
import { useExercise, useGymActions, useMuscleGroups } from '@/features/gym';
import { colors, spacing, typography, radius } from '@/theme';

export default function ExerciseEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const exercise = useExercise(id);
  const groups = useMuscleGroups();
  const { updateExercise } = useGymActions();

  const [name, setName] = useState(exercise?.name || '');
  const [equipment, setEquipment] = useState(exercise?.equipment || '');
  const [description, setDescription] = useState(exercise?.description || '');

  if (!exercise) {
    return (
      <Screen>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Exercise not found</Text>
        </View>
      </Screen>
    );
  }

  const handleSave = () => {
    if (!name.trim()) return;
    updateExercise(exercise.id, {
      ...exercise,
      name: name.trim(),
      equipment: equipment.trim(),
      description: description.trim(),
    });
    router.back();
  };

  const handleDiscard = () => {
    router.back();
  };

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={handleDiscard} hitSlop={10}>
            <CaretLeftIcon size={24} color={colors.text} weight="bold" />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Exercise</Text>
        </View>

        <Card>
          <CardLabel>Exercise Details</CardLabel>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Name *</Text>
            <TextField
              value={name}
              onChangeText={setName}
              placeholder="Exercise name"
              style={styles.field}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Equipment</Text>
            <TextField
              value={equipment}
              onChangeText={setEquipment}
              placeholder="e.g., Barbell, Dumbbell"
              style={styles.field}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Description</Text>
            <TextField
              value={description}
              onChangeText={setDescription}
              placeholder="How to perform this exercise"
              multiline
              style={[styles.field, styles.fieldLarge]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Muscle Group</Text>
            <Text style={styles.fieldValue}>
              {groups.find((g) => g.id === exercise.muscleGroupId)?.name || 'Unknown'}
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Measurement Type</Text>
            <Text style={styles.fieldValue}>
              {exercise.measurementKind === 'bodyweight' ? 'Bodyweight' : 'Weight & Reps'}
            </Text>
          </View>
        </Card>

        <View style={styles.actions}>
          <Pressable
            style={[styles.button, styles.buttonSecondary]}
            onPress={handleDiscard}
          >
            <Text style={styles.buttonSecondaryText}>Discard</Text>
          </Pressable>

          <Pressable
            style={[styles.button, styles.buttonPrimary]}
            onPress={handleSave}
          >
            <Text style={styles.buttonPrimaryText}>Save Changes</Text>
          </Pressable>
        </View>

        <View style={styles.spacer} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  fieldGroup: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  field: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.inset,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    color: colors.text,
    fontSize: 14,
  },
  fieldLarge: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  fieldValue: {
    fontSize: 14,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  button: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  buttonPrimary: {
    backgroundColor: colors.accent,
  },
  buttonPrimaryText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  buttonSecondary: {
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  buttonSecondaryText: {
    color: colors.text,
    fontWeight: '600',
    fontSize: 14,
  },
  spacer: {
    height: spacing.xl,
  },
});
