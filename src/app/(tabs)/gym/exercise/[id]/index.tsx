import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';

import { ExerciseDetailSheet, SessionDetailSheet } from '@/components';
import {
  measurementBasis, useExercise, useExerciseHistory, useExerciseMedia,
  useMeasurementOptions, useMediaActions, useMuscleGroups,
} from '@/features/gym';
import { useSettings } from '@/features/settings';
import { colors } from '@/theme';

/**
 * `exercise-detail` — the Gym tab's route into one exercise.
 *
 * The screen itself is `ExerciseDetailSheet`, rendered `inline` so it fills
 * the route instead of opening a window inside it. Settings renders the same
 * component as a window; this is the one place the two entry points differ,
 * and it is one prop rather than two screens that drift apart.
 */
export default function ExerciseDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const exercise = useExercise(id);
  const groups = useMuscleGroups();
  const measurementOptions = useMeasurementOptions();
  const history = useExerciseHistory(exercise?.id);
  const media = useExerciseMedia(id);
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();
  const settings = useSettings();

  const [openDate, setOpenDate] = useState<string | null>(null);
  const session = history.find((entry) => entry.date === openDate) ?? null;

  const groupName = groups.find((group) => group.id === exercise?.muscleGroupId)?.name ?? 'Gym';
  const measurement = measurementOptions.find(
    (option) => option.id === exercise?.measurementKind,
  );

  return (
    <View style={styles.screen}>
      <ExerciseDetailSheet
        inline
        visible
        exercise={exercise ?? null}
        groupName={groupName}
        measurementName={measurement?.name ?? 'kg'}
        basis={measurementBasis(measurementOptions, exercise?.measurementKind ?? '')}
        media={media}
        history={history}
        restSeconds={settings.restTimerSeconds}
        onClose={() => router.back()}
        onEdit={() => router.push(`/gym/exercise/${id}/edit`)}
        onAddMedia={(kind, uri) => id && addExerciseMedia(id, kind, uri)}
        onRemoveMedia={(mediaId) => id && removeExerciseMedia(id, mediaId)}
        onOpenSession={setOpenDate}
      />

      {/* A window over the page, the same as it is over the Settings sheet. */}
      <SessionDetailSheet
        visible={openDate !== null}
        exerciseName={exercise?.name ?? 'Exercise'}
        entry={session}
        restSeconds={settings.restTimerSeconds}
        onClose={() => setOpenDate(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
});
