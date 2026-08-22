import { useLocalSearchParams, useRouter } from 'expo-router';
import { BarbellIcon } from 'phosphor-react-native';

import {
  AddButton, Card, CardLabel, EmptyState, Row, Screen, ScreenHeader,
} from '@/components';
import { useExercisesByGroup, useLastPerformed, useMuscleGroups } from '@/features/gym';
import { formatKg, relativeDay } from '@/lib';
import { colors } from '@/theme';

/** `exercise-list` — the exercises filed under one muscle group. */
export default function ExerciseListScreen() {
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();

  const group = useMuscleGroups().find((item) => item.id === groupId);
  const list = useExercisesByGroup(groupId ?? '');

  return (
    <Screen>
      <ScreenHeader
        variant="page"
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
            <ExerciseRow
              key={exercise.id}
              id={exercise.id}
              name={exercise.name}
              equipment={exercise.equipment}
              onPress={() => router.push(`/gym/exercise/${exercise.id}`)}
            />
          ))
        )}
      </Card>

      <AddButton label="Add exercise" onPress={() => router.push('/gym/exercise/new')} />
    </Screen>
  );
}

/**
 * A library row.
 *
 * The subtitle used to be the equipment type, which almost never changes and
 * is rarely what you need. "3 days ago · 77.5 kg" is the thing you actually
 * want to know before tapping in.
 */
function ExerciseRow({
  id, name, equipment, onPress,
}: {
  id: string;
  name: string;
  equipment: string | null;
  onPress: () => void;
}) {
  const last = useLastPerformed(id);
  return (
    <Row
      label={name}
      sub={last ? `${relativeDay(last.date)} · ${equipment ?? 'no equipment'}` : equipment ?? undefined}
      value={last ? formatKg(last.topKg) : undefined}
      onPress={onPress}
    />
  );
}
