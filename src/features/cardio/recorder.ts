import * as Location from 'expo-location';

import * as bodyRepo from '@/db/repositories/body';
import * as repo from '@/db/repositories/cardio';
import type { RecordedPoint } from '@/db/repositories/cardio';
import { IN_EXPO_GO } from '@/features/native';
import { builtInName } from '@/i18n/built-in';
import { currentStrings } from '@/i18n/current';
import {
  acceptFix, buildTimeline, DEFAULT_BODY_WEIGHT_KG, EMPTY_LEDGER, EMPTY_TRACK, fixMovingSeconds,
  movingSecondsAt, pauseClock, resumeClock, startClock, targetColumns,
  targetFromColumns, timelineCalories, todayKey, weightAt, type CardioTarget,
  type RecordingClock, type TrackState,
} from '@/lib';
import {
  alertsAtFix, beginAlerts, endAlerts, pauseAlerts, resetAlerts, restoreAlerts, resumeAlerts,
} from './run-alerts';
import { useCardioRecording, type ActiveRecording, type GpsState } from '@/stores/cardio-recording';
import type { CardioType, DateKey } from '@/types';

/**
 * The cardio recorder: location in, database out, one session at a time.
 *
 * **The arithmetic is not here.** Every metre comes from `acceptFix` over
 * `lib/gps.ts`, every second from `lib/cardio-clock.ts`, every calorie from
 * `lib/cardio-energy.ts` — all pure and tested. This file is the part that
 * needs a phone: permissions, the location service, and when to write. It is
 * kept to wiring for exactly that reason.
 *
 * ## Why a foreground service, and no background permission
 *
 * `watchPositionAsync` is a foreground subscription: lock the screen and the
 * fixes stop, and a run becomes a straight line from where the screen went off
 * to where it came back on. `startLocationUpdatesAsync` with a
 * `foregroundService` runs under a notification that keeps the app alive with
 * the screen off — and, per the installed `expo-location`, it needs **only the
 * foreground ("while using the app") grant**, because the service is started
 * by the user while the app is open. So the app never asks for "Allow all the
 * time", which on Android 11+ means sending the user to the system settings.
 *
 * If the service will not start, a foreground watcher stands in and the live
 * window says the screen has to stay on (`foregroundOnly`).
 *
 * ## What survives the app being killed
 *
 * The session row is written at Start and the route is appended as it comes
 * in, flushed every few seconds. A killed app loses at most the unflushed
 * tail; the next launch finds the row (`recoverRecording`) and puts the
 * session back **paused** — whether you kept moving while it was dead is not
 * something the app can know, so it does not guess.
 */

export const CARDIO_LOCATION_TASK = 'greyfox-cardio-location';

/**
 * How often to ask for a fix: every two seconds or five metres.
 *
 * More often costs battery for points a runner cannot tell apart; less often
 * starts cutting corners off the route, which shortens the distance on a bendy
 * path — an error that always points the same way, and so accumulates.
 */
const LOCATION_OPTIONS: Location.LocationOptions = {
  accuracy: Location.Accuracy.BestForNavigation,
  timeInterval: 2000,
  distanceInterval: 5,
};

/** Unflushed points are written once there are this many… */
const FLUSH_POINTS = 10;
/** …or once this long has passed, whichever comes first. The most a killed app can lose. */
const FLUSH_MS = 15_000;
/** How often the row's totals are brought up to date while running. */
const CHECKPOINT_MS = 15_000;

/* -------------------------------------------------------- module state */

/*
  Not in the store, because nothing renders from it: the foreground watcher,
  the points accepted but not yet written, and when the last writes happened.
*/
let watcher: Location.LocationSubscription | null = null;
let pending: RecordedPoint[] = [];
let lastFlushAt = 0;
let lastCheckpointAt = 0;
/*
  Bumped by every start and stop of the location stream. Starting awaits a
  permission prompt, and the user can press Pause, or Finish, while it is up;
  an await that comes back to a different generation stops what it started
  instead of leaving a service running for a session that has ended.
*/
let generation = 0;

const read = (): ActiveRecording | null => useCardioRecording.getState().active;

function update(change: Partial<ActiveRecording>): void {
  const active = read();
  if (active) useCardioRecording.setState({ active: { ...active, ...change } });
}

function setGps(gps: GpsState): void {
  update({ gps });
}

/* ------------------------------------------------------------ weight */

