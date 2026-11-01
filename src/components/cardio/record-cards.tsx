import { Pressable, Text, View } from 'react-native';

import { useStrings } from '@/i18n';
import type { ActivityRecords, SessionRecord } from '@/lib';
import { makeStyles, typography } from '@/theme';

interface Props {
  records: ActivityRecords;
  /** Opens the session that holds a record. */
  onOpen: (sessionId: string) => void;
}

/**
 * An activity's records, as a two-by-two grid under its chart: the longest
 * distance, the longest duration, the highest speed, and the average speed.
 *
 * Each card has one main figure and, under it, what that session also did and
 * when — a record without its date is a number with nothing to remember it
 * by. The first three are sessions, and open that session; the average is
 * over all of them and opens nothing. Every figure is derived on read
 * (`activityRecords`), and an activity with no sessions shows "—".
 */
export function RecordCards({ records, onOpen }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.records;

  const { longestDistance, longestDuration, highestSpeed } = records;
  const secondary = (record: SessionRecord | null, figure: (record: SessionRecord) => string) =>
    record === null ? t.cardio.noSessionsYet : `${figure(record)} · ${t.dates.dayLabel(record.sessionDate)}`;

  return (
    <View style={styles.grid}>
      <RecordCard
        label={words.longestDistance}
        value={longestDistance ? t.format.km(longestDistance.distanceM) : '—'}
        note={secondary(longestDistance, (record) => t.format.duration(record.durationSeconds))}
        onPress={longestDistance ? () => onOpen(longestDistance.sessionId) : undefined}
      />
      <RecordCard
        label={words.longestDuration}
        value={longestDuration ? t.format.duration(longestDuration.durationSeconds) : '—'}
        note={secondary(longestDuration, (record) => t.format.km(record.distanceM))}
        onPress={longestDuration ? () => onOpen(longestDuration.sessionId) : undefined}
      />
      <RecordCard
        label={words.highestSpeed}
        value={highestSpeed ? t.format.speed(highestSpeed.speedKmh) : '—'}
        note={secondary(highestSpeed, (record) => t.format.km(record.distanceM))}
        onPress={highestSpeed ? () => onOpen(highestSpeed.sessionId) : undefined}
      />
      <RecordCard
        label={t.cardio.figures.averageSpeed}
        value={records.averageSpeedKmh === null ? '—' : t.format.speed(records.averageSpeedKmh)}
        note={records.sessions === 0 ? t.cardio.noSessionsYet : words.over(records.sessions)}
      />
    </View>
  );
}

function RecordCard({
  label, value, note, onPress,
}: {
  label: string;
  value: string;
  note: string;
  onPress?: () => void;
}) {
  const styles = useStyles();
  const words = useStrings().cardio.records;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={(onPress ? words.describeOpen : words.describe)(label, value, note)}
    >
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.note} numberOfLines={1}>{note}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  card: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: 3,
    minHeight: 76,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  /* Tactile, and quiet: a slight give under the thumb, no bounce. */
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  label: {
    ...typography.cardLabel,
    fontSize: 11,
    color: t.colors.textMuted,
    textTransform: 'uppercase',
  },
  value: {
    ...typography.statValue,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
}));
