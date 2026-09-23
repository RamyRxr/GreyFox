import { Text, View } from 'react-native';
import { SneakerMoveIcon } from 'phosphor-react-native';

import { formatDuration, formatKm, formatPace, paceSecondsPerKm, relativeDay } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioSession } from '@/types';

interface Props {
  session: CardioSession;
  /** The activity's name. Resolved by the caller, which holds the types. */
  typeName: string;
}

/**
 * One finished session, as a row.
 *
 * **The Cardio tab had no history at all.** It showed a total and a list of
 * activity types, so the one thing you open the tab to see — what you
 * actually did, and when — was the one thing missing. A total answers "how
 * much"; this answers "what happened".
 *
 * Distance leads because it is the figure you recognise a session by. Pace
 * sits at the end in its own column: it is the number that says whether the
 * session was *good*, and it wants to line up down the list so two runs can
 * be compared by eye rather than by arithmetic.
 *
 * Every figure is tabular. These are columns of numbers read down rather than
 * across, and proportional digits make a column of them visibly ragged.
 */
export function CardioSessionRow({ session, typeName }: Props) {
  const styles = useStyles();

  const pace = paceSecondsPerKm(session.durationSeconds, session.distanceM);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={
        `${typeName}, ${relativeDay(session.sessionDate)}, `
        + `${formatKm(session.distanceM)} in ${formatDuration(session.durationSeconds)}`
      }
    >
      <View style={styles.mark}>
        <SneakerMoveIcon size={15} color={colors.accent} />
      </View>

      <View style={styles.text}>
        {/*
          The activity, then when. A session is identified by what it was
          before it is identified by which day — two runs on one day are
          common, two activity names on one row never happen.
        */}
        <Text style={styles.name} numberOfLines={1}>
          {session.title?.trim() || typeName}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {relativeDay(session.sessionDate)} · {formatDuration(session.durationSeconds)}
        </Text>
      </View>

      <View style={styles.figures}>
        <Text style={styles.distance}>{formatKm(session.distanceM)}</Text>
        {pace !== null ? (
          <Text style={styles.pace}>{formatPace(pace, ' /km')}</Text>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
  },
  /*
    Concentric with the row's own padding rather than a circle: the mark sits
    inside a card with `radius.lg`, and a rounded square at `radius.md` reads
    as belonging to it where a circle reads as pasted on.
  */
  mark: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.accentMuted,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { ...typography.row, fontWeight: '500', color: t.colors.text },
  meta: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  /* Right-aligned so the distances form a column the eye can run down. */
  figures: { alignItems: 'flex-end', gap: 2 },
  distance: {
    ...typography.value,
    fontWeight: '700',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  pace: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },
}));
