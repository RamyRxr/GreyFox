/**
 * Turning a stream of GPS fixes into a distance you can trust.
 *
 * **This is the single place in the cardio feature where being wrong is
 * silent.** A run is 5.0 km or 6.3 km and nothing throws either way; the
 * number is simply wrong, it is saved, it is charted, and it becomes part of
 * a history you compare future runs against. `docs/principles.md` names GPS distance
 * accumulation as one of the five places to test for exactly that reason, so
 * everything here is pure and every rule below has a test.
 *
 * ## Why a raw sum of fixes is always too long
 *
 * A phone standing still does not report one position. It reports a cloud of
 * them, metres apart, several times a minute — and naively summing the gaps
 * between consecutive fixes turns a coffee break into a kilometre. Three
 * filters, in this order, are what stop that:
 *
 * 1. **Accuracy.** A fix that admits to being ±40 m cannot contribute a 10 m
 *    step; the error is four times the measurement. Dropped before anything
 *    else looks at it.
 * 2. **A movement floor.** Below a few metres, the difference between two
 *    fixes is noise rather than travel. This is what stops a stationary phone
 *    accumulating.
 * 3. **An implied-speed ceiling.** A fix that puts you 300 m away one second
 *    later is a glitch — a tower handoff or a reacquisition after a tunnel —
 *    not a sprint. Accepting it adds the whole jump at once.
 *
 * The filters are deliberately generous. Rejecting a real step loses a few
 * metres; accepting a bad one can add hundreds, and the asymmetry decides
 * every threshold below.
 */

/** One position report, as `expo-location` delivers it. */
export interface Fix {
  latitude: number;
  longitude: number;
  /** Radius of 68% confidence, in metres. Null when the platform omits it. */
  accuracyM: number | null;
  /** Milliseconds since the epoch. */
  timestamp: number;
}

/**
 * Worse than this and the fix is not used at all.
 *
 * 30 m is roughly what a phone reports under trees or between buildings —
 * usable for "which street", useless for "how far". A stricter bar starts
 * discarding real fixes on an ordinary cloudy run, which reads to the user as
 * the distance mysteriously stalling.
 */
export const MAX_ACCURACY_M = 30;

/**
 * Below this, two fixes are the same place.
 *
 * Consumer GPS scatters by a few metres at rest. 5 m is above that scatter
 * and below a walking pace's per-second step at any realistic sample rate, so
 * it costs nothing real.
 */
export const MIN_STEP_M = 5;

/**
 * Above this implied speed, the fix is a glitch rather than a sprint.
 *
 * 12 m/s is 43 km/h — faster than any runner and past most cycling, which is
 * the point: this is not a speed limit, it is a teleport detector. A cyclist
 * descending is welcome to trip it occasionally; a 300 m jump between two
 * consecutive seconds is what it exists to throw away.
 */
export const MAX_SPEED_MPS = 12;

const EARTH_RADIUS_M = 6_371_008.8;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/**
 * Great-circle distance between two fixes, in metres.
 *
 * Haversine rather than a flat-earth approximation. The error of treating
 * degrees as a grid is small at one scale and grows with latitude, which
 * means it would be invisible in testing and wrong in Norway. Haversine costs
 * two trig calls and has no such failure mode.
 */
export function haversineM(from: Fix, to: Fix): number {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);

  const a = Math.sin(dLat / 2) ** 2
    + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);

  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Why a fix was not counted. `null` means it was. */
export type Rejection = 'inaccurate' | 'too-close' | 'impossible';

export interface Step {
  /** Metres to add. Zero whenever `rejected` is set. */
  metres: number;
  rejected: Rejection | null;
}

/**
 * What one new fix adds to the total, given the last accepted one.
 *
 * Returns the rejection rather than silently yielding zero, so the recording
 * screen can say "searching" instead of showing a distance that has quietly
 * stopped moving — a frozen number with no explanation is the thing that
 * makes people give up on a tracker mid-run.
 *
 * The first fix of a session has no predecessor and contributes nothing; pass
 * `null` and it is accepted as the origin.
 */
export function step(previous: Fix | null, next: Fix): Step {
  /*
    A coordinate that is not a finite number is the least accurate fix there
    is. Some phones report NaN while the GPS is still cold, and one NaN step
    added to the total makes every metre after it NaN — the rest of the run
    lost, silently. Rejected here, before anything measures from it.
  */
  if (!Number.isFinite(next.latitude) || !Number.isFinite(next.longitude)) {
    return { metres: 0, rejected: 'inaccurate' };
  }
  if (next.accuracyM !== null && next.accuracyM > MAX_ACCURACY_M) {
    return { metres: 0, rejected: 'inaccurate' };
  }

  if (previous === null) return { metres: 0, rejected: null };

  const metres = haversineM(previous, next);
  if (metres < MIN_STEP_M) return { metres: 0, rejected: 'too-close' };

  /*
    Guard the division: two fixes can share a timestamp when a platform
    replays a cached position, and `metres / 0` is Infinity — which would
    reject a perfectly good step as impossible.
  */
  const seconds = (next.timestamp - previous.timestamp) / 1000;
  if (seconds > 0 && metres / seconds > MAX_SPEED_MPS) {
    return { metres: 0, rejected: 'impossible' };
  }

  return { metres, rejected: null };
}

/**
 * The whole distance of a finished track, in metres.
 *
 * Replays `step` over the fixes in order, which is what makes a recomputed
 * total and a live one agree. Two implementations of this rule — one
 * accumulating as you run, one summing a saved track — is how a session ends
 * up with two different distances depending on which screen you are looking
 * at.
 *
 * **A rejected fix does not become the new predecessor.** Distance is
 * measured from the last position actually believed, so one wild fix costs
 * nothing rather than dragging the next real step out to meet it.
 */
export function trackDistanceM(fixes: readonly Fix[]): number {
  let total = 0;
  let anchor: Fix | null = null;

  for (const fix of fixes) {
    const result = step(anchor, fix);
    if (result.rejected !== null) continue;
    total += result.metres;
    anchor = fix;
  }

  return total;
}
