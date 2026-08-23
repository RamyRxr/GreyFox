import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { BarbellIcon } from 'phosphor-react-native';

import {
  AddButton, Card, CardLabel, EmptyState, Row, Screen, ScreenHeader,
} from '@/components';
import { useExercises, useGymActions, useWorkoutTemplates } from '@/features/gym';
import { colors, spacing, typography } from '@/theme';

/**
 * Workout templates, inside the Gym tab.
 *
 * These used to live only in Settings, so tapping "Workout templates" from the
 * library threw the user into a different tab. A template is a piece of the
 * exercise library, not a preference — it belongs here, next to the exercises
 * it is built from.
 */
export default function TemplatesScreen() {
  const router = useRouter();
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const { startWorkoutFromTemplate } = useGymActions();

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        title="Templates"
        subtitle={`Gym · ${templates.length} saved`}
      />

      {templates.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BarbellIcon size={28} color={colors.textFaint} />}
            title="No templates yet"
            hint="A template is a named list of exercises you repeat — Push Day, Pull Day."
          />
        </Card>
      ) : (
        templates.map((template) => (
          <Card key={template.id}>
            <CardLabel
              action={
                <Text
                  style={styles.start}
                  onPress={() => {
                    startWorkoutFromTemplate(template.id);
                    router.push('/today/workout');
                  }}
                >
                  Start
                </Text>
              }
            >
              {template.name}
            </CardLabel>

            {template.exerciseIds.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyText}>
                  Empty — add exercises and they run in this order.
                </Text>
              </View>
            ) : (
              template.exerciseIds.map((id, index) => (
                <Row
                  key={id}
                  label={byId.get(id)?.name ?? 'Exercise'}
                  sub={byId.get(id)?.equipment ?? undefined}
                  value={String(index + 1)}
                  onPress={() => router.push(`/gym/exercise/${id}`)}
                />
              ))
            )}
          </Card>
        ))
      )}

      <AddButton label="New template" />

      <Text style={styles.note}>
        Starting a template fills today's workout with its exercises, in order.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  start: { ...typography.label, color: colors.accent },
  empty: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  emptyText: { ...typography.caption, color: colors.textMuted },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
