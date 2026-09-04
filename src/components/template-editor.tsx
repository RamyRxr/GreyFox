import { useState } from 'react';
import {
  StyleSheet, Text, View, Pressable, Modal, ScrollView,
} from 'react-native';
import { CaretLeftIcon } from 'phosphor-react-native';

import { TextField } from './text-field';
import { Card, CardLabel } from './card';
import { useTemplateActions } from '@/features/gym';
import { colors, spacing, radius, typography } from '@/theme';
import type { WorkoutTemplate } from '@/types';

interface Props {
  visible: boolean;
  template?: WorkoutTemplate;
  onClose: () => void;
  onSave?: () => void;
}

export function TemplateEditor({
  visible, template, onClose, onSave,
}: Props) {
  const isEditing = !!template;
  const { addTemplate, renameTemplate } = useTemplateActions();

  const [name, setName] = useState(template?.name || '');
  const [description, setDescription] = useState(template?.description || '');
  const [plannedMinutes, setPlannedMinutes] = useState(
    template?.plannedMinutes?.toString() || '',
  );

  const handleSave = () => {
    if (!name.trim()) return;

    if (isEditing && template) {
      renameTemplate(template.id, {
        name: name.trim(),
        description: description.trim(),
        plannedMinutes: plannedMinutes ? parseInt(plannedMinutes, 10) : undefined,
      });
    } else {
      addTemplate({
        name: name.trim(),
        description: description.trim(),
        exerciseIds: [],
        plannedMinutes: plannedMinutes ? parseInt(plannedMinutes, 10) : undefined,
      });
    }

    if (onSave) onSave();
    onClose();
  };

  const handleDiscard = () => {
    setName(template?.name || '');
    setDescription(template?.description || '');
    setPlannedMinutes(template?.plannedMinutes?.toString() || '');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleDiscard}>
      <View style={styles.container}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <Pressable onPress={handleDiscard} hitSlop={10}>
              <CaretLeftIcon size={24} color={colors.text} weight="bold" />
            </Pressable>
            <Text style={styles.headerTitle}>
              {isEditing ? 'Edit Template' : 'Create Template'}
            </Text>
          </View>

          {/* Form */}
          <Card>
            <CardLabel>Template Details</CardLabel>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Template Name *</Text>
              <TextField
                value={name}
                onChangeText={setName}
                placeholder="e.g., Push Day, Pull Day"
                style={styles.field}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Description</Text>
              <TextField
                value={description}
                onChangeText={setDescription}
                placeholder="What this template is for"
                multiline
                style={[styles.field, styles.fieldLarge]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Planned Duration (minutes)</Text>
              <TextField
                value={plannedMinutes}
                onChangeText={setPlannedMinutes}
                placeholder="e.g., 45"
                keyboardType="number-pad"
                style={styles.field}
              />
            </View>
          </Card>

          {isEditing && (
            <View style={styles.infoBox}>
              <Text style={styles.infoLabel}>This template contains:</Text>
              <Text style={styles.infoValue}>
                {template?.exerciseIds.length || 0} exercises
              </Text>
            </View>
          )}

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable
              style={[styles.button, styles.buttonSecondary]}
              onPress={handleDiscard}
            >
              <Text style={styles.buttonSecondaryText}>Discard</Text>
            </Pressable>

            <Pressable
              style={[
                styles.button,
                styles.buttonPrimary,
                !name.trim() && styles.buttonDisabled,
              ]}
              onPress={handleSave}
              disabled={!name.trim()}
            >
              <Text style={styles.buttonPrimaryText}>
                {isEditing ? 'Save Changes' : 'Create Template'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.spacer} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  fieldGroup: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  field: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.inset,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    color: colors.text,
    fontSize: 14,
  },
  fieldLarge: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  infoBox: {
    marginHorizontal: spacing.lg,
    marginVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  infoLabel: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  infoValue: {
    fontSize: 14,
    color: colors.accent,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  button: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  buttonPrimary: {
    backgroundColor: colors.accent,
  },
  buttonPrimaryText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  buttonSecondary: {
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  buttonSecondaryText: {
    color: colors.text,
    fontWeight: '600',
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  spacer: {
    height: spacing.xl,
  },
});
