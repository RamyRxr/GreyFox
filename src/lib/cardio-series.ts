import { step, type Fix, type Rejection } from './gps';
import type { CardioKind } from '@/types';
import { sessionCalories, segmentKcal } from './cardio-energy';

/**
 * The recorded track as a timeline — moving time on one axis, cumulative
 * distance on the other — and everything a screen reads off it: minute
 * buckets, a live speed, a calorie curve, kilometre splits.
 *
 * **Nothing here is stored.** A session's `distanceM` and `calories` are
 * saved once, at the end, but the curves that explain *how* a session
 * reached them — speed per minute, calories accumulating, splits — are
 * recomputed from the raw GPS points every time they're viewed. That is
 * deliberate: it means a bug fix in the calorie model, or a body weight
 * logged after the fact, changes the story every past session tells, rather
 * than only the next one recorded.
 *
 * ## Why `acceptFix` is the one accumulation rule
 *
 * The live recording screen sees fixes one at a time, as `expo-location`
 * delivers them, and has to show a distance and a route *while the run is
 * still happening*. Reopening a finished session sees the same fixes all at
 * once, saved in `cardio_track_points`. If those two paths accumulated
 * distance differently — even by one edge case — a session could show one
 * total while recording and a different one afterwards, which is exactly
 * the "live and saved distance disagree" bug `gps.ts` was written to make
 * structurally impossible for a single segment. `acceptFix` is that same
 * guarantee extended to a track with pauses: the live screen calls it fix by
 * fix as they arrive, and `buildTimeline` calls it by folding over a saved
 * track — same function, same result either way.
 *
 * ## Why pauses reset the anchor
 *
 * `gps.step` measures a fix against "the last position actually believed".
 * Across a pause, the last fix before stopping and the first fix after
 * resuming can be metres apart even though the person never moved — GPS
 * drifts while stationary, and a phone picked back up gets a fresh, slightly
 * different fix. Measuring that drift as distance would silently inflate
 * every paused run. So a new segment (`point.segment !== state.anchorSegment`)
 * always starts from a null anchor: the first fix of a resume is the new
 * origin, worth zero metres, exactly like the very first fix of a recording.
 */

/** One GPS fix as folded into the timeline, carrying the two fields the pause model needs. */
export interface SeriesPoint extends Fix {
  /** Moving time at this fix, pauses excluded. `null` on points saved before migration `0010`. */
  movingSeconds: number | null;
  /** Which stretch of the recording this fix belongs to — 0, then +1 after every resume. */
  segment: number;
}

/** One point on the distance-over-time curve a `Timeline` is built from. */
export interface TimelineSample {
  seconds: number;
  metres: number;
  segment: number;
}

/** A finished (or in-progress) track, ready to be queried for any derived value. */
export interface Timeline {
  samples: readonly TimelineSample[];
  durationSeconds: number;
  distanceM: number;
}

/** The running total `acceptFix` folds one fix at a time, live or on read. */
export interface TrackState {
  anchor: Fix | null;
  anchorSegment: number;
  samples: readonly TimelineSample[];
  distanceM: number;
  firstTimestamp: number | null;
}

/** The state before any fix has been accepted. */
export const EMPTY_TRACK: TrackState = {
  anchor: null,
  anchorSegment: 0,
  samples: [],
  distanceM: 0,
  firstTimestamp: null,
};

/**
 * Folds one more fix into a track. THE accumulation rule — see the module
 * doc comment for why the live recorder and a reopened session both call
 * exactly this function and nothing else.
 *
 * Returns a new state; the one passed in is never mutated, so a caller
 * holding onto the previous state (for an undo, or simply because a render
 * hasn't happened yet) still sees the track as it was.
 */
export function acceptFix(
  state: TrackState,
  point: SeriesPoint,
): { state: TrackState; accepted: boolean; rejected: Rejection | null } {
  // A new segment (a resume after a pause) never measures a step across the
  // gap — the anchor is treated as null, exactly like the start of a recording.
  const anchor = point.segment === state.anchorSegment ? state.anchor : null;
  const result = step(anchor, point);

  if (result.rejected !== null) {
    return { state, accepted: false, rejected: result.rejected };
  }

  const firstTimestamp = state.firstTimestamp ?? point.timestamp;
  const wallClockSeconds = (point.timestamp - firstTimestamp) / 1000;
  const rawSeconds = point.movingSeconds ?? wallClockSeconds;

  // A guard against jitter in the recorded moving time, not something this
  // model expects to hit often: the curve a chart draws must never go
  // backwards in time even if one fix's own clock briefly does.
  const previousSeconds = state.samples[state.samples.length - 1]?.seconds ?? 0;
  const seconds = Math.max(rawSeconds, previousSeconds);

  const distanceM = state.distanceM + result.metres;
  const sample: TimelineSample = { seconds, metres: distanceM, segment: point.segment };

  return {
    state: {
      anchor: point,
      anchorSegment: point.segment,
      samples: [...state.samples, sample],
      distanceM,
      firstTimestamp,
    },
    accepted: true,
    rejected: null,
  };
}

