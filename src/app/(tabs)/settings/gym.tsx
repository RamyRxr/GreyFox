import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretDownIcon, CaretUpIcon, MinusIcon, PlusIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';

import {
  Card, CardLabel, Row, Screen, ScreenHeader, TextField, TemplatesBrowser, CategoriesBrowser,
} from '@/components';
import { useMoveMuscleGroup, useMuscleGroups, useWorkoutTemplates } from '@/features/gym';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { parseNumber } from '@/lib';
import { colors, layout, radius, spacing, typography } from '@/theme';

/**
 * How much one tap of the stepper moves the rest timer.
 *
 * Five minutes, as asked for — a rest between sets is adjusted in coarse
 * jumps, not seconds. The box between the buttons still takes a typed number
 * for the times a preset is not what you want.
 */
const REST_STEP_MINUTES = 5;
/** A rest of zero is no rest; anything longer than an hour is not a rest. */
const REST_MIN_SECONDS = 0;
const REST_MAX_SECONDS = 60 * 60;

/** `settings-gym` — templates, the rest timer, and muscle groups. */
export default function GymSettingsScreen() {
  const [templatesVisible, setTemplatesVisible] = useState(false);
  const [categoriesVisible, setCategoriesVisible] = useState(false);
  const router = useRouter();
  const templates = useWorkoutTemplates();
  const groups = useMuscleGroups();
  const move = useMoveMuscleGroup();
  const settings = useSettings();
  const update = useUpdateSettings();

  const restMinutes = Math.round(settings.restTimerSeconds / 60);

  const setRest = (text: string) => {
    const minutes = parseNumber(text);
    if (minutes === null) return;
    const seconds = Math.min(
      Math.max(Math.round(minutes * 60), REST_MIN_SECONDS),
      REST_MAX_SECONDS,
    );
    update({ restTimerSeconds: seconds });
  };

  const nudgeRest = (byMinutes: number) =>
    setRest(String(Math.max(0, restMinutes + byMinutes)));

  const restText = String(restMinutes);
  const previewGroups = groups.slice(0, 3);

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="Gym" />

      {/* WORKOUT TEMPLATES */}
      <Card>
        <CardLabel>Workout templates</CardLabel>
        {templates.length > 0 ? (
          <>
            <View style={styles.previewGrid}>
              {templates.slice(0, 3).map((template) => (
                <View key={template.id} style={styles.previewCard}>
                  <Text style={styles.previewCardName}>{template.name}</Text>
                  <Text style={styles.previewCardSub}>
                    {template.exerciseIds.length} exercises
                  </Text>
                </View>
              ))}
            </View>
            {templates.length > 3 && (
              <Pressable
                onPress={() => setTemplatesVisible(true)}
                hitSlop={8}
                style={styles.seeAllButton}
              >
                <Text style={styles.seeAllText}>See all {templates.length} →</Text>
              </Pressable>
            )}
          </>
        ) : (
          <Text style={styles.emptyText}>No templates created yet</Text>
        )}
        <Pressable
          onPress={() => setTemplatesVisible(true)}
          hitSlop={8}
          style={styles.manageButton}
        >
          <Text style={styles.manageText}>Manage templates</Text>
        </Pressable>
      </Card>

      {/* REST TIMER */}
      <Card>
        <CardLabel>Rest timer</CardLabel>
        <View style={styles.rest}>
          <View style={styles.restText}>
            <Text style={styles.restLabel}>Default rest</Text>
            <Text style={styles.restSub}>
              Counts down between sets and keeps running across tabs
            </Text>
          </View>

          <View style={styles.stepper}>
            <Pressable
              style={styles.stepperButton}
              onPress={() => nudgeRest(-REST_STEP_MINUTES)}
              accessibilityRole="button"
              accessibilityLabel="Five minutes less rest"
            >
              <MinusIcon size={15} color={colors.accent} weight="bold" />
            </Pressable>

            <View style={styles.restBox}>
              <TextField
                style={styles.restInput}
                value={restText}
                onChangeText={setRest}
                keyboardType="number-pad"
                selectTextOnFocus
                accessibilityLabel="Default rest in minutes"
              />
              <Text style={styles.restUnit}>min</Text>
            </View>

            <Pressable
              style={styles.stepperButton}
              onPress={() => nudgeRest(REST_STEP_MINUTES)}
              accessibilityRole="button"
              accessibilityLabel="Five minutes more rest"
            >
              <PlusIcon size={15} color={colors.accent} weight="bold" />
            </Pressable>
          </View>
        </View>
      </Card>

      {/* CATEGORIES & EXERCISES */}
      <Card>
        <CardLabel>Muscle groups</CardLabel>
        {groups.length > 0 ? (
          <>
            <View style={styles.previewGrid}>
              {previewGroups.map((group) => (
                <View key={group.id} style={styles.previewCard}>
                  <Text style={styles.previewCardName}>{group.name}</Text>
                </View>
              ))}
            </View>
            {groups.length > 3 && (
              <Pressable
                onPress={() => setCategoriesVisible(true)}
                hitSlop={8}
                style={styles.seeAllButton}
              >
                <Text style={styles.seeAllText}>See all {groups.length} →</Text>
              </Pressable>
            )}
          </>
        ) : null}
        <Pressable
          onPress={() => setCategoriesVisible(true)}
          hitSlop={8}
          style={styles.manageButton}
        >
          <Text style={styles.manageText}>Browse exercises</Text>
        </Pressable>
      </Card>

      <Text style={styles.note}>
        The seven groups are fixed — they can be reordered, but not added to or
        removed. Everything else in the app is yours to define.
      </Text>

      <TemplatesBrowser visible={templatesVisible} onClose={() => setTemplatesVisible(false)} />
      <CategoriesBrowser visible={categoriesVisible} onClose={() => setCategoriesVisible(false)} />
    </Screen>
  );
}

interface ArrowProps {
  direction: -1 | 1;
  disabled: boolean;
  onPress: () => void;
  label: string;
}

/**
 * Up/down buttons instead of drag-and-drop.
 *
 * Dragging needs a gesture library and a reorderable list; two buttons move the
 * same data with no new dependency, and they are easier to hit accurately.
 */
function Arrow({ direction, disabled, onPress, label }: ArrowProps) {
  const Icon = direction === -1 ? CaretUpIcon : CaretDownIcon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.arrow, disabled && styles.arrowDisabled]}
    >
      <Icon size={14} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  previewGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  previewCard: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.inset,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  previewCardName: {
    ...typography.row,
    color: colors.text,
    marginBottom: 2,
  },
  previewCardSub: {
    ...typography.caption,
    color: colors.textMuted,
  },
  seeAllButton: {
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  seeAllText: {
    ...typography.row,
    color: colors.accent,
    fontWeight: '600',
  },
  manageButton: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  manageText: {
    ...typography.row,
    color: colors.accent,
    fontWeight: '600',
  },
  emptyText: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },
  rest: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  restText: { gap: 2 },
  restLabel: { ...typography.row, color: colors.text },
  restSub: { ...typography.caption, color: colors.textMuted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepperButton: {
    width: 46, height: 46, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  restBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  restInput: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  restUnit: { ...typography.caption, color: colors.textMuted },
  arrows: { flexDirection: 'row', gap: 4 },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  arrowDisabled: { opacity: 0.3 },
  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingHorizontal: spacing.md,
  },
});
