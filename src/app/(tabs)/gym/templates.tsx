import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BarbellIcon, DotsSixVerticalIcon, PencilSimpleIcon, PlayIcon, PlusIcon, TrashIcon,
} from 'phosphor-react-native';

import {
  AddButton, Button, Card, CardLabel, EmptyState, NameDialog, Row, Screen, ScreenHeader,
} from '@/components';
import {
  useExercises, useGymActions, useTemplateActions, useWorkoutTemplates,
} from '@/features/gym';
import { colors, radius, spacing, typography } from '@/theme';
import type { Exercise, WorkoutTemplate } from '@/types';

/**
 * Workout templates, inside the Gym tab.
 *
 * These used to live only in Settings, so tapping "Workout templates" from the
 * library threw the user into a different tab. A template is a piece of the
 * exercise library, not a preference.
 *
 * Each template edits in place rather than on its own screen: a template is a
 * short ordered list, and pushing a screen to add one exercise to it is more
 * navigation than the task deserves.
 */
export default function TemplatesScreen() {
  const router = useRouter();
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const { startWorkoutFromTemplate } = useGymActions();
  const { addTemplate } = useTemplateActions();

  const [creating, setCreating] = useState(false);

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
          <TemplateCard
            key={template.id}
            template={template}
            exercises={exercises}
            onStart={() => {
              startWorkoutFromTemplate(template.id);
              router.push('/today/workout');
            }}
            onOpenExercise={(id) => router.push(`/gym/exercise/${id}`)}
          />
        ))
      )}

      <AddButton label="New template" onPress={() => setCreating(true)} />

      <Text style={styles.note}>
        Starting a template fills today's workout with its exercises, in order.
      </Text>

      <NameDialog
        visible={creating}
        title="New template"
        label="Name"
        placeholder="Pull Day"
        onCancel={() => setCreating(false)}
        onSubmit={(name) => {
          addTemplate(name);
          setCreating(false);
        }}
      />
    </Screen>
  );
}

interface CardProps {
  template: WorkoutTemplate;
  exercises: Exercise[];
  onStart: () => void;
  onOpenExercise: (id: string) => void;
}

function TemplateCard({ template, exercises, onStart, onOpenExercise }: CardProps) {
  const {
    renameTemplate, deleteTemplate, addExerciseToTemplate, removeExerciseFromTemplate,
  } = useTemplateActions();

  const [editing, setEditing] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [picking, setPicking] = useState(false);

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const chosen = template.exerciseIds
    .map((id) => byId.get(id))
    .filter((exercise): exercise is Exercise => exercise !== undefined);
  const available = exercises.filter(
    (exercise) => !template.exerciseIds.includes(exercise.id),
  );

  return (
    <Card>
      <CardLabel
        action={
          <View style={styles.actions}>
            <Pressable
              onPress={() => setEditing((value) => !value)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${template.name}`}
            >
              <Text style={styles.action}>{editing ? 'Done' : 'Edit'}</Text>
            </Pressable>
            {!editing && chosen.length > 0 ? (
              <Pressable
                onPress={onStart}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Start ${template.name}`}
              >
                <PlayIcon size={14} color={colors.accent} weight="fill" />
              </Pressable>
            ) : null}
          </View>
        }
      >
        {template.name}
      </CardLabel>

      {chosen.length === 0 ? (
        <Text style={styles.empty}>
          Empty — add exercises and they run in this order.
        </Text>
      ) : (
        chosen.map((exercise, index) => (
          <View key={exercise.id} style={styles.exerciseRow}>
            {editing ? (
              <DotsSixVerticalIcon size={15} color={colors.textFaint} />
            ) : (
              <Text style={styles.order}>{index + 1}</Text>
            )}

            <Pressable
              style={styles.exerciseBody}
              onPress={() => (editing ? undefined : onOpenExercise(exercise.id))}
              accessibilityRole="button"
            >
              <Text style={styles.exerciseName} numberOfLines={1}>{exercise.name}</Text>
              <Text style={styles.exerciseSub} numberOfLines={1}>
                {exercise.equipment ?? 'No equipment'}
              </Text>
            </Pressable>

            {editing ? (
              <Pressable
                onPress={() => removeExerciseFromTemplate(template.id, exercise.id)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${exercise.name}`}
              >
                <TrashIcon size={15} color={colors.warm} />
              </Pressable>
            ) : null}
          </View>
        ))
      )}

      {editing ? (
        <View style={styles.editTools}>
          {picking ? (
            <View style={styles.picker}>
              {available.length === 0 ? (
                <Text style={styles.empty}>Every exercise is already in here.</Text>
              ) : (
                available.map((exercise) => (
                  <Row
                    key={exercise.id}
                    label={exercise.name}
                    sub={exercise.equipment ?? undefined}
                    onPress={() => {
                      addExerciseToTemplate(template.id, exercise.id);
                      setPicking(false);
                    }}
                  />
                ))
              )}
            </View>
          ) : (
            <Pressable
              style={styles.addExercise}
              onPress={() => setPicking(true)}
              accessibilityRole="button"
            >
              <PlusIcon size={13} color={colors.accent} />
              <Text style={styles.addExerciseLabel}>Add exercise</Text>
            </Pressable>
          )}

          <View style={styles.editRow}>
            <Button
              variant="secondary"
              label="Rename"
              icon={<PencilSimpleIcon size={14} color={colors.text} />}
              onPress={() => setRenaming(true)}
              style={styles.editButton}
            />
            <Button
              variant="danger"
              label="Delete"
              onPress={() => deleteTemplate(template.id)}
              style={styles.editButton}
            />
          </View>
        </View>
      ) : null}

      <NameDialog
        visible={renaming}
        title="Rename template"
        label="Name"
        placeholder={template.name}
        onCancel={() => setRenaming(false)}
        onSubmit={(name) => {
          renameTemplate(template.id, name);
          setRenaming(false);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  action: { ...typography.label, color: colors.accent },
  empty: {
    ...typography.caption,
    color: colors.textMuted,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  order: {
    ...typography.caption,
    color: colors.textFaint,
    width: 15,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  exerciseBody: { flex: 1, minWidth: 0, gap: 1 },
  exerciseName: { ...typography.row, color: colors.text },
  exerciseSub: { ...typography.caption, fontSize: 10, color: colors.textMuted },
  editTools: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    padding: spacing.md,
    gap: spacing.sm,
  },
  picker: { backgroundColor: colors.inset, borderRadius: radius.md, overflow: 'hidden' },
  addExercise: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.divider,
  },
  addExerciseLabel: { ...typography.label, color: colors.accent },
  editRow: { flexDirection: 'row', gap: spacing.sm },
  editButton: { flex: 1 },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
