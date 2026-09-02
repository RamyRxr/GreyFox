import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretDownIcon, CaretUpIcon, MinusIcon, PlusIcon } from 'phosphor-react-native';
import { useState } from 'react';

import { useRouter } from 'expo-router';

import {
  Card, CardLabel, Row, Screen, ScreenHeader, TextField, TemplatesModal, MuscleGroupsBrowser,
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

/** `settings-gym` — templates, the rest timer, and muscle group order. */
export default function GymSettingsScreen() {
  const router = useRouter();
  const templates = useWorkoutTemplates();
  const [templatesModalVisible, setTemplatesModalVisible] = useState(false);
  const [muscleGroupsBrowserVisible, setMuscleGroupsBrowserVisible] = useState(false);

  const groups = useMuscleGroups();
  const move = useMoveMuscleGroup();
  const settings = useSettings();
  const update = useUpdateSettings();

  /*
    Minutes on screen, seconds in the store.

    The setting is seconds because that is what the timer counts, but nobody
    thinks about a rest in seconds past the first minute. The conversion lives
    here rather than in the store, so the stored unit stays canonical.
  */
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

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="Gym" />

      {/*
        Templates live in the Gym tab, next to the exercises they are built
        from. Settings links to them rather than keeping a second copy of the
        list that would drift out of step.
      */}
      <Card>
        <CardLabel>Workout templates</CardLabel>
        <Row
          label="Manage templates"
          sub={`${templates.length} saved`}
          onPress={() => setTemplatesModalVisible(true)}
        />
      </Card>

      <Card>
        <CardLabel>Exercise categories</CardLabel>
        <Row
          label="Browse by muscle group"
          sub={`${groups.length} groups`}
          onPress={() => setMuscleGroupsBrowserVisible(true)}
        />
      </Card>

      <Card>
        <CardLabel>Rest timer</CardLabel>
        {/*
          A stepper, not a row of presets.

          Four fixed choices cover four rests and refuse every other one. Two
          buttons and a box cover all of them: nudge in five-minute jumps for
          the common case, or type the number for the times a jump lands beside
          what you wanted.
        */}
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
              accessibilityLabel={`Five minutes less rest`}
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
              accessibilityLabel={`Five minutes more rest`}
            >
              <PlusIcon size={15} color={colors.accent} weight="bold" />
            </Pressable>
          </View>
        </View>
      </Card>

      <Card>
        <CardLabel>Muscle group order</CardLabel>
        {groups.map((group, index) => (
          <Row
            key={group.id}
            label={group.name}
            right={
              <View style={styles.arrows}>
                <Arrow
                  direction={-1}
                  disabled={index === 0}
                  onPress={() => move(group.id, -1)}
                  label={`Move ${group.name} up`}
                />
                <Arrow
                  direction={1}
                  disabled={index === groups.length - 1}
                  onPress={() => move(group.id, 1)}
                  label={`Move ${group.name} down`}
                />
              </View>
            }
          />
        ))}
      </Card>

      <Text style={styles.note}>
        The seven groups are fixed — they can be reordered, but not added to or
        removed. Everything else in the app is yours to define.
      </Text>

      <TemplatesModal visible={templatesModalVisible} onClose={() => setTemplatesModalVisible(false)} />
      <MuscleGroupsBrowser visible={muscleGroupsBrowserVisible} onClose={() => setMuscleGroupsBrowserVisible(false)} />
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
  /* 46pt square: a real target, the same as the portion stepper. */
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
    height: layout.fieldHeight,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  restInput: {
    minWidth: 44,
    textAlign: 'right',
    fontSize: 18,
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
