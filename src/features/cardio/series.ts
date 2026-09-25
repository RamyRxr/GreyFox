import { useMemo } from 'react';

import { useSessionTrack } from './track';
import { useBodyWeights } from '@/features/body';
import {
  averageSpeedKmh, buildTimeline, calorieCurve, DEFAULT_BODY_WEIGHT_KG, kmSplits,
  scaleCurve, speedPerMinute, weightAt, type CalorieCurvePoint, type KmSplit,
  type SeriesPoint, type Timeline,
} from '@/lib';
import type { CardioKind, CardioSession } from '@/types';

export interface SessionSeries {
  points: SeriesPoint[];
  /** False when location was refused: no route, no speed breakdown, no splits. */
  hasRoute: boolean;
  timeline: Timeline;
  averageSpeedKmh: number;
  speed: { minute: number; kmh: number }[];
  calories: CalorieCurvePoint[];
  splits: KmSplit[];
}

/**
 * Everything the details window draws for one session, derived from its saved
 * points and its row — none of it stored (trap 3).
 *
 * **The calorie curve ends on the stored total, always.** It is rebuilt from
 * the same points and seconds Finish used, so for a session recorded with
 * this model the two agree already; `scaleCurve` is for the ones that cannot:
 * a session saved before the model existed, or one whose weigh-in was logged
 * afterwards and so re-prices the shape. The card and the curve's last point
 * are then the same number, and the curve's shape is the model's.
 */
export function useSessionSeries(
  session: Pick<CardioSession, 'id' | 'sessionDate' | 'durationSeconds' | 'distanceM' | 'calories'>,
  kind: CardioKind,
): SessionSeries {
  const points = useSessionTrack(session.id);
  const weights = useBodyWeights();

  return useMemo(() => {
    const timeline = buildTimeline(points, session.durationSeconds);
    const weightKg = weightAt(weights, session.sessionDate) ?? DEFAULT_BODY_WEIGHT_KG;
    const hasRoute = timeline.samples.length > 1;

    return {
      points,
      hasRoute,
      timeline,
      averageSpeedKmh: averageSpeedKmh(session.distanceM, session.durationSeconds),
      speed: hasRoute ? speedPerMinute(timeline) : [],
      calories: scaleCurve(calorieCurve(timeline, kind, weightKg), session.calories),
      splits: hasRoute ? kmSplits(timeline) : [],
    };
  }, [points, weights, session.durationSeconds, session.sessionDate, session.distanceM,
    session.calories, kind]);
}
