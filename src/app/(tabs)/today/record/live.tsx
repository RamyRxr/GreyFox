import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import {
  FlagIcon, MapPinIcon, PauseIcon, PlayIcon, StopIcon, WarningIcon,
} from 'phosphor-react-native';

import {
  Button, Card, CardioRouteMap, CardLabel, MatrixClock, ProgressBar, Row, Screen,
  ScreenHeader, StatRow, StatTile,
} from '@/components';
import { useCardioType, useRecording, useSaveCardioSession } from '@/features/cardio';
import {
  estimateCalories, formatClock, formatPace, paceSecondsPerKm, parseNumber, todayKey,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

/**
 * `record-live` — the running session.
 *
 * Two deliberate differences from the prototype artboard: no BPM tile, because
 * a phone cannot read heart rate and heart rate is out of scope for v1; and a
 * map, which the artboard is missing despite the route being the whole point.
 *
 * **Distance is GPS now, not a simulation.** It used to advance with the
 * clock at a fixed 6:15 pace, which kept the numbers self-consistent while
 * there was nothing real behind them. Every metre now comes through the
 * filters in `lib/gps.ts` — accuracy, a movement floor, a teleport ceiling —
 * so a phone sitting on a bench records nothing instead of a kilometre.
 *
 * The screen says which of those is happening. A distance that has stopped
 * moving with no explanation is what makes people give up on a tracker
 * mid-run, so "searching" is stated rather than implied.
 *
 * The map is `expo-maps`, which is Expo's own module and versioned with the
 * SDK — `react-native-maps` is the older third-party answer and is not what
 * SDK 57 ships. **Neither this nor `expo-location` runs in Expo Go**, so from
 * here the daily loop is a development build.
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
  /*
    Paused means paused. The subscription is torn down rather than left
    running and ignored, so a break does not quietly add the walk to the
    café — and the battery is not spent on fixes nothing will use.
  */
  const recording = useRecording(running);
  /** Elapsed seconds at each split, so laps are derived rather than tracked. */
  const [splits, setSplits] = useState<number[]>([]);
  const startedAt = useRef(new Date().toISOString());

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const distanceM = recording.distanceM;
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
    },
    /*
      The route goes with the session, in the same transaction. Saving the
      distance and losing the shape would be the worst of both: a run you can
      see in a total and never look at again.
    */
    recording.track);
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

      {/*
        The route, drawn from the fixes that survived the filters.

        Nothing is drawn until there are two of them: a polyline of one point
        is an invisible line, and an empty map with a spinner says more than a
        map with nothing on it.
      */}
      <View style={styles.map}>
        {recording.track.length > 1 ? (
          <CardioRouteMap
            track={recording.track}
            seconds={seconds}
            distanceM={distanceM}
          />
        ) : (
          <View style={styles.mapWaiting}>
            {recording.status === 'denied' ? (
              <>
                <WarningIcon size={22} color={colors.warm} />
                <Text style={styles.mapLabel}>No location permission</Text>
                <Text style={styles.mapHint}>
                  Time still records. Distance and route need location access.
                </Text>
              </>
            ) : (
              <>
                <MapPinIcon size={22} color={colors.textFaint} />
                <Text style={styles.mapLabel}>
                  {recording.status === 'requesting' ? 'Asking for location' : 'Finding you'}
                </Text>
                <Text style={styles.mapHint}>
                  {recording.accuracyM === null
                    ? 'Waiting for the first fix'
                    : `Accurate to ${Math.round(recording.accuracyM)} m — needs 30 m or better`}
                </Text>
              </>
            )}
          </View>
        )}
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
  mapWaiting: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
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
