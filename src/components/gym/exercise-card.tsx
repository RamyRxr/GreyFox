import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { BarbellIcon, FireIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { CardActions } from '../ui/card-actions';
import { CARD_MOTION } from '../layout/card-motion';
import type { LastPerformed } from '@/features/gym';
import { formatKg, relativeDay } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { Exercise } from '@/types';

interface Props {
  exercise: Exercise;
  pinned: boolean;
  /** When it was last done and what that session looked like. Undefined if never. */
  last?: LastPerformed;
  /** The heaviest set ever logged for it. */
  bestKg: number;
  onOpen: () => void;
  onTogglePin: () => void;
  /** Omit to render no edit control — see `CardActions`. */
  onEdit?: () => void;
  /** Omit to show no destructive control — see `CardActions`. */
  onDelete?: () => void;
  deleteIcon?: ReactNode;
  deleteVerb?: string;
}

/**
 * One exercise in the library.
 *
 * **Content left, controls right, one row** — the same shape as a food card,
 * because it answers the same kind of question. The thumbnail, the name and
 * the numbers are one tap target that opens the detail screen; the three
 * controls beside them are not, so a mistap on the row never deletes anything.
 *
 * **The numbers are the point.** "Bench Press · Barbell" tells you nothing you
 * did not already know from the name. What you arrive wanting is *what can I
 * do on this* — so the last weight, when you last did it, and the personal
 * best are the line under the name, and equipment is demoted to a caption.
 *
 * The PR pill is gold rather than purple, following the rule the rest of the
 * app keeps: purple means "active", gold means "achieved".
 */
export function ExerciseCard({
  exercise, pinned, last, bestKg, onOpen, onTogglePin, onEdit, onDelete,
  deleteIcon, deleteVerb,
}: Props) {
  const styles = useStyles();

  // A best that equals the last set is the same fact twice. Showing the flame
  // only when the record is older than the last session is what makes it mean
  // "you have been here before and done better".
  const showBest = bestKg > 0 && (!last || bestKg > last.topKg);

  return (
    <Animated.View {...CARD_MOTION}>
      <Card>
        <View style={styles.card}>
          <Pressable
            style={styles.body}
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel={`${exercise.name} details`}
          >
            <View style={styles.head}>
              <View style={styles.thumb}>
                <BarbellIcon size={16} color={colors.textFaint} />
              </View>
              <View style={styles.names}>
                <Text style={styles.name} numberOfLines={1}>{exercise.name}</Text>
                <Text style={styles.equipment} numberOfLines={1}>
                  {exercise.equipment ?? 'No equipment'}
                </Text>
              </View>
            </View>

            <View style={styles.pillGrid}>
              {last ? (
                <>
                  {/*
                    Bodyweight movements log a weight of zero, and "0 kg" reads
                    as a missing value rather than as the whole point of the
                    exercise. The rep shape carries the session instead.
                  */}
                  {last.topKg > 0 ? (
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{formatKg(last.topKg)}</Text>
                    </View>
                  ) : null}
                  <View style={styles.pill}>
                    <Text style={styles.pillText}>
                      {last.reps} × {last.sets}
                    </Text>
                  </View>
                  <View style={styles.pill}>
                    <Text style={styles.pillText}>{relativeDay(last.date)}</Text>
                  </View>
                </>
              ) : (
                <View style={styles.pill}>
                  <Text style={styles.pillMuted}>Never logged</Text>
                </View>
              )}

              {showBest ? (
                <View style={[styles.pill, styles.pillBest]}>
                  <FireIcon size={10} color={colors.gold} weight="fill" />
                  <Text style={[styles.pillText, styles.pillTextBest]}>
                    {formatKg(bestKg)}
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>

          <CardActions
            name={exercise.name}
            pinned={pinned}
            onTogglePin={onTogglePin}
            onEdit={onEdit}
            onDelete={onDelete}
            deleteIcon={deleteIcon}
            deleteVerb={deleteVerb}
          />
        </View>
      </Card>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
  },
  body: { flex: 1, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  names: { flex: 1, gap: 1 },
  thumb: {
    width: 34,
    height: 34,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  name: { ...typography.row, fontWeight: '500', color: t.colors.text },
  equipment: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  /* Pills sized to their own contents, wrapping as they need to. */
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
  },
  pillBest: { backgroundColor: t.colors.goldMuted },
  pillText: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  pillTextBest: { color: t.colors.gold },
  pillMuted: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
}));
