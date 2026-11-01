import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { BarbellIcon, FireIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { CardActions } from '../ui/card-actions';
import { CARD_MOTION } from '../layout/card-motion';
import { mediaSource, type BestSet, type LastPerformed } from '@/features/gym';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';
import type { Exercise } from '@/types';

interface Props {
  exercise: Exercise;
  pinned: boolean;
  /** When it was last done and what that session looked like. Undefined if never. */
  last?: LastPerformed;
  /**
   * The heaviest set ever logged, with the reps done at it.
   *
   * The reps are half the record. `14 kg` says how heavy and not what was
   * done there, and one rep at 14 kg is not the achievement twelve is.
   */
  best?: BestSet;
  /**
   * A photo of the setup, or undefined when the exercise has none. See
   * `useExerciseThumbnails`.
   *
   * **Required, though it may be undefined.** It was optional, and two lists
   * — the workout's exercise picker and a template's exercises — simply never
   * passed it, so every card in them showed the placeholder mark however many
   * photos the exercise had. Nothing failed; the pictures just were not there.
   * Required, a list that forgets it does not compile.
   */
  thumbUri: string | undefined;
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
  exercise, pinned, last, best, thumbUri, onOpen, onTogglePin, onEdit, onDelete,
  deleteIcon, deleteVerb,
}: Props) {
  const styles = useStyles();
  const t = useStrings();

  // A best that comes from the last session is the same fact twice. Showing the
  // flame only when the record is older than the last session is what makes it
  // mean "you have been here before and done better". Compared by session, not
  // by weight: a bodyweight best is the most reps, which a heavier last session
  // can sit above on load without having beaten it.
  const showBest = !!best && best.weightKg > 0 && (!last || best.date !== last.date);

  return (
    <Animated.View {...CARD_MOTION}>
      <Card>
        <View style={styles.card}>
          <Pressable
            style={styles.body}
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel={t.gym.detailsOf(exercise.name)}
          >
            <ExerciseCardHead exercise={exercise} thumbUri={thumbUri} />

            <View style={styles.pillGrid}>
              {last ? (
                <>
                  {/*
                    `topKg` is the load, not the stored number — see
                    `useLoadResolver`. A bodyweight movement used to arrive
                    here as zero and the pill was dropped rather than show
                    "0 kg"; it now reads what the set actually moved, and the
                    pill is only withheld when there is genuinely no weight
                    on record to score it against.
                  */}
                  {last.topKg > 0 ? (
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{t.format.kg(last.topKg)}</Text>
                    </View>
                  ) : null}
                  <View style={styles.pill}>
                    <Text style={styles.pillText}>
                      {last.reps} × {last.sets}
                    </Text>
                  </View>
                  <View style={styles.pill}>
                    <Text style={styles.pillText}>{t.dates.relativeDay(last.date)}</Text>
                  </View>
                </>
              ) : (
                <View style={styles.pill}>
                  <Text style={styles.pillMuted}>{t.gym.neverLogged}</Text>
                </View>
              )}

              {showBest && best ? (
                <View style={[styles.pill, styles.pillBest]}>
                  <FireIcon size={10} color={colors.gold} weight="fill" />
                  <Text style={[styles.pillText, styles.pillTextBest]}>
                    {best.reps} × {t.format.kg(best.weightKg)}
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

/**
 * The photo, the name and the equipment an exercise card leads with.
 *
 * Exported because two cards lead with it — this one, and the muscle group
 * library's — and the point of the second one is that it looks like the first.
 * Two copies of a thumbnail size drift the first time one of them is tuned.
 */
export function ExerciseCardHead({ exercise, thumbUri }: { exercise: Exercise; thumbUri: string | undefined }) {
  const styles = useStyles();
  const t = useStrings();

  return (
    <View style={styles.head}>
      {/*
        The photo, when there is one.

        This drew the barbell mark unconditionally, so every card in the
        library looked the same whether or not the exercise had a picture
        attached — and a library of identical marks is a list of names with
        decoration. You recognise a movement by its setup long before you have
        read what it is called.
      */}
      {thumbUri ? (
        <Image source={mediaSource(thumbUri)} style={styles.thumb} contentFit="cover" />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty]}>
          <BarbellIcon size={16} color={colors.textFaint} />
        </View>
      )}
      <View style={styles.names}>
        <Text style={styles.name} numberOfLines={1}>{exercise.name}</Text>
        <Text style={styles.equipment} numberOfLines={1}>
          {exercise.equipment ?? t.gym.noEquipment}
        </Text>
      </View>
    </View>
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
    width: 38,
    height: 38,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
  },
  /* Only the placeholder needs the ring and the centring; a photo fills it. */
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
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
