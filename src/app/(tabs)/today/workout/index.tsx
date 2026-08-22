import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BarbellIcon, CheckCircleIcon, CircleIcon } from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, ProgressBar, Row, Screen, ScreenHeader,
} from '@/components';
import { todayWorkout, workoutTemplates } from '@/mocks';
import { colors, spacing, typography } from '@/theme';

/**
 * `workout-empty` and `workout-active` are one route.
 *
 * The prototype draws them as two screens, but they are the same screen before
 * and after exercises exist — so this renders an empty state or the list,
 * rather than duplicating the header, tab bar and actions in two files.
 */
export default function WorkoutScreen() {
  const router = useRouter();
  // Starts populated so the built screen matches the prototype; toggled here
  // only so the empty state is reachable during the UI pass.
  const [started, setStarted] = useState(true);

  const rows = todayWorkout.rows;
  const done = rows.filter((row) => row.done).length;

  if (!started) {
    return (
      <Screen>
        <ScreenHeader back kicker="Tuesday · Aug 19" title="Today's workout" />
        <Card>
          <EmptyState
            icon={<BarbellIcon size={30} color={colors.textFaint} />}
            title="No exercises yet"
            hint="Start from one of your templates, or add exercises one at a time."
          />
        </Card>
        <View style={styles.actions}>
          {workoutTemplates.map((template) => (
            <Button
              key={template.id}
              variant="secondary"
              label={`Start ${template.name}`}
              onPress={() => setStarted(true)}
            />
          ))}
          <AddButton label="Add exercise" onPress={() => setStarted(true)} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        back
        kicker={`${todayWorkout.templateName} · ${done}/${rows.length} done`}
        title="Today's workout"
      />

      <Card>
        <CardLabel>Progress</CardLabel>
        <View style={styles.progressWrap}>
          <ProgressBar progress={done / rows.length} />
        </View>
        {rows.map((row) => (
          <Row
            key={row.exerciseId}
            label={row.name}
            sub={row.done ?? (row.last ? `Last: ${row.last}` : 'Tap to log')}
            icon={
              row.done ? (
                <CheckCircleIcon size={18} color={colors.accent} weight="fill" />
              ) : (
                <CircleIcon size={18} color={colors.textFaint} />
              )
            }
            onPress={() => router.push(`/today/workout/${row.exerciseId}`)}
          />
        ))}
      </Card>

      <AddButton label="Add exercise" />
      <Button label="Finish workout" />
      <Text style={styles.hint}>
        Finishing stamps the session so it stops appearing as in progress.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  progressWrap: { paddingHorizontal: 12, paddingBottom: spacing.md },
  hint: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
});
