import { useMemo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MapTrifoldIcon } from 'phosphor-react-native';

import { mapLibreModule } from '@/features/native';
import { useStrings } from '@/i18n';
import type { SeriesPoint } from '@/lib';
import { makeStyles, typography, useTheme } from '@/theme';

interface Props {
  points: readonly SeriesPoint[];
  /**
   * `follow` keeps the newest fix centred, for the live window: a fitted
   * camera zooms out as the run grows, so what you are doing right now gets
   * smaller the longer you do it. `fit` frames the whole route, for a
   * finished session, where the shape is the point.
   */
  mode: 'follow' | 'fit';
  /**
   * False inside the route carousel. A map that pans and zooms captures the
   * horizontal swipe the pager needs, and the carousel stops being swipeable
   * exactly where most of its surface is.
   */
  interactive?: boolean;
  height?: number;
  /** Laid over the map — the carousel's corner cards. */
  children?: ReactNode;
}

/**
 * A recorded route on MapLibre, over OpenFreeMap tiles: no account, no key,
 * no billing, which is what keeps "no secrets in v1" true.
 *
 * **One line per segment.** A pause starts a new segment (see
 * `lib/cardio-clock.ts`), and drawing the route as one line would join the
 * last fix before a break to the first one after it — a straight line across
 * the map that nobody ran. A MultiLineString has a gap there instead.
 *
 * **A TextureView on Android.** The default GLSurfaceView draws in its own
 * layer behind the window, and inside a Modal or a pager that layer does not
 * clip, fade or move with the view around it. A TextureView is an ordinary
 * view and does all three, at a small cost in battery that a map on screen
 * for a minute does not notice.
 *
 * Renders nothing with fewer than two points: the caller shows why instead
 * (location refused, still searching), which says more than an empty map.
 *
 * **Inside Expo Go there is no MapLibre** (see `features/native`), so the same
 * space says where the map can be seen instead. The route itself is recorded
 * and saved either way; only the drawing needs the installed app.
 */
export function CardioRouteMap({
  points, mode, interactive = true, height = 260, children,
}: Props) {
  const styles = useStyles();
  const t = useStrings();
  const { colors, scheme } = useTheme();

  const geometry = useMemo(() => routeGeometry(points), [points]);
  if (geometry === null) return null;

  if (mapLibreModule === null) {
    return (
      <View style={[styles.wrap, styles.unavailable, { height }]}>
        <MapTrifoldIcon size={22} color={colors.textFaint} />
        <Text style={styles.unavailableText}>{t.cardio.mapInExpoGo}</Text>
        {children}
      </View>
    );
  }

  const { Camera, GeoJSONSource, Layer, Map } = mapLibreModule;
  const latest = points[points.length - 1];

  return (
    <View style={[styles.wrap, { height }]}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={scheme === 'light' ? OPEN_FREE_MAP_LIGHT : OPEN_FREE_MAP_DARK}
        androidView="texture"
        logo={false}
        attribution={false}
        compass={false}
        dragPan={interactive}
        touchZoom={interactive}
        doubleTapZoom={interactive}
        doubleTapHoldZoom={interactive}
        touchRotate={interactive}
        touchPitch={interactive}
      >
        {mode === 'follow' ? (
          <Camera center={[latest.longitude, latest.latitude]} zoom={15} />
        ) : (
          <Camera bounds={geometry.bounds} padding={FIT_PADDING} />
        )}

        <GeoJSONSource id="route" data={geometry.line}>
          {/* Wide and soft underneath: lifts the line off the basemap without a second colour. */}
          <Layer
            id="route-glow"
            type="line"
            layout={ROUND_LINE}
            paint={{ 'line-color': colors.accent, 'line-width': 9, 'line-opacity': 0.25 }}
          />
          <Layer
            id="route-line"
            type="line"
            layout={ROUND_LINE}
            paint={{ 'line-color': colors.accent, 'line-width': 4 }}
          />
        </GeoJSONSource>

        {/* Hollow where you started, filled where you are or finished: shape, not hue. */}
        <GeoJSONSource id="route-ends" data={geometry.ends}>
          <Layer
            id="route-end-fill"
            type="circle"
            paint={{
              'circle-radius': 6,
              'circle-color': colors.text,
              'circle-opacity': ['match', ['get', 'role'], 'start', 0, 1],
              'circle-stroke-width': 2,
              'circle-stroke-color': colors.text,
            }}
          />
        </GeoJSONSource>
      </Map>

      {children}

      {/* Required by OpenFreeMap, and small enough not to compete with the route. Names, the same in every language: i18n-ignore */}
      <Text style={styles.credit} pointerEvents="none">© OpenMapTiles · OpenStreetMap</Text>
    </View>
  );
}

const OPEN_FREE_MAP_DARK = 'https://tiles.openfreemap.org/styles/dark';
/** OpenFreeMap's light basemap, so the map follows the app into light mode. */
const OPEN_FREE_MAP_LIGHT = 'https://tiles.openfreemap.org/styles/positron';
const FIT_PADDING = { top: 36, right: 36, bottom: 36, left: 36 };
/*
  Round caps and joins, in MapLibre's own style-spec names. Layout rather
  than paint: they decide the line's geometry, not its colour.
*/
const ROUND_LINE = { 'line-cap': 'round', 'line-join': 'round' } as const;

type Position = [number, number];

/**
 * The route as GeoJSON: one line per segment of two or more points, the two
 * ends, and the bounds to frame them. Null when there is nothing to draw.
 */
function routeGeometry(points: readonly SeriesPoint[]) {
  if (points.length < 2) return null;

  const segments: Position[][] = [];
  let current: Position[] = [];
  let segment = points[0].segment;
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  for (const point of points) {
    if (point.segment !== segment) {
      segments.push(current);
      current = [];
      segment = point.segment;
    }
    current.push([point.longitude, point.latitude]);
    west = Math.min(west, point.longitude);
    east = Math.max(east, point.longitude);
    south = Math.min(south, point.latitude);
    north = Math.max(north, point.latitude);
  }
  segments.push(current);

  const drawn = segments.filter((line) => line.length > 1);
  if (drawn.length === 0) return null;

  const first = points[0];
  const last = points[points.length - 1];

  return {
    bounds: [west, south, east, north] as [number, number, number, number],
    line: {
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'MultiLineString' as const, coordinates: drawn },
    },
    ends: {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: { role: 'start' },
          geometry: { type: 'Point' as const, coordinates: [first.longitude, first.latitude] },
        },
        {
          type: 'Feature' as const,
          properties: { role: 'end' },
          geometry: { type: 'Point' as const, coordinates: [last.longitude, last.latitude] },
        },
      ],
    },
  };
}

const useStyles = makeStyles((t) => ({
  wrap: {
    borderRadius: t.radius.lg,
    overflow: 'hidden',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  unavailable: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.xl,
  },
  unavailableText: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
  },
  credit: {
    position: 'absolute',
    right: 6,
    bottom: 4,
    ...typography.caption,
    fontSize: 9,
    color: t.colors.textFaint,
  },
}));