/**
 * A finished session's fixes, replayed through `acceptFix` into one
 * `Timeline`. This is what every screen that reopens a past session calls —
 * the live recorder builds up the same shape incrementally instead, fix by
 * fix, as `acceptFix` returns it.
 */
export function buildTimeline(
  points: readonly SeriesPoint[],
  durationSeconds: number,
): Timeline {
  const finalState = points.reduce(
    (state, point) => acceptFix(state, point).state,
    EMPTY_TRACK,
  );

  // A sample's seconds is clamped into the session's own recorded duration —
  // a device clock hiccup mid-recording must not draw a chart that runs past
  // the edge of its own x-axis.
  const samples = finalState.samples.map((sample) => ({
    ...sample,
    seconds: Math.min(Math.max(sample.seconds, 0), durationSeconds),
  }));

  return { samples, durationSeconds, distanceM: finalState.distanceM };
}

function clampSeconds(seconds: number, durationSeconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return Math.min(Math.max(seconds, 0), durationSeconds);
}

/**
 * Cumulative distance at a given moving time — the single read every other
 * function in this file (buckets, live speed, splits) is built from.
 *
 * Flat at zero before the first sample and flat at the total after the
 * last, with a straight line in between: the timeline only knows distance
 * *at* the fixes it has, so anything asked for between two of them is a
 * linear guess, and anything outside the recorded range is not extrapolated.
 */
export function metresAt(timeline: Timeline, seconds: number): number {
  const { samples, distanceM, durationSeconds } = timeline;
  if (samples.length === 0) return 0;

  const clamped = clampSeconds(seconds, durationSeconds);
  const first = samples[0];
  if (clamped <= first.seconds) return 0;

  const last = samples[samples.length - 1];
  if (clamped >= last.seconds) return distanceM;

  /*
    Binary search for the first sample at or after `clamped`. Samples are in
    non-decreasing time order (`acceptFix` guarantees it), and this is called
    twice per minute bucket on every tick of the live window — a linear scan
    over an hour's fixes, a hundred and twenty times a second, is the kind of
    cost that shows up as a stutter only on a long run.
  */
  let low = 1;
  let high = samples.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (samples[middle].seconds < clamped) low = middle + 1;
    else high = middle;
  }

  const a = samples[low - 1];
  const b = samples[low];
  if (b.seconds === a.seconds) return b.metres;
  const fraction = (clamped - a.seconds) / (b.seconds - a.seconds);
  return a.metres + fraction * (b.metres - a.metres);
}

/**
 * The width of one bucket in `minuteBuckets` — a minute, because that is the
 * resolution every chart this feeds (calorie curve, speed-per-minute) shows
 * data at.
 */
export const BUCKET_SECONDS = 60;

/** One minute-wide slice of the timeline: how long it lasted, and how far it covered. */
export interface Bucket {
  startSeconds: number;
  seconds: number;
  metres: number;
}

/**
 * The whole duration cut into `BUCKET_SECONDS`-wide slices, the last one
 * partial when the duration isn't an exact multiple of a minute. This is the
 * shared unit both the calorie model (which wants roughly-constant-effort
 * segments) and the speed chart (which wants one bar per minute) are built
 * from, so the two always agree on where a minute begins and ends.
 */
export function minuteBuckets(timeline: Timeline): Bucket[] {
  const { durationSeconds } = timeline;
  if (durationSeconds <= 0) return [];

  const count = Math.ceil(durationSeconds / BUCKET_SECONDS);
  return Array.from({ length: count }, (_, index) => {
    const startSeconds = index * BUCKET_SECONDS;
    const endSeconds = Math.min(startSeconds + BUCKET_SECONDS, durationSeconds);
    return {
      startSeconds,
      seconds: endSeconds - startSeconds,
      metres: metresAt(timeline, endSeconds) - metresAt(timeline, startSeconds),
    };
  });
}