/**
 * The weight a session's calories are computed with: the latest logged on or
 * before its date, or the 70 kg default.
 *
 * `weightAt`, not `weightOn`. `weightOn` returns **0** when nothing is logged,
 * which would make every run cost 0 kcal and look like a bug in the model
 * rather than a missing weigh-in.
 */
function sessionWeight(date: DateKey): { kg: number; isDefault: boolean } {
  const logged = weightAt(bodyRepo.bodyWeightsQuery().all(), date);
  return logged !== null && logged > 0
    ? { kg: logged, isDefault: false }
    : { kg: DEFAULT_BODY_WEIGHT_KG, isDefault: true };
}

/* ------------------------------------------------------------ writes */

/**
 * Writes the unflushed points. On failure they stay pending and go with the
 * next flush, or with Finish, rather than being dropped: a write that fails
 * mid-run is almost always the database busy for a moment, and the points are
 * still in memory.
 */
function flush(sessionId: string): void {
  if (pending.length === 0) return;
  const batch = pending;
  try {
    repo.appendTrackPoints(sessionId, batch);
    pending = pending.slice(batch.length);
    lastFlushAt = Date.now();
    noteSaved(true);
  } catch {
    // Kept in `pending`; see above. Finish writes them in its transaction.
    noteSaved(false);
  }
}

function checkpoint(active: ActiveRecording, now: number): void {
  try {
    repo.checkpointRecording(active.sessionId, {
      status: active.clock.runningSince === null ? 'paused' : 'recording',
      durationSeconds: movingSecondsAt(active.clock, now),
      distanceM: active.track.distanceM,
    });
    lastCheckpointAt = now;
    noteSaved(true);
  } catch {
    /*
      The row is behind, not wrong: the next checkpoint or Finish brings it
      up to date, and recovery takes the larger of the row's time and the
      last saved point's.
    */
    noteSaved(false);
  }
}

/**
 * Says on screen when writes are failing, and stops saying it when they work.
 *
 * Kept quiet, a write that keeps failing leaves the route in memory only —
 * lost with the app if Android reclaims it — while the screen looks exactly
 * like a run being recorded. The live window shows `saveFailing`, so the one
 * person who can do something about it (finish now, free some space) knows.
 */
function noteSaved(ok: boolean): void {
  const active = read();
  if (active && active.saveFailing === ok) update({ saveFailing: !ok });
}

/**
 * Makes the location service match the session, whenever the app comes to
 * the front: nothing running unless a session is.
 *
 * Every other stop is tied to an action — Pause, Finish, Discard — and if one
 * of those failed to stop the service, nothing else would notice until a fix
 * happened to arrive. This does not wait for one.
 */
export function reconcileLocation(): void {
  const active = read();
  if (active === null || active.clock.runningSince === null) void stopUpdates();
}

/** Writes whatever is pending now — for the app going to the background. */
export function flushRecording(): void {
  const active = read();
  if (!active) return;
  flush(active.sessionId);
  checkpoint(active, Date.now());
}

/* ----------------------------------------------------------- location */

/**
 * Runs native location operations one after another, never overlapping.
 *
 * Every start and stop addresses the same task name, and none of them is
 * instant. Unserialised, a quick Pause then Resume can have the pause's
 * `stopLocationUpdatesAsync` land *after* the resume's
 * `startLocationUpdatesAsync` — stopping the service that was just started,
 * while the screen says "searching" for fixes that will never come. In a
 * queue, a stop issued first always finishes first.
 */
let nativeQueue: Promise<unknown> = Promise.resolve();

function serial<T>(operation: () => Promise<T>): Promise<T> {
  const next = nativeQueue.then(operation, operation);
  nativeQueue = next.catch(() => undefined);
  return next;
}

/**
 * The words the recorder shows outside any screen, in the app's language as
 * it is now — read at the moment of use, never when this file loaded.
 * `typeName` is the stored name, shown translated if it is still a built-in.
 */
function recorderWords(typeName: string) {
  const t = currentStrings();
  return { words: t.cardio.recorder, activity: builtInName(t.language, 'cardioType', typeName) };
}

