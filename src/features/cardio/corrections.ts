import { useMemo } from 'react';

import { guard } from '@/db/write';
import * as repo from '@/db/repositories/cardio';
import { builtInName } from '@/i18n/built-in';
import { currentStrings } from '@/i18n/current';
import { caloriesAfterCorrection, sessionCalories } from '@/lib';
import type { CardioSession, CardioType, DateKey } from '@/types';
import { sessionWeight } from './weight';

/** What the session form hands over, already checked by `readSessionForm`. */
export interface SessionInput {
  type: CardioType;
  date: DateKey;
  startedAt: string;
  durationSeconds: number;
  distanceM: number;
}

function addManual(input: SessionInput): string {
  const calories = sessionCalories(input.type.kind, sessionWeight(input.date).kg, [
    { seconds: input.durationSeconds, metres: input.distanceM },
  ]);
  const t = currentStrings();
  // Named the way the recorder names a session, in the language of the moment.
  const title = t.cardio.recorder.sessionTitle(builtInName(t.language, 'cardioType', input.type.name));
  return repo.addManualSession({
    cardioTypeId: input.type.id,
    sessionDate: input.date,
    startedAt: input.startedAt,
    durationSeconds: input.durationSeconds,
    distanceM: input.distanceM,
    calories,
  }, title);
}

function correct(session: CardioSession, previous: CardioType | undefined, input: SessionInput): void {
  const calories = caloriesAfterCorrection(
    {
      kind: previous?.kind ?? input.type.kind,
      durationSeconds: session.durationSeconds,
      distanceM: session.distanceM,
      calories: session.calories,
    },
    { kind: input.type.kind, durationSeconds: input.durationSeconds, distanceM: input.distanceM },
    sessionWeight(input.date).kg,
  );
  repo.correctSession(session.id, {
    cardioTypeId: input.type.id,
    sessionDate: input.date,
    startedAt: input.startedAt,
    durationSeconds: input.durationSeconds,
    distanceM: input.distanceM,
    calories,
  });
}

/**
 * A cardio session typed by hand, corrected, or deleted.
 *
 * The recorder is the only way a session used to exist, and a finished one
 * could not be touched: a run started by mistake, or a GPS glitch that added
 * three kilometres, stayed in every total and record. Everything the Cardio
 * tab shows is worked out from these rows on read, so a correction reaches
 * all of it.
 */
export function useSessionCorrections() {
  return useMemo(
    () => ({
      addManualSession: guard(addManual),
      correctSession: guard(correct),
      deleteSession: guard(repo.deleteFinishedSession),
    }),
    [],
  );
}
