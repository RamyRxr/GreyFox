import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { FlagIcon, MapPinIcon, PauseIcon, PlayIcon, StopIcon } from 'phosphor-react-native';

import {
  Button, Card, CardLabel, MatrixClock, ProgressBar, Row, Screen, ScreenHeader,
  StatRow, StatTile,
} from '@/components';
import { useCardioType, useSaveCardioSession } from '@/features/cardio';
import {
  estimateCalories, formatClock, formatPace, paceSecondsPerKm, parseNumber, todayKey,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

/** Stand-in pace until GPS is wired: a steady 6:15 per kilometre. */
const SIMULATED_METRES_PER_SECOND = 1000 / 375;

/**
 * `record-live` — the running session.
 *
 * Two deliberate differences from the prototype artboard: no BPM tile, because
 * a phone cannot read heart rate and heart rate is out of scope for v1; and a
 * map, which the artboard is missing despite the route being the whole point.
 *
 * The map stays a placeholder through the UI pass — a real one needs
 * `react-native-maps`, a Google Maps key and a development build.
 *
 * Distance advances with the clock so pace holds steady. An earlier version
 * kept distance constant while the timer ran, which made the pace figure climb
 * forever — the kind of wrong that looks plausible for the first ten seconds.
 * When GPS lands, this simulation is replaced by accumulated track points and
 * everything downstream stays as it is.
 */
export default function RecordingScreen() {
  const styles = useStyles();

  const router = useRouter();
  const params = useLocalSearchParams<{
    typeId?: string; distance?: string; duration?: string; calories?: string;
  }>();

  const type = useCardioType(params.typeId);
  const saveSession = useSaveCardioSession();

  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  /** Elapsed seconds at each split, so laps are derived rather than tracked. */
  const [splits, setSplits] = useState<number[]>([]);
  const startedAt = useRef(new Date().toISOString());

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const distanceM = seconds * SIMULATED_METRES_PER_SECOND;
  const pace = paceSecondsPerKm(seconds, distanceM);
  const calories = estimateCalories(seconds, distanceM);

  const targetKm = parseNumber(params.distance ?? '');
  const targetM = targetKm === null ? null : targetKm * 1000;

  const finish = () => {
    saveSession({
      id: `cs-${Date.now()}`,
      createdAt: startedAt.current,
      updatedAt: new Date().toISOString(),
      deletedAt: null,
      cardioTypeId: type?.id ?? '',
      sessionDate: todayKey(),
      status: 'completed',
      startedAt: startedAt.current,
      endedAt: new Date().toISOString(),
      title: type ? `${type.name} session` : 'Session',
      durationSeconds: seconds,
      distanceM: Math.round(distanceM),
      calories,
      notes: null,
      targetDistanceM: targetM,
      targetDurationSeconds: null,
      targetCalories: null,
      targetPaceSPerKm: null,
    });
    router.dismissTo('/today');
  };

  return (
    <Screen>
      <ScreenHeader
        variant="page"
        subtitle="Recording"
        title={type?.name ?? 'Session'}
      />

      {/*
        The clock was the header title, which capped it at header size and put
        the least changing thing on the screen — the activity name — in the
        most prominent slot. A running session has one number that matters and
        it should be unmissable.
      */}
      <View style={styles.clockPanel}>
        <MatrixClock value={formatClock(seconds)} dotSize={5} gap={2.5} />
        <Text style={styles.clockCaption}>ELAPSED</Text>
      </View>

      <View style={styles.map}>
        <MapPinIcon size={22} color={colors.textFaint} />
        <Text style={styles.mapLabel}>Route map</Text>
        <Text style={styles.mapHint}>
          Drawn live from GPS once the development build lands
        </Text>
      </View>

      <StatRow>
        <StatTile value={(distanceM / 1000).toFixed(2)} label="km" accent />
        <StatTile value={formatPace(pace)} label="min/km" />
        <StatTile value={String(calories)} label="kcal" />
      </StatRow>

      {targetM !== null ? (
        <Card>
          <CardLabel>{targetKm?.toFixed(1)} km target</CardLabel>
          <View style={styles.progressWrap}>
            <ProgressBar progress={distanceM / targetM} />
            <Text style={styles.progressLabel}>
              {(distanceM / 1000).toFixed(2)} / {targetKm?.toFixed(1)} km
            </Text>
          </View>
        </Card>
      ) : null}

      {/*
        Splits, for interval sessions. Storing the elapsed time at each tap
        means every lap duration is a subtraction rather than a second clock
        that could drift out of step with the first.
      */}
      <Button
        variant="secondary"
        label="Lap"
        icon={<FlagIcon size={15} color={colors.text} />}
        onPress={() => setSplits((current) => [...current, seconds])}
      />

      {splits.length > 0 ? (
        <Card>
          <CardLabel>Splits</CardLabel>
          {splits.map((split, index) => (
            <Row
              key={index}
              label={`Lap ${index + 1}`}
              value={formatClock(split - (splits[index - 1] ?? 0))}
            />
          ))}
        </Card>
      ) : null}

      <View style={styles.controls}>
        <Button
          variant="secondary"
          label={running ? 'Pause' : 'Resume'}
          icon={
            running
              ? <PauseIcon size={15} color={colors.text} weight="fill" />
              : <PlayIcon size={15} color={colors.text} weight="fill" />
          }
          onPress={() => setRunning((value) => !value)}
          style={styles.control}
        />
        <Button
          label="Finish & save"
          icon={<StopIcon size={15} color={colors.onAccent} weight="fill" />}
          onPress={finish}
          style={styles.control}
        />
      </View>

      <Text style={styles.hint}>
        Distance is simulated at a steady pace until GPS is wired up. Finishing
        saves the session to the activity&apos;s history.
      </Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  clockPanel: {
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xl,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  clockCaption: {
    ...typography.caption,
    fontSize: 12,
    letterSpacing: 1.4,
    color: t.colors.textMuted,
  },
  map: {
    height: 180,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  mapLabel: { ...typography.row, color: t.colors.textSecondary },
  mapHint: { ...typography.caption, color: t.colors.textFaint },
  progressWrap: { paddingHorizontal: 12, paddingBottom: 12, gap: 6 },
  progressLabel: {
    ...typography.caption,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  controls: { flexDirection: 'row', gap: t.spacing.sm },
  control: { flex: 1 },
  hint: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