async function startLocation(typeName: string): Promise<void> {
  const mine = ++generation;
  const stale = () => mine !== generation || read() === null;

  setGps('requesting');
  let granted = false;
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    granted = status === Location.PermissionStatus.GRANTED;
  } catch {
    if (!stale()) setGps('unavailable');
    return;
  }
  if (stale()) return;
  if (!granted) {
    setGps('denied');
    return;
  }

  setGps('searching');
  // Expo Go has no background location (see `features/native`): straight to the watcher.
  if (!IN_EXPO_GO) {
    try {
      const started = await serial(async () => {
        // Checked inside the queue: a Pause queued ahead of this has already run.
        if (stale()) return false;
        const { words, activity } = recorderWords(typeName);
        await Location.startLocationUpdatesAsync(CARDIO_LOCATION_TASK, {
          ...LOCATION_OPTIONS,
          activityType: Location.ActivityType.Fitness,
          pausesUpdatesAutomatically: false,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: words.serviceTitle(activity),
            notificationBody: words.serviceBody,
            /*
              Swiping the app away ends the service with it. The session is not
              lost — the row and the route so far are on disk, and the next launch
              puts it back paused — but a service outliving its app would keep
              collecting fixes nothing is there to use.
            */
            killServiceOnDestroy: true,
          },
        });
        return true;
      });
      if (!started) return;
      if (stale()) void stopUpdates();
      else update({ foregroundOnly: false });
      return;
    } catch {
      // The service would not start. Fall through to the foreground watcher.
    }
  }

  try {
    const subscription = await Location.watchPositionAsync(
      LOCATION_OPTIONS,
      (location) => ingestLocations([location]),
    );
    if (stale()) {
      subscription.remove();
      return;
    }
    watcher = subscription;
    update({ foregroundOnly: true });
  } catch {
    if (!stale()) setGps('unavailable');
  }
}

async function stopUpdates(): Promise<void> {
  // Inside Expo Go the service is never started, and asking about it only logs a warning.
  if (IN_EXPO_GO) return;
  try {
    await serial(async () => {
      /*
        Checked again after stopping, and stopped once more if it is still
        running: a service left behind keeps its "in progress" notification
        up and the GPS on, for a session that has ended.
      */
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (!(await Location.hasStartedLocationUpdatesAsync(CARDIO_LOCATION_TASK))) return;
        await Location.stopLocationUpdatesAsync(CARDIO_LOCATION_TASK);
      }
    });
  } catch {
    /*
      Nothing to stop, or the service already went with the app. If one is
      somehow still running, its next delivery finds no active session and
      stops it — see `ingestLocations`.
    */
  }
}

function stopLocation(): void {
  generation += 1;
  watcher?.remove();
  watcher = null;
  void stopUpdates();
}

/**
 * Fixes from the location service or the watcher, into the session.
 *
 * Called from the background task, so it may run with no screen mounted — and
 * after a relaunch, before anything has recovered the session. It recovers it
 * first; if there is still none, a service is running for a session that no
 * longer exists, and it is stopped.
 */
export function ingestLocations(locations: readonly Location.LocationObject[]): void {
  if (read() === null) {
    try {
      recoverRecording();
    } catch {
      /*
        The session cannot be read back — and this runs in a native callback,
        where a throw goes nowhere and repeats on every delivery. Stop the
        service instead; the row is still on disk, and the next launch tries
        to recover it again and says so if it cannot (see the root layout).
      */
      void stopUpdates();
      return;
    }
  }
  const active = read();
  if (active === null) {
    void stopUpdates();
    return;
  }

  const now = Date.now();
  let track: TrackState = active.track;
  let points = active.points;
  let accuracyM = active.accuracyM;
  let lastRejection = active.lastRejection;
  let ledger = active.ledger;
  let lastAlert = active.lastAlert;
  let tracked = false;

  const ordered = [...locations].sort((a, b) => a.timestamp - b.timestamp);
  for (const location of ordered) {
    const movingSeconds = fixMovingSeconds(active.clock, location.timestamp, now);
    if (movingSeconds === null) continue;

    const point: RecordedPoint = {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracyM: location.coords.accuracy ?? null,
      altitudeM: location.coords.altitude ?? null,
      speedMps: location.coords.speed ?? null,
      timestamp: location.timestamp,
      movingSeconds,
      segment: active.clock.segment,
    };

    const result = acceptFix(track, point);
    accuracyM = point.accuracyM;
    lastRejection = result.rejected;
    if (!result.accepted) continue;

    track = result.state;
    points = [...points, point];
    pending = [...pending, point];
    tracked = true;

    // Here, after each accepted fix, so the alerts work with the screen off.
    const alerting = alertsAtFix({ ...active, ledger, lastAlert }, track, movingSeconds, now);
    ledger = alerting.ledger;
    lastAlert = alerting.lastAlert;
  }

  const next: ActiveRecording = {
    ...active,
    track,
    points,
    accuracyM,
    lastRejection,
    ledger,
    lastAlert,
    gps: tracked || active.gps === 'tracking' ? 'tracking' : active.gps,
  };
  useCardioRecording.setState({ active: next });

  if (pending.length >= FLUSH_POINTS || now - lastFlushAt >= FLUSH_MS) flush(next.sessionId);
  if (now - lastCheckpointAt >= CHECKPOINT_MS) checkpoint(next, now);
}

