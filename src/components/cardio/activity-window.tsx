import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon, ListBulletsIcon, MapTrifoldIcon, TrophyIcon } from 'phosphor-react-native';

import { chartFocus } from '../charts/chart-focus';
import { WindowFrame } from '../layout/window-frame';
import { SectionDivider } from '../layout/section-divider';
import { ActivityChart } from './activity-chart';
import { RecordCards } from './record-cards';
import { RouteCarousel } from './route-carousel';
import { SessionCard } from './session-card';
import type { ActivityView } from './window-stack';
import { useStrings, type Strings } from '@/i18n';
import { activityRecords, todayKey, type ActivityRecords } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioSession, CardioType } from '@/types';

/** How many sessions the window lists before "See more". */
const SHOWN = 5;

interface Props {
  visible: boolean;
  type: CardioType;
  /** Every session, newest first; this window keeps its own activity's. */
  sessions: readonly CardioSession[];
  view: ActivityView;
  onChangeView: (view: ActivityView) => void;
  onClose: () => void;
  onDetails: (sessionId: string) => void;
  onSeeAll: () => void;
}

/**
 * The line under the name: the activity's own description, or failing that
 * how long it has been recorded — "12 sessions since March".
 */
function describe(t: Strings, type: CardioType, records: ActivityRecords): string {
  if (type.description) return type.description;
  const first = records.firstSessionDate;
  if (first === null) return t.cardio.noSessionsYet;
  const since = first.slice(0, 4) === todayKey().slice(0, 4) ? t.dates.monthLong(first) : t.dates.monthYear(first);
  return t.cardio.activityWindow.since(records.sessions, since);
}

/**
 * One activity: its figures, distance over time, its records, its routes, and
 * its sessions.
 *
 * Nine tenths of the screen rather than all of it (`size="large"`), with the
 * page still showing above: it is a window over the Cardio tab, not a screen
 * of its own.
 *
 * The chart period, the offset and the carousel page live on the window
 * stack rather than in here. Opening a session's details closes this window
 * for as long as they are up — one native window at a time — and closing
 * them should find the chart and the carousel where they were left.
 */
export function ActivityWindow({
  visible, type, sessions, view, onChangeView, onClose, onDetails, onSeeAll,
}: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.activityWindow;
  const own = sessions.filter((session) => session.cardioTypeId === type.id);
  const records = activityRecords(own, type.id);

  return (
    <WindowFrame
      visible={visible}
      size="large"
      title={type.name}
      subtitle={describe(t, type, records)}
      onClose={onClose}
      header={<HeaderFigures records={records} />}
    >
      {/*
        A touch anywhere in the window puts an open chart reading away, and a
        touch on the chart claims it back in the same gesture — what the page
        does for the Graphs tab (see `Screen`). Observed, not captured, so it
        never takes a scroll away from the window.
      */}
      <View style={styles.body} onTouchStart={() => chartFocus.requestClear()}>
        <ActivityChart sessions={own} typeId={type.id} view={view} onChangeView={onChangeView} />

        <SectionDivider label={words.records} icon={<TrophyIcon size={13} color={colors.accent} />} />
        <RecordCards records={records} onOpen={onDetails} />

        <SectionDivider label={words.routes} icon={<MapTrifoldIcon size={13} color={colors.accent} />} />
        {own.length > 0 ? (
          <RouteCarousel
            sessions={own}
            page={Math.min(view.page, own.length - 1)}
            onPageChange={(page) => onChangeView({ ...view, page })}
          />
        ) : (
          <Text style={styles.empty}>{words.noRoutes(type.name)}</Text>
        )}

        <SectionDivider
          label={t.cardio.figures.sessions}
          icon={<ListBulletsIcon size={13} color={colors.accent} />}
          value={String(own.length)}
        />
        <View style={styles.list}>
          {own.slice(0, SHOWN).map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              typeName={type.name}
              kind={type.kind}
              lead="distance"
              onDetails={() => onDetails(session.id)}
            />
          ))}
        </View>
        {own.length > SHOWN ? (
          <Pressable
            onPress={onSeeAll}
            style={({ pressed }) => [styles.more, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={words.seeAll(own.length, type.name)}
          >
            <Text style={styles.moreLabel}>{t.cardio.seeMore}</Text>
            <CaretRightIcon size={13} color={colors.accent} weight="bold" />
          </Pressable>
        ) : null}
      </View>
    </WindowFrame>
  );
}

/**
 * The activity at a glance, pinned under its name: how many sessions, how far
 * in all, the longest it has gone on, and its average speed — total distance
 * over total moving time, never an average of the sessions' speeds.
 */
function HeaderFigures({ records }: { records: ActivityRecords }) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.figures;
  const none = records.sessions === 0;

  return (
    <View style={styles.figures}>
      <Figure label={words.sessions} value={none ? '—' : String(records.sessions)} />
      <Figure label={words.distance} value={none ? '—' : t.format.km(records.totalDistanceM, 1)} />
      <Figure
        label={words.longest}
        value={records.longestDuration ? t.format.duration(records.longestDuration.durationSeconds) : '—'}
      />
      <Figure
        label={words.avgSpeed}
        value={records.averageSpeedKmh === null ? '—' : t.format.speed(records.averageSpeedKmh)}
      />
    </View>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label}, ${value}`}>
      <Text style={styles.figureValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.figureLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.md },
  /* Four equal columns, one quiet row: figures to glance at, not cards to read. */
  figures: {
    flexDirection: 'row',
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.xs,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    marginBottom: t.spacing.xs,
  },
  figure: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: 2 },
  figureValue: {
    ...typography.row,
    fontWeight: '700',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  figureLabel: { ...typography.caption, fontSize: 11, color: t.colors.textMuted },
  list: { gap: t.spacing.sm },
  empty: { ...typography.caption, fontSize: 12.5, color: t.colors.textMuted, textAlign: 'center' },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
  },
  pressed: { opacity: 0.6 },
  moreLabel: { ...typography.label, fontWeight: '600', color: t.colors.accent },
}));
