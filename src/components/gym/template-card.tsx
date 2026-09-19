import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { BarbellIcon, ClockIcon, TimerIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { CardActions } from '../ui/card-actions';
import { CARD_MOTION } from '../layout/card-motion';
import { formatRest } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { Exercise, WorkoutTemplate } from '@/types';

/** How many exercise names a card spells out before it gives up and counts. */
const PREVIEW_EXERCISES = 3;

interface Props {
  template: WorkoutTemplate;
  /** Every exercise, keyed by id, so the preview line can resolve names. */
  exercisesById: Map<string, Exercise>;
  /** The global rest, used when this template does not override it. */
  defaultRestSeconds: number;
  pinned: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  /** Omit to render no edit control — see `CardActions`. */
  onEdit?: () => void;
  /** Opens the template to be read. See `CardActions`. */
  onInspect?: () => void;
  onDelete?: () => void;
}

/**
 * A workout template, at a glance: name, what it costs you, what is in it.
 *
 * The three pills are the "is this the session I want right now" answer —
 * how many exercises, how long it is meant to take, and how long you rest.
 * The line underneath is the one that actually identifies a template you have
 * four versions of; "Push A" and "Push B" differ by their exercises, and the
 * name never says which is which.
 *
 * **Rest shows the effective value, not the stored one.** A template with no
 * override stores `null` and inherits the global default, so printing the raw
 * field would show nothing on most cards. It shows the number that will
 * actually be counted down, and marks it when the template is overriding.
 */
export function TemplateCard({
  template, exercisesById, defaultRestSeconds, pinned,
  onOpen, onTogglePin, onEdit, onInspect, onDelete,
}: Props) {
  const names = template.exerciseIds
    .slice(0, PREVIEW_EXERCISES)
    // An exercise archived out of the library leaves a visible gap rather than
    // silently shortening the template.
    .map((id) => exercisesById.get(id)?.name ?? 'Removed exercise');
  const rest = template.exerciseIds.length - names.length;

  const overrides = template.restSeconds !== null;
  const restSeconds = template.restSeconds ?? defaultRestSeconds;

  const count = template.exerciseIds.length;

  return (
    <Animated.View {...CARD_MOTION}>
      <Card>
        <View style={styles.card}>
          <Pressable
            style={styles.body}
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel={`${template.name} details`}
          >
            <Text style={styles.name} numberOfLines={1}>{template.name}</Text>

            <View style={styles.pillGrid}>
              <View style={styles.pill}>
                <BarbellIcon size={10} color={colors.textMuted} />
                <Text style={styles.pillText}>
                  {count} exercise{count === 1 ? '' : 's'}
                </Text>
              </View>

              <View style={[styles.pill, overrides && styles.pillOverride]}>
                <TimerIcon size={10} color={overrides ? colors.accent : colors.textMuted} />
                <Text style={[styles.pillText, overrides && styles.pillTextOverride]}>
                  {formatRest(restSeconds)} rest
                </Text>
              </View>

              {template.plannedMinutes !== null ? (
                <View style={styles.pill}>
                  <ClockIcon size={10} color={colors.textMuted} />
                  <Text style={styles.pillText}>~{template.plannedMinutes} min</Text>
                </View>
              ) : null}
            </View>

            {count > 0 ? (
              <Text style={styles.exercises} numberOfLines={1}>
                {names.join('  ·  ')}{rest > 0 ? `  ·  +${rest} more` : ''}
              </Text>
            ) : (
              <Text style={styles.empty}>No exercises yet — tap to add some</Text>
            )}
          </Pressable>

          <CardActions
            name={template.name}
            pinned={pinned}
            onTogglePin={onTogglePin}
            onInspect={onInspect}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  body: { flex: 1, gap: 6 },
  name: { ...typography.row, fontWeight: '500', color: colors.text },
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
  },
  pillOverride: { backgroundColor: colors.accentMuted },
  pillText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  pillTextOverride: { color: colors.accent },
  exercises: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
  },
  empty: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    fontStyle: 'italic',
  },
});
