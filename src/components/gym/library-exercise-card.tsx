import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { CaretRightIcon, FireIcon } from 'phosphor-react-native';

import { ExerciseCardHead } from './exercise-card';
import { CardActions } from '../ui/card-actions';
import { CARD_MOTION } from '../layout/card-motion';
import type { BestSet } from '@/features/gym';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';
import type { Exercise } from '@/types';

interface Props {
  exercise: Exercise;
  /** A photo of the setup, or undefined. Required for the reason `ExerciseCard` gives. */
  thumbUri: string | undefined;
  /** The heaviest load ever moved. Undefined if never logged — see `useHeaviestLoads`. */
  heaviestKg?: number;
  /** The best set ever, by the rule every flame in the app follows. See `useBestSets`. */
  best?: BestSet;
  /** Edit mode: the "Details" link gives way to pin, edit and archive. */
  editing: boolean;
  pinned: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  onEdit: () => void;
  onArchive: () => void;
}

/**
 * One exercise in a muscle group's library.
 *
 * **The same card as the one you pick exercises from**, so an exercise looks
 * like itself wherever it is listed: the photo, the name, the equipment under
 * it, and the figures as pills below. Only the figures differ, because the
 * question differs. Picking a session asks *what did I do last time*; the
 * library asks *what is the most I have done here* — the heaviest load, and
 * the best set.
 *
 * Inset rather than raised, with pills on the surface tone instead of the
 * inset one. These cards sit inside the Library panel, which is itself a card,
 * and a surface card on a surface panel is only an outline. The relationship
 * the pick window draws — card lifted from its ground, pills pressed back into
 * the card — is kept by turning both tones over.
 */
export function LibraryExerciseCard({
  exercise, thumbUri, heaviestKg, best, editing, pinned,
  onOpen, onTogglePin, onEdit, onArchive,
}: Props) {
  const styles = useStyles();
  const t = useStrings();

  /*
    A bodyweight set with no weight on record has no load to print, and
    "12 × 0 kg" would read as twelve reps of nothing. The reps stand alone.
  */
  const bestLabel = best
    ? best.weightKg > 0
      ? `${best.reps} × ${t.format.kg(best.weightKg)}`
      : t.gym.repCount(best.reps)
    : null;

  return (
    <Animated.View {...CARD_MOTION} style={styles.card}>
      <Pressable
        style={styles.body}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={t.gym.detailsOf(exercise.name)}
      >
        <ExerciseCardHead exercise={exercise} thumbUri={thumbUri} />

        <View style={styles.pillGrid}>
          {bestLabel === null ? (
            <View style={styles.pill}>
              <Text style={styles.pillMuted}>{t.gym.neverLogged}</Text>
            </View>
          ) : (
            <>
              {/*
                Labelled, because for a weighted exercise this and the best set
                carry the same weight — the best set *is* the heaviest one —
                and two bare "80 kg" pills side by side read as a mistake.
              */}
              {heaviestKg !== undefined && heaviestKg > 0 ? (
                <View style={styles.pill}>
                  <Text style={styles.pillLabel}>{t.gym.libraryCard.max}</Text>
                  <Text style={styles.pillText}>{t.format.kg(heaviestKg)}</Text>
                </View>
              ) : null}
              <View style={[styles.pill, styles.pillBest]}>
                <FireIcon size={10} color={colors.gold} weight="fill" />
                <Text style={[styles.pillText, styles.pillTextBest]}>{bestLabel}</Text>
              </View>
            </>
          )}
        </View>
      </Pressable>

      {/*
        Keyed by mode so the swap fades in rather than snapping. The two sides
        are different widths, and the card's own layout spring carries the
        resize.
      */}
      <Animated.View key={editing ? 'actions' : 'details'} entering={FadeIn.duration(180)}>
        {editing ? (
          <CardActions
            name={exercise.name}
            pinned={pinned}
            onTogglePin={onTogglePin}
            onEdit={onEdit}
            onDelete={onArchive}
            deleteVerb={t.common.archive}
          />
        ) : (
          /*
            A link, not a button. A tinted pill here was the loudest thing on
            a card whose point is the exercise and its record; as accent text
            it still reads as the way in.
          */
          <Pressable
            style={styles.details}
            onPress={onOpen}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t.gym.seeDetailsFor(exercise.name)}
          >
            <Text style={styles.detailsLabel}>{t.gym.details}</Text>
            <CaretRightIcon size={12} color={colors.accent} />
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    marginHorizontal: t.spacing.md,
    marginBottom: t.spacing.sm,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.inset,
  },
  body: { flex: 1, minWidth: 0, gap: 6 },
  /* Pills sized to their own contents, wrapping as they need to. */
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.surface,
  },
  pillBest: { backgroundColor: t.colors.goldMuted },
  pillLabel: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  pillText: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  pillTextBest: { color: t.colors.gold },
  pillMuted: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  details: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  detailsLabel: { ...typography.caption, fontSize: 12, fontWeight: '600', color: t.colors.accent },
}));