/**
 * The location service reported an error rather than a fix — location
 * switched off, or permission taken away mid-run. Said as "unavailable", not
 * left on "searching", which would promise fixes that are not coming.
 */
export function reportLocationError(): void {
  const active = read();
  if (active && active.clock.runningSince !== null) setGps('unavailable');
}

/* ------------------------------------------------------------ controls */

export interface StartInput {
  type: Pick<CardioType, 'id' | 'name' | 'kind'>;
  target: CardioTarget;
}

/**
 * Starts a session. Refuses — returning the one already open — if there is
 * one, so no entry point can start a second.
 *
 * Throws if the row cannot be written: better that the Start button says so
 * than that a run is recorded into nothing.
 */
export function startRecording({ type, target }: StartInput): string {
  const open = read();
  if (open) return open.sessionId;

  /*
    A session can be open in the database with nothing in memory: the app
    was killed mid-run and recovery has not put it back yet, or could not.
    Starting beside it would leave two open rows, and only one would ever be
    recovered. The open one is put back instead, and Start opens it.
  */
  if (repo.activeRecording() !== null) {
    recoverRecording();
    const recovered = read();
    if (recovered) return recovered.sessionId;
  }

  /*
    The stored name, not the one the picker showed: the screens pass a
    built-in activity already translated ("Course"), and the session keeps
    the name its row holds ("Running") so every place that shows it can put
    it in whatever language the app is in by then.
  */
  const storedName = repo.allTypesQuery().all().find((candidate) => candidate.id === type.id)?.name
    ?? type.name;
  const now = Date.now();
  const date = todayKey();
  const weight = sessionWeight(date);
  const { words, activity } = recorderWords(storedName);
  const sessionId = repo.startRecording({
    cardioTypeId: type.id,
    sessionDate: date,
    startedAt: new Date(now).toISOString(),
    title: words.sessionTitle(activity),
    ...targetColumns(target),
  });

  pending = [];
  lastFlushAt = now;
  lastCheckpointAt = now;
  resetAlerts();
  useCardioRecording.setState({
    active: {
      sessionId,
      typeId: type.id,
      typeName: storedName,
      kind: type.kind,
      target,
      weightKg: weight.kg,
      weightIsDefault: weight.isDefault,
      startedAt: now,
      clock: startClock(now),
      track: EMPTY_TRACK,
      points: [],
      gps: 'requesting',
      foregroundOnly: false,
      saveFailing: false,
      ledger: EMPTY_LEDGER,
      lastAlert: null,
      alertsOnlyInApp: false,
      accuracyM: null,
      lastRejection: null,
    },
  });

  /*
    The alerts' permission prompt after the location one — two prompts at
    once is one too many — and whatever happened to the first.
  */
  void startLocation(storedName).finally(() => {
    void beginAlerts(sessionId);
  });
  return sessionId;
}

/** Paused means paused: the location stream is stopped, not ignored. */
export function pauseRecording(): void {
  const active = read();
  if (!active || active.clock.runningSince === null) return;

  const now = Date.now();
  stopLocation();
  pauseAlerts();
  const paused: ActiveRecording = { ...active, clock: pauseClock(active.clock, now), gps: 'paused' };
  useCardioRecording.setState({ active: paused });
  flush(paused.sessionId);
  checkpoint(paused, now);
}

/** A new stretch, a new segment, and the location stream back on. */
export function resumeRecording(): void {
  const active = read();
  if (!active || active.clock.runningSince !== null) return;

  const now = Date.now();
  const resumed: ActiveRecording = {
    ...active,
    clock: resumeClock(active.clock, now),
    lastRejection: null,
  };
  useCardioRecording.setState({ active: resumed });
  checkpoint(resumed, now);
  void startLocation(resumed.typeName);
  void resumeAlerts();
}

/**
 * Finishes the session and returns its id, for the summary.
 *
 * **The stored calories are computed exactly as a reader will recompute
 * them**: from the saved points, rebuilt into a timeline against the whole
 * seconds the row stores. The details window's calorie curve is built the
 * same way from the same rows, so its last point is this number — not a
 * number that agrees with it to within rounding.
 *
 * Throws if the write fails, leaving the session open so Finish can be
 * pressed again; the caller says so.
 */
