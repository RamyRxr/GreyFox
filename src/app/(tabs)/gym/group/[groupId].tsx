import { useLocalSearchParams, useRouter } from 'expo-router';
import { BarbellIcon } from 'phosphor-react-native';

import {
  AddButton, Card, CardLabel, EmptyState, Row, Screen, ScreenHeader,
} from '@/components';
import { exercises, muscleGroups } from '@/mocks';
import { colors } from '@/theme';

/** `exercise-list` — the exercises filed under one muscle group. */
export default function ExerciseListScreen() {
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();

  const group = muscleGroups.find((item) => item.id === groupId);
  const list = exercises.filter((exercise) => exercise.muscleGroupId === groupId);

  return (
    <Screen>
      <ScreenHeader
        back
        kicker={`Gym · ${list.length} exercise${list.length === 1 ? '' : 's'}`}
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
              onPress={() => router.push(`/gym/exercise/${exercise.id}`)}
            />
          ))
        )}
      </Card>

      <AddButton label="Add exercise" onPress={() => router.push('/gym/exercise/new')} />
    </Screen>
  );
}
