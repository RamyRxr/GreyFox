import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ExerciseFormSheet } from '@/components';
import {
  useAddMeasurementOption, useAddMuscleGroup, useExercise, useExerciseMedia,
  useGymActions, useMeasurementOptions, useMediaActions, useMuscleGroups,
} from '@/features/gym';
import { colors } from '@/theme';

/**
 * `exercise-edit` — the Gym tab's route into the exercise form.
 *
 * Exactly the form used to create one, prefilled: same panels, same order,
 * same wording. See `ExerciseFormSheet`, which is the whole screen.
 */
export default function ExerciseEditScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const exercise = useExercise(id);
  const groups = useMuscleGroups();
  const measurementOptions = useMeasurementOptions();
  const addGroup = useAddMuscleGroup();
  const addMeasurement = useAddMeasurementOption();
  const media = useExerciseMedia(id);
  const { updateExercise } = useGymActions();
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();

  return (
    <View style={styles.screen}>
      <ExerciseFormSheet
        inline
        visible
        exercise={exercise ?? null}
        groups={groups}
        onAddGroup={addGroup}
        measurementOptions={measurementOptions}
        onAddMeasurement={addMeasurement}
        media={media}
        onAddMedia={(kind, uri) => id && addExerciseMedia(id, kind, uri)}
        onRemoveMedia={(mediaId) => id && removeExerciseMedia(id, mediaId)}
        onClose={() => router.back()}
        onSave={(values) => {
          if (id) updateExercise(id, values);
          router.back();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
});
