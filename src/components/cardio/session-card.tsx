import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { KindIcon } from './kind-icon';
import { useStrings } from '@/i18n';
import { formatTimeOfDay } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioKind, CardioSession } from '@/types';

interface Props {
  session: Pick<
    CardioSession,
    'sessionDate' | 'startedAt' | 'distanceM' | 'durationSeconds' | 'calories'
  >;
  typeName: string;
  kind: CardioKind;
  /**
   * What goes on the left, decided by the list the card is in.
   *
   * `icon` where the list mixes activities — Today's history, Recent, All
   * Cardio Sessions — because with several kinds in one list the icon is
   * what tells them apart. `distance` where every card is the same activity,
   * because the type is already known and the space is better spent on the
   * number. One prop on one card, so the two can never drift apart in
   * anything but the part that is meant to differ.
   */
  lead: 'icon' | 'distance';
  onDetails: () => void;
}

/** One finished cardio session, everywhere a session is listed. */
export function SessionCard({ session, typeName, kind, lead, onDetails }: Props) {
  const styles = useStyles();
  const t = useStrings();

  const when = `${t.dates.dayLabel(session.sessionDate)} · ${formatTimeOfDay(session.startedAt)}`;
  const figures = [
    lead === 'icon' ? t.format.km(session.distanceM) : null,
    t.format.duration(session.durationSeconds),
    t.format.kcal(session.calories ?? 0),
  ].filter((part): part is string => part !== null).join(' · ');

  return (
    <View style={styles.card}>
      {lead === 'icon' ? (
        <View style={styles.disc}>
          <KindIcon kind={kind} size={20} color={colors.accent} />
        </View>
      ) : (
        <View style={[styles.disc, styles.distanceDisc]}>
          <Text style={styles.distanceValue} numberOfLines={1} adjustsFontSizeToFit>
            {(session.distanceM / 1000).toFixed(1).replace('.', t.numbers.decimal)}
          </Text>
          <Text style={styles.distanceUnit}>km</Text>
        </View>
      )}

      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {lead === 'icon' ? typeName : when}
        </Text>
        {lead === 'icon' ? <Text style={styles.meta} numberOfLines={1}>{when}</Text> : null}
        <Text style={styles.figures} numberOfLines={1}>{figures}</Text>
      </View>

      <Pressable
        onPress={onDetails}
        hitSlop={8}
        style={({ pressed }) => [styles.details, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={t.cardio.sessionCard.open(typeName, when)}
      >
        <Text style={styles.detailsLabel}>{t.cardio.details}</Text>
        <CaretRightIcon size={12} color={colors.accent} weight="bold" />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingLeft: t.spacing.md,
    paddingVertical: t.spacing.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  disc: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
  },
  distanceDisc: { paddingHorizontal: 4 },
  distanceValue: {
    fontSize: 14,
    fontWeight: '700',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  distanceUnit: { ...typography.caption, fontSize: 9.5, color: t.colors.textMuted, marginTop: -2 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...typography.row, fontWeight: '600', color: t.colors.text },
  meta: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  figures: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  /*
    The full height of the card and 44 wide at least: a text button beside a
    card-sized target is the kind that gets missed with a thumb.
  */
  details: {
    alignSelf: 'stretch',
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: t.spacing.md,
  },
  pressed: { opacity: 0.6 },
  detailsLabel: { ...typography.label, fontWeight: '600', color: t.colors.accent },
}));