export function finishRecording(): string | null {
  const active = read();
  if (!active) return null;

  const now = Date.now();
  const clock: RecordingClock = pauseClock(active.clock, now);
  const durationSeconds = Math.round(movingSecondsAt(clock, now));
  const timeline = buildTimeline(active.points, durationSeconds);

  repo.finishRecording(active.sessionId, {
    endedAt: new Date(now).toISOString(),
    durationSeconds,
    distanceM: timeline.distanceM,
    calories: timelineCalories(timeline, active.kind, active.weightKg),
  }, pending);

  stopLocation();
  endAlerts();
  pending = [];
  useCardioRecording.setState({ active: null });
  return active.sessionId;
}

/** Throws the session away, row and route. Throws if the write fails. */
export function discardRecording(): void {
  const active = read();
  if (!active) return;

  /*
    The write first. If it fails the session is still whole — still recording,
    still tracked — and the caller says so; tearing the GPS down first would
    leave a session that looks alive and records nothing.
  */
  repo.discardRecording(active.sessionId);
  stopLocation();
  endAlerts();
  pending = [];
  useCardioRecording.setState({ active: null });
}

/* ------------------------------------------------------------ recovery */

/**
 * Puts back a session the app was killed in the middle of, **paused**.
 *
 * Run once at launch, below the migration gate, and by `ingestLocations` if a
 * fix arrives before that. Moving time resumes from the larger of the row's
 * last checkpoint and the last saved point's, so neither a missed checkpoint
 * nor a missed flush can make it go backwards.
 *
 * A read failure here is not swallowed: it is thrown to the root layout's
 * gate, like the workout draft's, because an open session the app cannot read
 * is a state it does not understand.
 */
export function recoverRecording(): void {
  if (read() !== null) return;

  const row = repo.activeRecording();
  if (row === null) {
    /*
      No session, but the location task can still be registered: Android
      keeps a task's registration across a crash and restarts it with the
      app, so a run killed mid-recording would go on delivering fixes to a
      session that is no longer open. Unregister it; a no-op when there is
      nothing to stop.
    */
    void stopUpdates();
    return;
  }

  const type = repo.allTypesQuery().all().find((candidate) => candidate.id === row.cardioTypeId);
  const saved = repo.trackPointsQuery(row.id).all();

  let track: TrackState = EMPTY_TRACK;
  const points: RecordedPoint[] = [];
  for (const savedPoint of saved) {
    const point: RecordedPoint = {
      latitude: savedPoint.latitude,
      longitude: savedPoint.longitude,
      accuracyM: savedPoint.accuracyM,
      altitudeM: savedPoint.altitudeM,
      speedMps: savedPoint.speedMps,
      timestamp: Date.parse(savedPoint.recordedAt),
      movingSeconds: savedPoint.movingSeconds ?? 0,
      segment: savedPoint.segment,
    };
    const result = acceptFix(track, point);
    if (!result.accepted) continue;
    track = result.state;
    points.push(point);
  }

  const last = points[points.length - 1];
  const clock: RecordingClock = {
    movingBaseSeconds: Math.max(row.durationSeconds, last?.movingSeconds ?? 0),
    runningSince: null,
    segment: last?.segment ?? 0,
  };
  const weight = sessionWeight(row.sessionDate);
  const now = Date.now();

  pending = [];
  lastFlushAt = now;
  const recovered: ActiveRecording = {
    sessionId: row.id,
    typeId: row.cardioTypeId,
    typeName: type?.name ?? 'Cardio',
    kind: type?.kind ?? 'walking',
    target: targetFromColumns(row),
    weightKg: weight.kg,
    weightIsDefault: weight.isDefault,
    startedAt: Date.parse(row.startedAt),
    clock,
    track,
    points,
    gps: 'paused',
    foregroundOnly: false,
    saveFailing: false,
    ledger: EMPTY_LEDGER,
    lastAlert: null,
    alertsOnlyInApp: false,
    accuracyM: null,
    lastRejection: null,
  };
  /*
    What it had already announced, rebuilt from the route it saved — so a
    session put back after a crash does not announce 1 km, 2 km... again.
  */
  const ledger = restoreAlerts(recovered, clock.movingBaseSeconds);
  useCardioRecording.setState({ active: { ...recovered, ledger } });
  checkpoint(recovered, now);
  stopLocation();
}
