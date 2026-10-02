import { FigureCard, FigureGrid } from './figure-card';
import {
  averageSpeedKmh, formatCount, formatDuration, formatKcal, formatKm, formatSpeed, targetFromColumns,
  type CardioTarget,
} from '@/lib';
import type { CardioSession } from '@/types';

type Figures = Pick<
  CardioSession,
  'distanceM' | 'durationSeconds' | 'calories'
  | 'targetDistanceM' | 'targetDurationSeconds' | 'targetCalories'
>;

/** "4.20 / 5.00 km" — done over target, in the target's own unit. */
function targetAgainst(target: CardioTarget, session: Figures): string {
  switch (target.kind) {
    case 'distance':
      return `${(session.distanceM / 1000).toFixed(2)} / ${formatKm(target.metres)}`;
    case 'duration':
      return `${formatDuration(session.durationSeconds)} / ${formatDuration(target.seconds)}`;
    case 'calories':
      return `${formatCount(session.calories ?? 0, 0)} / ${formatKcal(target.kcal)}`;
    case 'none':
      return 'No target';
  }
}

/**
 * A finished session's info cards: the target, then distance, duration,
 * average speed and calories.
 *
 * The same set in the summary and in the details window, so the two never
 * disagree about the session they both describe. Speed is total distance
 * over total moving time — never an average of per-minute speeds, which
 * would weight a slow minute the same as a fast one.
 */
export function SessionFigures({ session }: { session: Figures }) {
  const target = targetFromColumns(session);

  return (
    <FigureGrid>
      <FigureCard label="Target" value={targetAgainst(target, session)} full />
      <FigureCard label="Distance" value={formatKm(session.distanceM)} />
      <FigureCard label="Duration" value={formatDuration(session.durationSeconds)} />
      <FigureCard
        label="Speed"
        value={formatSpeed(averageSpeedKmh(session.distanceM, session.durationSeconds))}
      />
      <FigureCard label="Calories burned" value={formatKcal(session.calories ?? 0)} />
    </FigureGrid>
  );
}
