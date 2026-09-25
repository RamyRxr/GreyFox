import { useEffect, useMemo, useState } from 'react';

import {
  liveSpeedKmh, movingSecondsAt, targetProgress, timelineCalories, type Timeline,
  type TargetProgress,
} from '@/lib';
import { useCardioRecording, type ActiveRecording } from '@/stores/cardio-recording';

/** The session being recorded, or null. */
export function useActiveRecording(): ActiveRecording | null {
  return useCardioRecording((state) => state.active);
}

/**
 * The current time, refreshed every second while `running`.
 *
 * **What ticks is the screen, not the clock.** Moving time is read from
 * timestamps (`lib/cardio-clock.ts`), so this interval only decides how often
 * the number is redrawn. If Android throttles it with the screen off, nothing
 * is lost — the next read is simply correct, where a counter would have been
 * short by however long it was asleep.
 */
export function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  /*
    Paused, the figures are frozen at the clock's banked time and `now` is
    never read by them — so a stale value here costs nothing. See
    `movingSecondsAt`, which ignores `now` while paused.
  */
  return now;
}

export interface LiveFigures {
  movingSeconds: number;
  distanceM: number;
  /** Smoothed over the last 30 s, so one noisy fix does not spike it. */
  speedKmh: number;
  kcal: number;
  progress: TargetProgress | null;
}

/**
 * The four live figures and the target's progress, from the store and the
 * clock.
 *
 * Calories come from `timelineCalories` — the same function, over the same
 * minute buckets, that Finish stores and the details curve ends on. A live
 * number computed any other way would jump when the run was saved.
 */
export function useLiveFigures(active: ActiveRecording, now: number): LiveFigures {
  const movingSeconds = movingSecondsAt(active.clock, now);

  const timeline: Timeline = useMemo(
    () => ({
      samples: active.track.samples,
      durationSeconds: movingSeconds,
      distanceM: active.track.distanceM,
    }),
    [active.track, movingSeconds],
  );

  const kcal = useMemo(
    () => timelineCalories(timeline, active.kind, active.weightKg),
    [timeline, active.kind, active.weightKg],
  );
  const speedKmh = active.clock.runningSince === null ? 0 : liveSpeedKmh(timeline, movingSeconds);

  return {
    movingSeconds,
    distanceM: active.track.distanceM,
    speedKmh,
    kcal,
    progress: targetProgress(active.target, {
      distanceM: active.track.distanceM,
      seconds: movingSeconds,
      kcal,
    }),
  };
}
