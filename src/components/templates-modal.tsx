import { useState, useMemo } from 'react';
import {
  Pressable, StyleSheet, Text, TextInput, View, ScrollView, Modal, Animated,
} from 'react-native';
import {
  CaretLeftIcon, PencilSimpleIcon, TrashIcon, PlusIcon, MinusIcon, XIcon,
} from 'phosphor-react-native';

import { SearchField } from './search-field';
import { Card } from './card';
import { Button } from './button';
import { useWorkoutTemplates, useTemplateActions, useExercises, useUpdateTemplate } from '@/features/gym';
import { useSettings } from '@/features/settings';
import { parseNumber } from '@/lib';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { WorkoutTemplate, Exercise } from '@/types';

const REST_STEP_MINUTES = 5;
const REST_MIN_SECONDS = 0;
const REST_MAX_SECONDS = 60 * 60;

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function TemplatesModal({ visible, onClose }: Props) {
  const templates = useWorkoutTemplates();
  const exercises = useExercises();
  const [searchText, setSearchText] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  const filtered = useMemo(
    () => templates.filter((t) => t.name.toLowerCase().includes(searchText.toLowerCase())),
    [templates, searchText],
  );

  const selectedTemplate = selectedTemplateId
    ? templates.find((t) => t.id === selectedTemplateId)
    : null;

  const scaleAnim = useState(new Animated.Value(0))[0];

  const handleBack = () => {
    setSelectedTemplateId(null);
    setSearchText('');
  };

  const handleClose = () => {
    handleBack();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {!selectedTemplate ? (
            <TemplateList
              templates={filtered}
              searchText={searchText}
              onSearchChange={setSearchText}
              onSelectTemplate={setSelectedTemplateId}
              onClose={handleClose}
            />
          ) : (
            <TemplateDetail
              template={selectedTemplate}
              exercises={exercises}
              onBack={handleBack}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

interface ListProps {
  templates: WorkoutTemplate[];
  searchText: string;
  onSearchChange: (text: string) => void;
  onSelectTemplate: (id: string) => void;
  onClose: () => void;
}

function TemplateList({
  templates, searchText, onSearchChange, onSelectTemplate, onClose,
}: ListProps) {
  return (
    <View style={styles.listContainer}>
      <View style={styles.header}>
        <Text style={styles.title}>Workout Templates</Text>
        <Pressable onPress={onClose} hitSlop={10}>
          <XIcon size={20} color={colors.text} />
        </Pressable>
      </View>

      <SearchField value={searchText} onChangeText={onSearchChange} placeholder="Search templates..." />

      <ScrollView style={styles.templatesList} showsVerticalScrollIndicator={false}>
        {templates.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {searchText ? 'No templates found' : 'No templates yet'}
            </Text>
          </View>
        ) : (
          templates.map((template) => (
            <Pressable
              key={template.id}
              onPress={() => onSelectTemplate(template.id)}
              style={styles.templateRow}
            >
              <View style={styles.templateInfo}>
                <Text style={styles.templateName}>{template.name}</Text>
                {template.description ? (
                  <Text style={styles.templateDesc} numberOfLines={1}>{template.description}</Text>
                ) : null}
                <Text style={styles.templateMeta}>
                  {template.exerciseIds.length} exercise
                  {template.exerciseIds.length !== 1 ? 's' : ''}
                  {template.plannedMinutes ? ` • ${template.plannedMinutes} min` : ''}
                </Text>
              </View>
              <CaretLeftIcon size={16} color={colors.textMuted} style={{ transform: [{ rotate: '180deg' }] }} />
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

interface DetailProps {
  template: WorkoutTemplate;
  exercises: Exercise[];
  onBack: () => void;
}

function TemplateDetail({ template, exercises, onBack }: DetailProps) {
  const { renameTemplate } = useTemplateActions();
  const updateTemplate = useUpdateTemplate();
  const settings = useSettings();

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(template.name);
  const [draftDescription, setDraftDescription] = useState(template.description);
  const [draftPlannedMinutes, setDraftPlannedMinutes] = useState(String(template.plannedMinutes ?? ''));
  const [draftRestSeconds, setDraftRestSeconds] = useState(String(template.restSeconds ?? ''));

  const byId = new Map(exercises.map((ex) => [ex.id, ex]));
  const chosen = template.exerciseIds
    .map((id) => byId.get(id))
    .filter((ex): ex is Exercise => ex !== undefined);

  const displayRestSeconds = template.restSeconds ?? settings.restTimerSeconds;
  const displayRestMinutes = Math.round(displayRestSeconds / 60);

  const handleRestChange = (text: string) => {
    setDraftRestSeconds(text);
  };

  const handleRestNudge = (byMinutes: number) => {
    const current = parseNumber(draftRestSeconds) ?? displayRestSeconds;
    const minutes = Math.round(current / 60);
    const newSeconds = Math.min(
      Math.max(Math.round((minutes + byMinutes) * 60), REST_MIN_SECONDS),
      REST_MAX_SECONDS,
    );
    setDraftRestSeconds(String(newSeconds));
  };

  const handleSave = () => {
    const name = draftName.trim();
    if (name && name !== template.name) {
      renameTemplate(template.id, name);
    }
    const plannedMin = parseNumber(draftPlannedMinutes);
    const restSec = parseNumber(draftRestSeconds);
    if (
      draftDescription !== template.description
      || plannedMin !== template.plannedMinutes
      || restSec !== template.restSeconds
    ) {
      updateTemplate(template.id, {
        ...template,
        description: draftDescription,
        plannedMinutes: plannedMin !== null ? plannedMin : template.plannedMinutes,
        restSeconds: restSec !== null ? restSec : template.restSeconds,
      });
    }
    setEditing(false);
  };

  return (
    <View style={styles.detailContainer}>
      <View style={styles.detailHeader}>
        <Pressable onPress={onBack} hitSlop={10}>
          <CaretLeftIcon size={20} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => setEditing(!editing)} hitSlop={10}>
          <PencilSimpleIcon size={20} color={colors.accent} />
        </Pressable>
      </View>

      <ScrollView style={styles.detailScroll} showsVerticalScrollIndicator={false}>
        {editing ? (
          <View style={styles.editForm}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Template name</Text>
              <TextInput
                style={styles.input}
                value={draftName}
                onChangeText={setDraftName}
                placeholderTextColor={colors.textFaint}
                autoFocus
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                value={draftDescription}
                onChangeText={setDraftDescription}
                placeholder="What is this workout for?"
                placeholderTextColor={colors.textFaint}
                multiline
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Planned duration (minutes)</Text>
              <TextInput
                style={styles.input}
                value={draftPlannedMinutes}
                onChangeText={setDraftPlannedMinutes}
                keyboardType="number-pad"
                placeholderTextColor={colors.textFaint}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Rest time (seconds)</Text>
              <View style={styles.restStepper}>
                <Pressable
                  style={styles.stepperButton}
                  onPress={() => handleRestNudge(-REST_STEP_MINUTES)}
                >
                  <MinusIcon size={14} color={colors.accent} weight="bold" />
                </Pressable>
                <TextInput
                  style={styles.restInput}
                  value={draftRestSeconds}
                  onChangeText={handleRestChange}
                  keyboardType="number-pad"
                />
                <Pressable
                  style={styles.stepperButton}
                  onPress={() => handleRestNudge(REST_STEP_MINUTES)}
                >
                  <PlusIcon size={14} color={colors.accent} weight="bold" />
                </Pressable>
              </View>
            </View>

            <View style={styles.actionButtons}>
              <Button variant="secondary" label="Cancel" onPress={() => setEditing(false)} />
              <Button label="Save" onPress={handleSave} />
            </View>
          </View>
        ) : (
          <View>
            <Card>
              <Text style={styles.detailName}>{template.name}</Text>
              {template.description ? (
                <Text style={styles.detailDesc}>{template.description}</Text>
              ) : null}
              <View style={styles.detailMeta}>
                <Text style={styles.metaItem}>
                  Rest time: {displayRestMinutes} min
                </Text>
                {template.plannedMinutes ? (
                  <Text style={styles.metaItem}>Planned: {template.plannedMinutes} min</Text>
                ) : null}
              </View>
            </Card>

            <Card>
              <Text style={styles.sectionTitle}>Exercises ({chosen.length})</Text>
              {chosen.length === 0 ? (
                <Text style={styles.emptyText}>No exercises in this template</Text>
              ) : (
                chosen.map((ex, index) => (
                  <View key={ex.id} style={styles.exerciseItem}>
                    <Text style={styles.exerciseOrder}>{index + 1}.</Text>
                    <View style={styles.exerciseBody}>
                      <Text style={styles.exerciseName}>{ex.name}</Text>
                      {ex.equipment ? (
                        <Text style={styles.exerciseSub}>{ex.equipment}</Text>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </Card>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    flex: 1,
    maxHeight: '90%',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  listContainer: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  templatesList: {
    flex: 1,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
  },
  templateInfo: {
    flex: 1,
    minWidth: 0,
  },
  templateName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  templateDesc: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: 4,
  },
  templateMeta: {
    fontSize: 12,
    color: colors.textFaint,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
  },
  detailContainer: {
    flex: 1,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  detailScroll: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  editForm: {
    paddingBottom: spacing.xl,
  },
  formGroup: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: layout.fieldHeight,
    fontSize: 15.5,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  multilineInput: {
    minHeight: layout.fieldHeight * 2,
    paddingVertical: spacing.md,
    textAlignVertical: 'top',
  },
  restStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepperButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  restInput: {
    flex: 1,
    textAlign: 'center',
    height: layout.fieldHeight,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  detailName: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  detailDesc: {
    fontSize: 14,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  detailMeta: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  metaItem: {
    fontSize: 13,
    color: colors.textMuted,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.md,
  },
  exerciseItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  exerciseOrder: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
    width: 20,
  },
  exerciseBody: {
    flex: 1,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.text,
  },
  exerciseSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
});
