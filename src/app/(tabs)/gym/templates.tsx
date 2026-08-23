import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  BarbellIcon, DotsSixVerticalIcon, PencilSimpleIcon, PlayIcon, PlusIcon, TrashIcon,
} from 'phosphor-react-native';

import {
  AddButton, Button, Card, EmptyState, ExercisePicker, NameDialog, Screen, ScreenHeader,
} from '@/components';
import {
  useExercises, useGymActions, useMuscleGroups, useTemplateActions, useWorkoutTemplates,
} from '@/features/gym';
import { colors, radius, spacing, typography } from '@/theme';
import type { Exercise, MuscleGroup, WorkoutTemplate } from '@/types';

/**
 * Workout templates, inside the Gym tab.
 *
 * A template is a piece of the exercise library, not a preference, so it lives
 * here rather than in Settings.
 *
 * Editing happens in place: the name becomes a field, exercises gain remove
 * buttons, and the whole thing saves without ever leaving the list. A template
 * is a short ordered list — pushing a screen to rename it is more navigation
 * than the task deserves.
 */
export default function TemplatesScreen() {
  const router = useRouter();
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const groups = useMuscleGroups();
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
            groups={groups}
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
  groups: MuscleGroup[];
  onStart: () => void;
  onOpenExercise: (id: string) => void;
}

function TemplateCard({
  template, exercises, groups, onStart, onOpenExercise,
}: CardProps) {
  const {
    renameTemplate, deleteTemplate, addExerciseToTemplate, removeExerciseFromTemplate,
  } = useTemplateActions();

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(template.name);
  const [picking, setPicking] = useState(false);

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const chosen = template.exerciseIds
    .map((id) => byId.get(id))
    .filter((exercise): exercise is Exercise => exercise !== undefined);

  const startEditing = () => {
    setDraftName(template.name);
    setEditing(true);
  };

  const save = () => {
    const name = draftName.trim();
    if (name.length > 0 && name !== template.name) renameTemplate(template.id, name);
    setEditing(false);
  };

  return (
    <Card highlighted={editing}>
      <View style={styles.head}>
        {editing ? (
          // The title itself becomes the field — no separate rename dialog to
          // open, and no doubt about which name you are editing.
          <TextInput
            style={styles.nameInput}
            value={draftName}
            onChangeText={setDraftName}
            placeholder="Template name"
            placeholderTextColor={colors.textFaint}
            autoFocus
            selectTextOnFocus
            accessibilityLabel="Template name"
          />
        ) : (
          <Text style={styles.name}>{template.name}</Text>
        )}

        {!editing && chosen.length > 0 ? (
          <Pressable
            onPress={onStart}
            hitSlop={10}
            style={styles.start}
            accessibilityRole="button"
            accessibilityLabel={`Start ${template.name}`}
          >
            <PlayIcon size={13} color={colors.accent} weight="fill" />
            <Text style={styles.startLabel}>Start</Text>
          </Pressable>
        ) : null}
      </View>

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
          <Pressable
            style={styles.addExercise}
            onPress={() => setPicking(true)}
            accessibilityRole="button"
          >
            <PlusIcon size={13} color={colors.accent} />
            <Text style={styles.addExerciseLabel}>Add exercises</Text>
          </Pressable>

          <View style={styles.editRow}>
            <Button
              variant="danger"
              label="Delete"
              onPress={() => deleteTemplate(template.id)}
              style={styles.editButton}
            />
            <Button label="Save" onPress={save} style={styles.editButton} />
          </View>
        </View>
      ) : (
        // The edit affordance sits at the foot of the card, centred, so it
        // reads as an action on the whole template rather than on its title.
        <Pressable
          style={styles.editBar}
          onPress={startEditing}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${template.name}`}
        >
          <PencilSimpleIcon size={13} color={colors.textSecondary} />
          <Text style={styles.editBarLabel}>Edit template</Text>
        </Pressable>
      )}

      <ExercisePicker
        visible={picking}
        exercises={exercises}
        groups={groups}
        excludeIds={template.exerciseIds}
        onCancel={() => setPicking(false)}
        onConfirm={(ids) => {
          ids.forEach((id) => addExerciseToTemplate(template.id, id));
          setPicking(false);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  name: { flex: 1, ...typography.title, fontSize: 17, color: colors.text },
  nameInput: {
    flex: 1,
    ...typography.title,
    fontSize: 17,
    color: colors.text,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '55',
  },
  startLabel: { ...typography.caption, color: colors.accent, fontWeight: '600' },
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
  editBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  editBarLabel: { ...typography.label, color: colors.textSecondary },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
