import { FigureCard, FigureGrid } from './figure-card';
import { useStrings, type Strings } from '@/i18n';
import { averageSpeedKmh, targetFromColumns, type CardioTarget } from '@/lib';
import type { CardioSession } from '@/types';

type Figures = Pick<
  CardioSession,
  'distanceM' | 'durationSeconds' | 'calories'
  | 'targetDistanceM' | 'targetDurationSeconds' | 'targetCalories'
>;

/** "4.20 / 5.00 km" — done over target, in the target's own unit. */
function targetAgainst(t: Strings, target: CardioTarget, session: Figures): string {
  switch (target.kind) {
    case 'distance': {
      const done = (session.distanceM / 1000).toFixed(2).replace('.', t.numbers.decimal);
      return `${done} / ${t.format.km(target.metres)}`;
    }
    case 'duration':
      return `${t.format.duration(session.durationSeconds)} / ${t.format.duration(target.seconds)}`;
    case 'calories':
      return `${t.format.count(session.calories ?? 0, 0)} / ${t.format.kcal(target.kcal)}`;
    case 'none':
      return t.cardio.noTarget;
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
  const t = useStrings();
  const words = t.cardio.figures;
  const target = targetFromColumns(session);

  return (
    <FigureGrid>
      <FigureCard label={words.target} value={targetAgainst(t, target, session)} full />
      <FigureCard label={words.distance} value={t.format.km(session.distanceM)} />
      <FigureCard label={words.duration} value={t.format.duration(session.durationSeconds)} />
      <FigureCard
        label={words.speed}
        value={t.format.speed(averageSpeedKmh(session.distanceM, session.durationSeconds))}
      />
      <FigureCard label={words.caloriesBurned} value={t.format.kcal(session.calories ?? 0)} />
    </FigureGrid>
  );
}
