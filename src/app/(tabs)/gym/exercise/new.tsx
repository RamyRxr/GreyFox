import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ExerciseFormSheet } from '@/components';
import {
  useAddMeasurementOption, useAddMuscleGroup, useGymActions, useMeasurementOptions,
  useMuscleGroups,
} from '@/features/gym';
import { colors } from '@/theme';

/**
 * `exercise-new` — the Gym tab's route into the exercise form.
 *
 * The category is chosen before this screen opens, so it arrives as a param
 * rather than defaulting to whichever group happens to be first.
 */
export default function NewExerciseScreen() {
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const groups = useMuscleGroups();
  const measurementOptions = useMeasurementOptions();
  const addGroup = useAddMuscleGroup();
  const addMeasurement = useAddMeasurementOption();
  const { addExercise } = useGymActions();

  return (
    <View style={styles.screen}>
      <ExerciseFormSheet
        inline
        visible
        exercise={null}
        groups={groups}
        onAddGroup={addGroup}
        measurementOptions={measurementOptions}
        onAddMeasurement={addMeasurement}
        initialGroupId={groupId}
        media={[]}
        onAddMedia={() => {}}
        onRemoveMedia={() => {}}
        onClose={() => router.back()}
        onSave={(values) => {
          addExercise(values);
          router.back();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
});
