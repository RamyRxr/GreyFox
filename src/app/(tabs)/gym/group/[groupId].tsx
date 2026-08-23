import { useLocalSearchParams, useRouter } from 'expo-router';
import { BarbellIcon } from 'phosphor-react-native';

import {
  AddButton, Card, CardLabel, EmptyState, Row, Screen, ScreenHeader,
} from '@/components';
import { useBestWeights, useExercisesByGroup, useMuscleGroups } from '@/features/gym';
import { formatKg } from '@/lib';
import { colors } from '@/theme';

/**
 * `exercise-list` — the exercises filed under one muscle group.
 *
 * Each row leads with the one number you arrive wanting: the heaviest set ever
 * logged for that exercise. The equipment type sits underneath, where it is
 * useful without being the headline.
 */
export default function ExerciseListScreen() {
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();

  const group = useMuscleGroups().find((item) => item.id === groupId);
  const list = useExercisesByGroup(groupId ?? '');
  const best = useBestWeights();

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        subtitle={`Gym · ${list.length} exercise${list.length === 1 ? '' : 's'}`}
        title={group?.name ?? 'Exercises'}
      />

      <Card>
        <CardLabel>Exercises</CardLabel>
        {list.length === 0 ? (
          <EmptyState
            icon={<BarbellIcon size={28} color={colors.textFaint} />}
            title="Nothing here yet"
            hint="Your library starts empty on purpose — add the exercises you actually do."
          />
        ) : (
          list.map((exercise) => (
            <Row
              key={exercise.id}
              label={exercise.name}
              sub={exercise.equipment ?? undefined}
              value={best[exercise.id] ? formatKg(best[exercise.id]) : '—'}
              onPress={() => router.push(`/gym/exercise/${exercise.id}`)}
            />
          ))
        )}
      </Card>

      <AddButton label="Add exercise" onPress={() => router.push('/gym/exercise/new')} />
    </Screen>
  );
}
