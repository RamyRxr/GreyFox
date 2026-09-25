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
import {
  activityRecords, formatDuration, formatSpeed, todayKey, type ActivityRecords,
} from '@/lib';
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

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * The line under the name: the activity's own description, or failing that
 * how long it has been recorded — "12 sessions since March".
 */
function describe(type: CardioType, records: ActivityRecords): string {
  if (type.description) return type.description;
  if (records.firstSessionDate === null) return 'No sessions yet';
  const [year, month] = records.firstSessionDate.split('-').map(Number);
  const since = year === Number(todayKey().slice(0, 4)) ? MONTHS[month - 1] : `${MONTHS[month - 1]} ${year}`;
  return `${records.sessions} session${records.sessions === 1 ? '' : 's'} since ${since}`;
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
  const own = sessions.filter((session) => session.cardioTypeId === type.id);
  const records = activityRecords(own, type.id);

  return (
    <WindowFrame
      visible={visible}
      size="large"
      title={type.name}
      subtitle={describe(type, records)}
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

        <SectionDivider label="Records" icon={<TrophyIcon size={13} color={colors.accent} />} />
        <RecordCards records={records} onOpen={onDetails} />

        <SectionDivider label="Routes" icon={<MapTrifoldIcon size={13} color={colors.accent} />} />
        {own.length > 0 ? (
          <RouteCarousel
            sessions={own}
            page={Math.min(view.page, own.length - 1)}
            onPageChange={(page) => onChangeView({ ...view, page })}
          />
        ) : (
          <Text style={styles.empty}>No {type.name.toLowerCase()} sessions yet. Their routes will be here.</Text>
        )}

        <SectionDivider
          label="Sessions"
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
            accessibilityLabel={`See all ${own.length} ${type.name} sessions`}
          >
            <Text style={styles.moreLabel}>See more</Text>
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
  const none = records.sessions === 0;

  return (
    <View style={styles.figures}>
      <Figure label="Sessions" value={none ? '—' : String(records.sessions)} />
      <Figure label="Distance" value={none ? '—' : `${(records.totalDistanceM / 1000).toFixed(1)} km`} />
      <Figure
        label="Longest"
        value={records.longestDuration ? formatDuration(records.longestDuration.durationSeconds) : '—'}
      />
      <Figure
        label="Avg speed"
        value={records.averageSpeedKmh === null ? '—' : formatSpeed(records.averageSpeedKmh)}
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
