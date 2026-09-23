import { StyleSheet, Text, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';

import { formatDuration, formatKm, type Fix } from '@/lib';
import { makeStyles, typography, useTheme } from '@/theme';

interface Props {
  /** The accepted fixes, oldest first. Fewer than two draws nothing. */
  track: Fix[];
  /** Seconds elapsed, for the overlay. */
  seconds: number;
  /** Metres covered, for the overlay. */
  distanceM: number;
}

/**
 * A basemap with no API key, and the route drawn on it.
 *
 * ## Why MapLibre and OpenFreeMap rather than Google
 *
 * Google's Android SDK is free to *use*, but it requires a Cloud project with
 * billing attached and a key restricted by package name and SHA-1 — an
 * account, a card and a secret to manage, for a personal tracker. OpenFreeMap
 * needs none of those: no registration, no key, no request limit, and
 * commercial use is explicitly allowed. Attribution is the price, and
 * MapLibre renders it itself.
 *
 * It also keeps `docs/principles.md`'s "no secrets in v1" true. A Maps key was the only
 * secret this app was ever going to need.
 *
 * **Tiles still need a network.** The recording does not — distance, pace and
 * the route are all computed and stored on the phone — so a run in a dead
 * spot records correctly and simply draws without streets behind it. That is
 * the one place this departs from the app's offline promise, and it is the
 * map only, never the data.
 *
 * ## The route is one colour
 *
 * A single hue, separated by weight rather than by a second colour: a wide
 * soft line under a narrow bright one reads as a route with a glow, where two
 * hues would read as two routes. The start is a hollow ring and the end a
 * filled dot, which is the one place a second shape is worth more than a
 * second colour.
 */
export function CardioRouteMap({ track, seconds, distanceM }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();

  if (track.length < 2) return null;

  const coordinates = track.map((fix) => [fix.longitude, fix.latitude]);
  const latest = track[track.length - 1];

  const line = {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates },
  };

  const ends = {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: { role: 'start' },
        geometry: { type: 'Point' as const, coordinates: coordinates[0] },
      },
      {
        type: 'Feature' as const,
        properties: { role: 'end' },
        geometry: {
          type: 'Point' as const,
          coordinates: coordinates[coordinates.length - 1],
        },
      },
    ],
  };

  return (
    <View style={styles.wrap}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={OPEN_FREE_MAP_DARK}
        logo={false}
        attribution
        compass={false}
      >
        {/*
          The camera follows the newest fix rather than fitting the whole
          route. A fitted camera zooms out as the run grows, so the thing you
          are doing right now gets smaller the longer you do it — backwards
          for a screen glanced at mid-stride.
        */}
        <Camera center={[latest.longitude, latest.latitude]} zoom={15} />

        <GeoJSONSource id="route" data={line}>
          {/* Wide and soft underneath — the glow that lifts the line off the
              basemap without introducing a second colour. */}
          <Layer
            id="route-glow"
            type="line"
            style={{
              lineColor: colors.accent,
              lineWidth: 9,
              lineOpacity: 0.25,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          />
          <Layer
            id="route-line"
            type="line"
            style={{
              lineColor: colors.accent,
              lineWidth: 4,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          />
        </GeoJSONSource>

        {/*
          Hollow where you started, filled where you are — shape rather than
          hue, so the pair reads at a glance without spending a colour.
        */}
        <GeoJSONSource id="route-ends" data={ends}>
          <Layer
            id="route-end-fill"
            type="circle"
            style={{
              circleRadius: 6,
              circleColor: colors.text,
              circleOpacity: ['match', ['get', 'role'], 'start', 0, 1],
              circleStrokeWidth: 2,
              circleStrokeColor: colors.text,
            }}
          />
        </GeoJSONSource>
      </Map>

      {/*
        The overlay, top-left: elapsed and distance, tabular so neither
        jitters as it counts. A bar in the route's own colour ties the figures
        to the line they describe.
      */}
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.overlayRow}>
          <View style={styles.swatch} />
          <Text style={styles.overlayTime}>{formatDuration(seconds)}</Text>
          <Text style={styles.overlayDistance}>{formatKm(distanceM, 1)}</Text>
        </View>
      </View>

      <Text style={styles.credit}>© OpenMapTiles · OpenStreetMap</Text>
    </View>
  );
}

/**
 * OpenFreeMap's "Dark" style.
 *
 * A URL rather than an inlined style document: the style is theirs to update,
 * and pinning a copy here would freeze the basemap at whatever it looked like
 * the day it was pasted.
 */
const OPEN_FREE_MAP_DARK = 'https://tiles.openfreemap.org/styles/dark';

const useStyles = makeStyles((t) => ({
  wrap: {
    height: 260,
    borderRadius: t.radius.lg,
    overflow: 'hidden',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  /*
    Floating over the map, not docked to it — the translucent panel is what
    says "this belongs to the map" rather than "this is a row under it".
  */
  overlay: {
    position: 'absolute',
    top: t.spacing.md,
    left: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface + 'f0',
    borderWidth: 1,
    borderColor: t.colors.divider,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
  },
  overlayRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  /* The route's colour, as a bar — a swatch that matches the line. */
  swatch: {
    width: 3,
    height: 16,
    borderRadius: 2,
    backgroundColor: t.colors.accent,
  },
  overlayTime: {
    ...typography.row,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  overlayDistance: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  /* Required by OpenFreeMap, and small enough not to compete with the route. */
  credit: {
    position: 'absolute',
    right: 6,
    bottom: 4,
    ...typography.caption,
    fontSize: 9,
    color: t.colors.textFaint,
  },
}));