/** One minute's average speed. A resting bucket is reported as 0 km/h, never omitted. */
export function speedPerMinute(timeline: Timeline): { minute: number; kmh: number }[] {
  return minuteBuckets(timeline).map((bucket, index) => ({
    minute: index,
    kmh: bucket.seconds > 0 ? (bucket.metres / bucket.seconds) * 3.6 : 0,
  }));
}

/**
 * The session's calorie total — THE function both the stored `calories`
 * column and the live calorie card call, so a session shows the same number
 * whether it's mid-recording or reopened months later.
 *
 * Minute buckets rather than one segment for the whole session: effort
 * varies over a run, and a single average speed for the whole thing would
 * flatten a fast start and a slow finish into a number that describes
 * neither.
 */
export function timelineCalories(timeline: Timeline, kind: CardioKind, weightKg: number): number {
  return sessionCalories(kind, weightKg, minuteBuckets(timeline));
}

/** One point on the calorie-over-time curve. */
export interface CalorieCurvePoint {
  minute: number;
  kcal: number;
}

/**
 * Calories accumulating minute by minute, for the "calories so far" line on
 * the session screen. Always starts at `{ minute: 0, kcal: 0 }` — before any
 * time has passed, no calories have been spent, regardless of MET.
 *
 * The running total is kept unrounded between buckets and only rounded for
 * display at each point, which is what guarantees the last point equals
 * `timelineCalories` exactly rather than drifting from rounding once per
 * bucket.
 */
export function calorieCurve(
  timeline: Timeline,
  kind: CardioKind,
  weightKg: number,
): CalorieCurvePoint[] {
  const buckets = minuteBuckets(timeline);
  if (buckets.length === 0) return [{ minute: 0, kcal: 0 }];

  const { points } = buckets.reduce<{ cumulative: number; points: CalorieCurvePoint[] }>(
    (accumulated, bucket) => {
      const cumulative = accumulated.cumulative + segmentKcal(kind, weightKg, bucket);
      const minute = (bucket.startSeconds + bucket.seconds) / 60;
      return {
        cumulative,
        points: [...accumulated.points, { minute, kcal: Math.round(cumulative) }],
      };
    },
    { cumulative: 0, points: [] },
  );

  return [{ minute: 0, kcal: 0 }, ...points];
}

/**
 * Rescales a calorie curve so its last point matches a different known
 * total, keeping every point in between proportional.
 *
 * Needed because `calorieCurve` uses *today's* model and *today's* body
 * weight, but a session's stored `calories` may have been computed under an
 * older model, or against a body weight logged after the session happened.
 * Rather than show a curve that quietly disagrees with the number printed
 * next to it, the curve is stretched or compressed to land exactly on the
 * number that was actually saved — the shape of the effort stays right even
 * when the absolute total is `total`, not the recomputed model's own answer.
 *
 * `total: null` (nothing to reconcile against) or a model whose own last
 * point is 0 (nothing to scale from — the session was 0 kcal, so any ratio
 * is undefined) both return the curve unchanged.
 */
export function scaleCurve(
  curve: readonly CalorieCurvePoint[],
  total: number | null,
): CalorieCurvePoint[] {
  const last = curve[curve.length - 1];
  if (total === null || last === undefined || last.kcal === 0) return [...curve];

  const scale = total / last.kcal;
  return curve.map((point, index) => (
    index === curve.length - 1
      ? { ...point, kcal: total }
      : { ...point, kcal: Math.round(point.kcal * scale) }
  ));
}

/**
 * Total distance over total moving time — the only correct way to average a
 * speed across a session. Averaging each segment's own speed and then
 * averaging *those* would let a short, fast segment and a long, slow one
 * count equally, which is not what "average speed" means to a runner
 * checking their pace.
 */
export function averageSpeedKmh(distanceM: number, movingSeconds: number): number {
  if (!Number.isFinite(movingSeconds) || movingSeconds <= 0) return 0;
  const safeDistance = Number.isFinite(distanceM) ? distanceM : 0;
  return (safeDistance / movingSeconds) * 3.6;
}

/**
 * How far back `liveSpeedKmh` looks. Half a minute is short enough to react
 * to slowing down at a corner, long enough that one jittery fix can't swing
 * the number on its own.
 */
export const LIVE_SPEED_WINDOW_SECONDS = 30;

