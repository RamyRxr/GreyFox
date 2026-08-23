import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretDownIcon, CaretUpIcon } from 'phosphor-react-native';

import { useRouter } from 'expo-router';

import { Card, CardLabel, Row, Screen, ScreenHeader, Segmented } from '@/components';
import { useMoveMuscleGroup, useMuscleGroups, useWorkoutTemplates } from '@/features/gym';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { colors, spacing, typography } from '@/theme';

const REST = ['60', '90', '120', '180'] as const;

/** `settings-gym` — templates, the rest timer, and muscle group order. */
export default function GymSettingsScreen() {
  const router = useRouter();
  const templates = useWorkoutTemplates();
  const groups = useMuscleGroups();
  const move = useMoveMuscleGroup();
  const settings = useSettings();
  const update = useUpdateSettings();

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
          onPress={() => router.push('/gym/templates')}
        />
      </Card>

      <Card>
        <CardLabel>Rest timer</CardLabel>
        <Row
          label="Default rest"
          sub="Counts down between sets and keeps running across tabs"
          right={
            <Segmented
              options={REST}
              value={String(settings.restTimerSeconds) as (typeof REST)[number]}
              onChange={(seconds) => update({ restTimerSeconds: Number(seconds) })}
            />
          }
        />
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
