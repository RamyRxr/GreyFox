import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/cardio';
import { addDays, startOfWeek, todayKey, weekDates, type Fix } from '@/lib';
import type { CardioSession, CardioType, DateKey } from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

export function useCardioTypes(): CardioType[] {
  return useRows(repo.liveTypesQuery());
}

/** Every type including archived — a past session still names the one it used. */
export function useCardioType(id: string | undefined): CardioType | undefined {
  const types = useRows(repo.allTypesQuery());
  return useMemo(() => types.find((type) => type.id === id), [types, id]);
}

export function useCardioSessions(typeId?: string): CardioSession[] {
  const rows = useRows(repo.sessionsQuery());
  return useMemo(() => {
    const sessions = repo.assembleSessions(rows);
    return typeId ? sessions.filter((session) => session.cardioTypeId === typeId) : sessions;
  }, [rows, typeId]);
}

export interface CardioTotal {
  sessions: number;
  distanceM: number;
  durationSeconds: number;
}

/**
 * Session count, distance and time per activity, for one calendar month.
 *
 * **It used to sum every session ever recorded**, under the name
 * `useMonthlyTotals`, and the Cardio tab printed the result under a rule
 * saying "This month". Nothing about that looked wrong: a total is a
 * plausible number whatever window it covers, and the only way to catch it
 * was to have logged in two different months and noticed the figure never
 * reset. That is the silent-arithmetic class `docs/principles.md` names, and it is why
 * this takes the month as a parameter rather than assuming one.
 *
 * `YYYY-MM` prefix matching rather than date arithmetic: `sessionDate` is a
 * local calendar date stored as text precisely so comparisons like this need
 * no timezone reasoning. See trap 1.
 */
export function useCardioTotals(month: string): Record<string, CardioTotal> {
  const sessions = useCardioSessions();
  return useMemo(() => {
    const totals: Record<string, CardioTotal> = {};
    for (const session of sessions) {
      if (!session.sessionDate.startsWith(month)) continue;
      const current = totals[session.cardioTypeId]
        ?? { sessions: 0, distanceM: 0, durationSeconds: 0 };
      totals[session.cardioTypeId] = {
        sessions: current.sessions + 1,
        distanceM: current.distanceM + session.distanceM,
        durationSeconds: current.durationSeconds + session.durationSeconds,
      };
    }
    return totals;
  }, [sessions, month]);
}

/** The sessions recorded on one day. What Today needs to stop guessing. */
export function useCardioOn(date: DateKey): CardioSession[] {
  const sessions = useCardioSessions();
  return useMemo(
    () => sessions.filter((session) => session.sessionDate === date),
    [sessions, date],
  );
}

export interface CardioWeek {
  /** The seven dates, in the order the user's week runs. */
  dates: DateKey[];
  /** Metres covered on each of those dates, same order. */
  byDay: number[];
  distanceM: number;
  durationSeconds: number;
  sessions: number;
  /** Last week's distance, for the comparison. Zero when there was none. */
  previousM: number;
  /**
   * This week's metres per activity.
   *
   * Separate from `byDay` because the two answer different questions and
   * conflating them is a real mistake: crediting an activity with the whole
   * day's distance would hand a 5 km run the 20 km ride that followed it.
   */
  byType: Record<string, number>;
}

/**
 * Everything the Cardio tab needs about this week, in one pass.
 *
 * **The tab used to open on a single all-time number.** A total with no
 * window is not a fact you can act on — it only grows, so it says the same
 * thing in week one and week fifty. A week says whether you have moved
 * *lately*, which is the question the screen is actually being opened to
 * answer.
 *
 * **It used to compare against the literal `17.4`.** That number was written
 * into the JSX, so the arrow beside the figure was decoration wearing the
 * costume of information. `previousM` is the real previous week.
 *
 * Both weeks respect the user's week start. A Sunday-start week and a
 * Monday-start week disagree about which sessions belong to "this week", and
 * a comparison whose halves used different boundaries would be wrong in a way
 * nobody could see.
 *
 * One traversal rather than a hook per figure: the totals, the per-day
 * breakdown and last week all fall out of the same walk, and splitting them
 * would mean walking the same sessions four times for one screen.
 */
export function useCardioWeek(weekStartsOn: 0 | 1): CardioWeek {
  const sessions = useCardioSessions();
  return useMemo(() => {
    const start = startOfWeek(todayKey(), weekStartsOn);
    const dates = weekDates(todayKey(), weekStartsOn);
    const previousStart = addDays(start, -7);

    const byDay = dates.map(() => 0);
    const byType: Record<string, number> = {};
    let distanceM = 0;
    let durationSeconds = 0;
    let count = 0;
    let previousM = 0;

    for (const session of sessions) {
      const at = dates.indexOf(session.sessionDate);
      if (at !== -1) {
        byDay[at] += session.distanceM;
        byType[session.cardioTypeId] = (byType[session.cardioTypeId] ?? 0) + session.distanceM;
        distanceM += session.distanceM;
        durationSeconds += session.durationSeconds;
        count += 1;
      } else if (session.sessionDate >= previousStart && session.sessionDate < start) {
        previousM += session.distanceM;
      }
    }

    return { dates, byDay, byType, distanceM, durationSeconds, sessions: count, previousM };
  }, [sessions, weekStartsOn]);
}

export function useAddCardioType() {
  return guard(repo.addCardioType);
}

export function useSaveCardioSession() {
  return guard(repo.saveCardioSession);
}

/**
 * The route of a saved session, as the map wants it.
 *
 * Returns `Fix[]` rather than the raw rows so a recorded route and a live one
 * are the same shape — the map, and `trackDistanceM`, take either without
 * knowing which they were given.
 */
export function useSessionTrack(sessionId: string | undefined): Fix[] {
  const rows = useRows(repo.trackPointsQuery(sessionId ?? ''), [sessionId]);
  return useMemo(
    () => rows.map((row) => ({
      latitude: row.latitude,
      longitude: row.longitude,
      accuracyM: row.accuracyM,
      timestamp: Date.parse(row.recordedAt),
    })),
    [rows],
  );
}

/**
 * Suggested activity names offered when creating a type.
 *
 * Suggestions, not data — nothing is seeded from this and picking one just
 * fills the name field. It outlived `src/mocks/`, which is why it lives here
 * now: it was the only thing in that file that was never fake.
 */
const CARDIO_PRESETS: readonly string[] = [
  'Ride Bike',
  'Sand Beach Running',
  'Walking',
  'Hiking',
  'Swimming',
  'Jump Rope',
];

export function useCardioPresets(): readonly string[] {
  return CARDIO_PRESETS;
}

/*
  The live GPS recording. Split into its own file because it is the one
  part of cardio that cannot run in Node — everything it computes comes from
  `lib/gps.ts`, which is pure and tested.
*/
export { useRecording, type Recording, type RecordingStatus } from './recording';