/**
 * The speed shown on the live recording screen right now: distance covered
 * in the last `windowSeconds`, divided by that window. An instantaneous
 * "current speed" from two consecutive fixes would be dominated by GPS
 * noise; averaging over a trailing window is what a real fitness watch does
 * for the same reason.
 *
 * Once fixes stop arriving (a pause, or the recording has ended and nothing
 * is being asked to move the clock forward), the window slides past the
 * last real sample and both ends read the same flat distance — so the speed
 * decays to 0 rather than freezing at whatever it last was.
 */
export function liveSpeedKmh(
  timeline: Timeline,
  nowSeconds: number,
  windowSeconds: number = LIVE_SPEED_WINDOW_SECONDS,
): number {
  if (!Number.isFinite(nowSeconds) || nowSeconds <= 0) return 0;

  const window = Math.min(windowSeconds, nowSeconds);
  if (window <= 0) return 0;

  const metres = metresAt(timeline, nowSeconds) - metresAt(timeline, nowSeconds - window);
  return (metres / window) * 3.6;
}

/** A split isn't reported for a remainder shorter than this — a few metres of "km 5" is noise. */
export const MIN_PARTIAL_SPLIT_M = 10;

const METRES_PER_KM = 1000;

/** One kilometre of a session: how long it took, and whether it's the final, incomplete one. */
export interface KmSplit {
  km: number;
  distanceM: number;
  seconds: number;
  partial: boolean;
}

/**
 * The moving time at which cumulative distance first reaches `targetMetres`,
 * by the same inverse of the linear interpolation `metresAt` uses forwards.
 * A split boundary essentially never lands exactly on a recorded sample, so
 * the time has to be read off the straight line between the two samples on
 * either side of it.
 */
function secondsAtDistance(samples: readonly TimelineSample[], targetMetres: number): number {
  const first = samples[0];
  if (targetMetres <= first.metres) return first.seconds;

  for (let i = 0; i < samples.length - 1; i += 1) {
    const a = samples[i];
    const b = samples[i + 1];
    if (targetMetres <= b.metres) {
      if (b.metres === a.metres) return b.seconds;
      const fraction = (targetMetres - a.metres) / (b.metres - a.metres);
      return a.seconds + fraction * (b.seconds - a.seconds);
    }
  }

  return samples[samples.length - 1].seconds;
}

/**
 * Every whole kilometre of the session, plus a final partial one when the
 * leftover distance is worth showing. This is what the per-kilometre pace
 * table reads from, and it is intentionally distance-based (km 1, km 2, ...)
 * rather than time-based — a pace table answers "how long did each
 * kilometre take", which only makes sense sliced by distance.
 */
/**
 * The moving time at which the route first reached each whole kilometre.
 *
 * Where a restored session's next km split has to be measured from: the run
 * alerts announce "last km 6:15", and after the app is killed and the session
 * put back, the km before must be where it really was, not zero.
 */
export function kmMarks(timeline: Timeline): { metres: number; seconds: number }[] {
  const { samples, distanceM } = timeline;
  if (samples.length === 0 || !(distanceM > 0)) return [];
  const whole = Math.floor(distanceM / METRES_PER_KM);
  return Array.from({ length: whole }, (_, index) => {
    const metres = (index + 1) * METRES_PER_KM;
    return { metres, seconds: secondsAtDistance(samples, metres) };
  });
}

export function kmSplits(timeline: Timeline): KmSplit[] {
  const { samples, distanceM } = timeline;
  if (samples.length === 0 || distanceM <= 0) return [];

  const wholeKm = Math.floor(distanceM / METRES_PER_KM);

  const whole = Array.from({ length: wholeKm }, (_, index) => {
    const km = index + 1;
    const boundaryMetres = km * METRES_PER_KM;
    const previousBoundaryMetres = index * METRES_PER_KM;
    return {
      km,
      distanceM: METRES_PER_KM,
      seconds: secondsAtDistance(samples, boundaryMetres) - secondsAtDistance(samples, previousBoundaryMetres),
      partial: false,
    };
  });

  const remainder = distanceM - wholeKm * METRES_PER_KM;
  if (remainder < MIN_PARTIAL_SPLIT_M) return whole;

  const lastWholeBoundarySeconds = wholeKm === 0 ? samples[0].seconds
    : secondsAtDistance(samples, wholeKm * METRES_PER_KM);
  const finalSeconds = samples[samples.length - 1].seconds;

  return [...whole, {
    km: wholeKm + 1,
    distanceM: remainder,
    seconds: finalSeconds - lastWholeBoundarySeconds,
    partial: true,
  }];
}
