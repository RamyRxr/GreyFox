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
  estimateCalories, formatClock, formatDuration, formatPace, paceSecondsPerKm,
  parseNumber, todayKey,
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
 * The map is MapLibre against OpenFreeMap tiles — no account, no billing, no
 * API key, which is what keeps `docs/principles.md`'s "v1 ships with no secrets" true.
 * The reasoning is in `components/cardio/route-map.tsx`; this screen only
 * hands it a track. **Neither it nor `expo-location` runs in Expo Go**, so
 * from here the daily loop is a development build.
 */
export default function RecordingScreen() {
  const styles = useStyles();

  const router = useRouter();
  const params = useLocalSearchParams<{
    typeId?: string;
    /** Kilometres, as typed. Empty unless the target mode was "distance". */
    distance?: string;
    /** Seconds. Empty unless the target mode was "time". */
    duration?: string;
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
  /*
    The time target, which the Start screen could not send until it had a mode
    to send it in. Seconds on the wire and seconds in the column, so nothing
    here converts anything. See trap 2.
  */
  const targetSeconds = parseNumber(params.duration ?? '');

  const finish = () => {
    /* The id and the timestamps belong to the repository — see `entity.ts`. */
    saveSession({
      /*
        The param, not `type?.id`. `useCardioType` is a live query too, so
        `type` is undefined for the first renders of this screen — and the old
        `?? ''` fallback meant a session finished inside that window was
        written against no activity at all. The param is already a real id;
        the lookup exists to get the *name*, not to confirm the id is real.
      */
      cardioTypeId: type?.id ?? params.typeId ?? '',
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
      targetDurationSeconds: targetSeconds === null ? null : Math.round(targetSeconds),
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

        **The map is not wrapped in the placeholder box**, and used to be. That
        box is 180 points tall and centres its child on the cross axis, while
        the map sets a height of 260 and no width at all — so centring gave it
        nothing to be wide against and squeezed it to a sliver. The two are
        alternatives, not a container and its contents.
      */}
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

      <StatRow>
        <StatTile value={(distanceM / 1000).toFixed(2)} label="km" accent />
        <StatTile value={formatPace(pace)} label="min/km" />
        <StatTile value={String(calories)} label="kcal" />
      </StatRow>

      {/*
        Whichever target was set, measured in its own units.

        Only one can be showing: the Start screen sends a distance or a time,
        never both, because the mode that produced it is exclusive. Reading
        the elapsed clock against a time target rather than deriving it from
        distance keeps the bar honest when the GPS is still searching — the
        seconds are true even when the metres are not there yet.
      */}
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

      {targetSeconds !== null ? (
        <Card>
          <CardLabel>{formatDuration(targetSeconds)} target</CardLabel>
          <View style={styles.progressWrap}>
            <ProgressBar progress={seconds / targetSeconds} />
            <Text style={styles.progressLabel}>
              {formatClock(seconds)} / {formatClock(targetSeconds)}
              {seconds >= targetSeconds ? ' · done' : ''}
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

      {/*
        This line said "distance is simulated at a steady pace until GPS is
        wired up" for as long as that was true, and for a while after it
        stopped being. A screen that describes its own numbers as fake while
        measuring real ones is worse than a screen that says nothing.
      */}
      <Text style={styles.hint}>
        {splits.length > 0
          ? 'Laps are shown while recording and are not saved with the session.'
          : 'Finishing saves the session, and its route, to the activity’s history.'}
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
  /*
    The box shown while there is no route yet. Dashed, because it is a space
    reserved for something that has not arrived — the same language the "add"
    tiles use elsewhere — and a fixed height rather than `flex: 1`, which
    inside a scrolling column resolves to nothing.
  */
  mapWaiting: {
    height: 180,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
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
