import { useCallback, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';

import { step, type Fix, type Rejection } from '@/lib';

/**
 * A live GPS recording: permission, the fix stream, and the distance.
 *
 * **The arithmetic is not here.** Every metre this produces comes from
 * `lib/gps.ts`, which is pure and tested — this file is the part that cannot
 * be tested in Node, and it is kept as thin as possible for exactly that
 * reason. It subscribes, hands each fix to `step`, and keeps the running
 * totals. Anything that could be decided without a device belongs on the
 * other side of that line.
 *
 * ## Why the accumulator lives in a ref
 *
 * Fixes arrive several times a minute from a native callback. Holding the
 * anchor in state would make every fix a render, and the callback would close
 * over a stale anchor between them — so the distance would be measured from
 * wherever the phone was one render ago. A ref is read at callback time and
 * is always current; state carries only what the screen actually draws.
 */

export type RecordingStatus =
  /** Asked for permission, waiting on the user. */
  | 'requesting'
  /** Refused. The session can still be recorded, just without a route. */
  | 'denied'
  /** Subscribed, but no fix good enough to use yet. */
  | 'searching'
  /** Receiving usable fixes. */
  | 'tracking';

export interface Recording {
  status: RecordingStatus;
  /** Metres accumulated, through the filters in `lib/gps.ts`. */
  distanceM: number;
  /** Every accepted fix, in order — the route, and what gets saved. */
  track: Fix[];
  /** Why the last fix was thrown away, if it was. Drives "searching". */
  lastRejection: Rejection | null;
  /** Accuracy of the most recent fix, in metres. Null before the first. */
  accuracyM: number | null;
}

/**
 * How often to ask for a fix.
 *
 * Every two seconds, or every five metres, whichever comes first. More often
 * costs battery for points a runner cannot distinguish; less often starts
 * cutting corners off the route, which shortens the distance on a bendy path
 * — an error that always points the same way and so accumulates.
 */
const INTERVAL_MS = 2000;
const DISTANCE_INTERVAL_M = 5;

export function useRecording(active: boolean): Recording {
  const [status, setStatus] = useState<RecordingStatus>('requesting');
  const [distanceM, setDistanceM] = useState(0);
  const [track, setTrack] = useState<Fix[]>([]);
  const [lastRejection, setLastRejection] = useState<Rejection | null>(null);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);

  /* The last fix actually believed. See the note on refs above. */
  const anchor = useRef<Fix | null>(null);

  const onFix = useCallback((position: Location.LocationObject) => {
    const next: Fix = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracyM: position.coords.accuracy ?? null,
      timestamp: position.timestamp,
    };

    setAccuracyM(next.accuracyM);

    const result = step(anchor.current, next);
    if (result.rejected !== null) {
      setLastRejection(result.rejected);
      return;
    }

    setLastRejection(null);
    anchor.current = next;
    setDistanceM((current) => current + result.metres);
    setTrack((current) => [...current, next]);
    setStatus('tracking');
  }, []);

  useEffect(() => {
    if (!active) return;

    let subscription: Location.LocationSubscription | null = null;
    /*
      The effect can be torn down while the permission prompt is still open,
      and subscribing after that would leak a watcher onto a screen that has
      gone. The flag is checked at every await boundary.
      */
    let live = true;

    (async () => {
      const { status: granted } = await Location.requestForegroundPermissionsAsync();
      if (!live) return;

      if (granted !== Location.PermissionStatus.GRANTED) {
        setStatus('denied');
        return;
      }

      setStatus('searching');

      /*
        Background permission is asked for separately and its refusal is not
        fatal: a recording with the screen on is still a recording. Android
        requires the foreground grant first, which is why this is sequential
        rather than parallel.
      */
      await Location.requestBackgroundPermissionsAsync().catch(() => undefined);
      if (!live) return;

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: INTERVAL_MS,
          distanceInterval: DISTANCE_INTERVAL_M,
        },
        onFix,
      );

      // Awaiting the subscription can outlive the effect too.
      if (!live) {
        subscription.remove();
        subscription = null;
      }
    })();

    return () => {
      live = false;
      subscription?.remove();
    };
  }, [active, onFix]);

  return { status, distanceM, track, lastRejection, accuracyM };
}
