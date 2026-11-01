import { Text, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { MapTrifoldIcon } from 'phosphor-react-native';

import { CardioRouteMap } from './route-map';
import { useSessionTrack } from '@/features/cardio';
import { useStrings } from '@/i18n';
import { averageSpeedKmh, formatTimeOfDay } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioSession } from '@/types';

const MAP_HEIGHT = 250;
/** Pages this far from the current one mount their map; the rest are empty until reached. */
const MOUNT_RADIUS = 1;

interface Props {
  /** This activity's sessions, newest first. Every page is a real session. */
  sessions: readonly CardioSession[];
  page: number;
  onPageChange: (page: number) => void;
}

/**
 * One activity's routes, swiped through a session at a time.
 *
 * **Only the current page and its neighbours hold a map.** Each is a live
 * MapLibre view with its own GL context and tile cache; a year of runs
 * mounted at once is a pager that stutters on the first swipe and then runs
 * out of memory. A page two away is an empty frame until it is one away,
 * which is always before it can be seen.
 *
 * **The maps inside cannot be panned or zoomed.** A map that takes gestures
 * captures the horizontal drag the pager needs, and the carousel would stop
 * swiping exactly where most of its surface is.
 */
export function RouteCarousel({ sessions, page, onPageChange }: Props) {
  const styles = useStyles();
  const t = useStrings();

  return (
    <View style={styles.wrap}>
      <PagerView
        style={styles.pager}
        initialPage={Math.min(page, Math.max(0, sessions.length - 1))}
        onPageSelected={(event) => onPageChange(event.nativeEvent.position)}
        overdrag
      >
        {sessions.map((session, index) => (
          <View key={session.id} style={styles.page} collapsable={false}>
            {Math.abs(index - page) <= MOUNT_RADIUS ? <RoutePage session={session} /> : null}
          </View>
        ))}
      </PagerView>
      {sessions.length > 1 ? (
        <Text style={styles.position} accessibilityLiveRegion="polite">
          {t.cardio.carousel.position(page + 1, sessions.length)}
        </Text>
      ) : null}
    </View>
  );
}

function RoutePage({ session }: { session: CardioSession }) {
  const styles = useStyles();
  const points = useSessionTrack(session.id);
  const t = useStrings();
  const words = t.cardio.figures;

  const corners = (
    <>
      <Corner style={styles.topLeft} label={words.duration} value={t.format.duration(session.durationSeconds)} />
      <Corner style={styles.topRight} label={words.distance} value={t.format.km(session.distanceM)} />
      <Corner
        style={styles.bottomLeft}
        label={words.speed}
        value={t.format.speed(averageSpeedKmh(session.distanceM, session.durationSeconds))}
      />
      <Corner style={styles.bottomRight} label={words.calories} value={t.format.kcal(session.calories ?? 0)} />
    </>
  );

  return (
    <View style={styles.pageInner}>
      <Text style={styles.when} numberOfLines={1}>
        {`${t.dates.fullDate(session.sessionDate)} · ${formatTimeOfDay(session.startedAt)}`}
      </Text>
      {points.length > 1 ? (
        <CardioRouteMap points={points} mode="fit" interactive={false} height={MAP_HEIGHT}>
          {corners}
        </CardioRouteMap>
      ) : (
        <View style={[styles.noRoute, { height: MAP_HEIGHT }]}>
          <MapTrifoldIcon size={22} color={colors.textFaint} />
          <Text style={styles.noRouteText}>{t.cardio.noRouteRecorded}</Text>
          {corners}
        </View>
      )}
    </View>
  );
}

function Corner({ label, value, style }: { label: string; value: string; style: object }) {
  const styles = useStyles();
  return (
    <View style={[styles.corner, style]} pointerEvents="none" accessible accessibilityLabel={`${label}, ${value}`}>
      <Text style={styles.cornerLabel}>{label}</Text>
      <Text style={styles.cornerValue}>{value}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xs },
  pager: { height: MAP_HEIGHT + 28 },
  page: { flex: 1 },
  pageInner: { gap: t.spacing.xs },
  when: { ...typography.row, fontWeight: '600', color: t.colors.text, textAlign: 'center' },
  position: {
    ...typography.caption,
    fontSize: 11.5,
    color: t.colors.textFaint,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  noRoute: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderStyle: 'dashed',
  },
  noRouteText: { ...typography.row, color: t.colors.textSecondary },
  /* Floating over the map, not docked to it: the panel says it belongs to the map. */
  corner: {
    position: 'absolute',
    paddingHorizontal: t.spacing.sm,
    paddingVertical: 5,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface + 'ee',
    borderWidth: 1,
    borderColor: t.colors.divider,
    minWidth: 72,
  },
  topLeft: { top: t.spacing.sm, left: t.spacing.sm },
  topRight: { top: t.spacing.sm, right: t.spacing.sm, alignItems: 'flex-end' },
  bottomLeft: { bottom: t.spacing.lg, left: t.spacing.sm },
  bottomRight: { bottom: t.spacing.lg, right: t.spacing.sm, alignItems: 'flex-end' },
  cornerLabel: {
    ...typography.cardLabel,
    fontSize: 9.5,
    color: t.colors.textMuted,
    textTransform: 'uppercase',
  },
  cornerValue: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '700',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
}));
