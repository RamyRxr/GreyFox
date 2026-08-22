import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MapPinIcon, PauseIcon, PlayIcon, StopIcon } from 'phosphor-react-native';

import {
  Button, Card, CardLabel, ProgressBar, Screen, ScreenHeader, StatRow, StatTile,
} from '@/components';
import { colors, radius, spacing, typography } from '@/theme';

const TARGET_M = 5000;

/**
 * `record-live` — the running session.
 *
 * Two deliberate differences from the prototype artboard:
 *
 *   - No BPM tile. A phone cannot read heart rate, and heart rate is out of
 *     scope for v1, so the tile had no data source.
 *   - A map, which the artboard is missing despite the route being the whole
 *     point of GPS tracking.
 *
 * The map is a placeholder here. It stays a placeholder through the UI pass
 * because rendering a real one needs `react-native-maps`, a Google Maps API
 * key, and a development build — none of which the UI pass requires.
 *
 * The clock below ticks from local state. In the real screen this comes from
 * the Zustand recording store, not from the database: writing a row per second
 * and reading it back through a live query would re-run every subscribed
 * component once a second for the length of the run.
 */
export default function RecordingScreen() {
  const router = useRouter();
  const [seconds, setSeconds] = useState(1458);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const distanceM = 3200;
  const paceSPerKm = distanceM > 0 ? (seconds / distanceM) * 1000 : 0;

  return (
    <Screen>
      <ScreenHeader back kicker="Recording · Running" title={formatClock(seconds)} />

      <View style={styles.map}>
        <MapPinIcon size={22} color={colors.textFaint} />
        <Text style={styles.mapLabel}>Route map</Text>
        <Text style={styles.mapHint}>
          Drawn live from GPS once the development build lands
        </Text>
      </View>

      <StatRow>
        <StatTile value={(distanceM / 1000).toFixed(2)} label="km" accent />
        <StatTile value={formatPace(paceSPerKm)} label="min/km" />
        <StatTile value="248" label="kcal" />
      </StatRow>

      <Card>
        <CardLabel>Target · 5.0 km</CardLabel>
        <View style={styles.progressWrap}>
          <ProgressBar progress={distanceM / TARGET_M} />
          <Text style={styles.progressLabel}>
            {(distanceM / 1000).toFixed(1)} / {(TARGET_M / 1000).toFixed(1)} km
          </Text>
        </View>
      </Card>

      <View style={styles.controls}>
        <Button
          variant="secondary"
          label={running ? 'PauseIcon' : 'Resume'}
          icon={
            running ? (
              <PauseIcon size={15} color={colors.text} weight="fill" />
            ) : (
              <PlayIcon size={15} color={colors.text} weight="fill" />
            )
          }
          onPress={() => setRunning((value) => !value)}
          style={styles.control}
        />
        <Button
          label="Finish & save"
          icon={<StopIcon size={15} color={colors.onAccent} weight="fill" />}
          onPress={() => router.back()}
          style={styles.control}
        />
      </View>
    </Screen>
  );
}

function formatClock(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

function formatPace(secondsPerKm: number): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return '—';
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = Math.round(secondsPerKm % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  map: {
    height: 190,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  mapLabel: { ...typography.row, color: colors.textSecondary },
  mapHint: { ...typography.caption, color: colors.textFaint },
  progressWrap: { paddingHorizontal: 12, paddingBottom: 12, gap: 6 },
  progressLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  controls: { flexDirection: 'row', gap: spacing.sm },
  control: { flex: 1 },
});
