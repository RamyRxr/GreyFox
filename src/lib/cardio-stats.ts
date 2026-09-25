import type { DateKey } from '@/types';

/**
 * Week and activity aggregates for the Cardio tab.
 *
 * The shape a session needs to be summarised is much smaller than the full
 * `CardioSession` row — this is the same narrowing `SetLoad` does for
 * strength sets in `volume.ts`, for the same reason: a caller holding a
 * partial or joined row shouldn't have to fake the columns these functions
 * never read.
 *
 * The one rule every function here shares: **a day with no sessions is not
 * a day with a zero.** `weekSummary` counts distinct calendar dates for
 * "cardio days", not sessions, so two runs on Saturday don't inflate a
 * weekly-consistency figure the way two entries would. `activityStats`
 * goes further and returns `null` for every figure when there is no history
 * at all, so the screen can print "—" instead of a zero that looks exactly
 * like a real, small number.
 */
export interface SessionLike {
  cardioTypeId: string;
  sessionDate: DateKey;
  startedAt: string;
  durationSeconds: number;
  distanceM: number;
  calories: number | null;
}

export interface WeekSummary {
  sessions: number;
  cardioDays: number;
  distanceM: number;
  durationSeconds: number;
  calories: number;
  averageSpeedKmh: number | null;
  averageDurationPerDaySeconds: number | null;
}

/**
 * Totals for one activity type (or, with `typeId: null`, every activity)
 * across a set of dates — the numbers behind the Cardio tab's weekly card.
 *
 * Filters by type **before** filtering by date deliberately, even though
 * the result is the same either order: a caller passing a huge `sessions`
 * array for "all cardio ever" benefits from narrowing to one activity first,
 * and the order documents which question is being asked — "of my runs, how
 * many were this week" rather than "of this week, how many were runs".
 */
export function weekSummary(
  sessions: readonly SessionLike[],
  dates: readonly DateKey[],
  typeId: string | null,
): WeekSummary {
  const dateSet = new Set(dates);
  const matching = sessions
    .filter((session) => typeId === null || session.cardioTypeId === typeId)
    .filter((session) => dateSet.has(session.sessionDate));

  const distanceM = matching.reduce((total, session) => total + session.distanceM, 0);
  const durationSeconds = matching.reduce((total, session) => total + session.durationSeconds, 0);
  const calories = matching.reduce((total, session) => total + (session.calories ?? 0), 0);
  const cardioDays = new Set(matching.map((session) => session.sessionDate)).size;

  return {
    sessions: matching.length,
    cardioDays,
    distanceM,
    durationSeconds,
    calories,
    // Total distance over total moving time — not an average of each
    // session's own speed, which would let a short session count as much as
    // a long one. `null` rather than `Infinity`/`NaN` when there is nothing
    // to divide by.
    averageSpeedKmh: durationSeconds > 0 ? (distanceM / durationSeconds) * 3.6 : null,
    // Per distinct cardio day, not per session — two sessions on one day are
    // one opportunity to be consistent, not two.
    averageDurationPerDaySeconds: cardioDays > 0 ? durationSeconds / cardioDays : null,
  };
}

export interface ActivityStats {
  sessions: number;
  averageDistanceM: number | null;
  lastSessionDate: DateKey | null;
  bestDistanceM: number | null;
  bestDurationSeconds: number | null;
}

/** Orders two sessions by when they happened — date first, then start time to break a same-day tie. */
function compareByWhenLogged(
  a: Pick<SessionLike, 'sessionDate' | 'startedAt'>,
  b: Pick<SessionLike, 'sessionDate' | 'startedAt'>,
): number {
  if (a.sessionDate !== b.sessionDate) return a.sessionDate < b.sessionDate ? -1 : 1;
  if (a.startedAt === b.startedAt) return 0;
  return a.startedAt < b.startedAt ? -1 : 1;
}

/**
 * The history behind one activity type's detail screen: how often it
 * happens, how far it usually goes, and its two personal bests.
 *
 * With zero sessions logged, **every field but `sessions` is `null`, not
 * `0`.** A brand-new activity type and one with a genuine zero-distance
 * session (a treadmill walk logged without GPS, say) must not read the
 * same on screen — only `null` says "there is nothing to average yet".
 */
export function activityStats(sessions: readonly SessionLike[], typeId: string): ActivityStats {
  const matching = sessions.filter((session) => session.cardioTypeId === typeId);

  if (matching.length === 0) {
    return {
      sessions: 0,
      averageDistanceM: null,
      lastSessionDate: null,
      bestDistanceM: null,
      bestDurationSeconds: null,
    };
  }

  const totalDistanceM = matching.reduce((total, session) => total + session.distanceM, 0);
  const last = matching.reduce((latest, session) =>
    (compareByWhenLogged(session, latest) > 0 ? session : latest));
  const bestDistanceM = matching.reduce((best, session) => Math.max(best, session.distanceM), 0);
  const bestDurationSeconds = matching.reduce(
    (best, session) => Math.max(best, session.durationSeconds), 0,
  );

  return {
    sessions: matching.length,
    averageDistanceM: totalDistanceM / matching.length,
    lastSessionDate: last.sessionDate,
    bestDistanceM,
    bestDurationSeconds,
  };
}

/** Newest first — the order a "today's sessions" list actually reads in. */
function byStartedAtDescending(
  a: Pick<SessionLike, 'startedAt'>,
  b: Pick<SessionLike, 'startedAt'>,
): number {
  if (a.startedAt === b.startedAt) return 0;
  return a.startedAt > b.startedAt ? -1 : 1;
}

/**
 * Groups sessions by calendar date, each day's list newest first.
 *
 * Generic over anything that at least carries `sessionDate` and
 * `startedAt`, rather than the full `SessionLike`, so a caller holding
 * richer joined rows (a session plus its type's name, say) doesn't have to
 * strip fields down first — it groups whatever it's given without narrowing
 * the type.
 */
export function sessionsByDay<T extends Pick<SessionLike, 'sessionDate' | 'startedAt'>>(
  sessions: readonly T[],
): Map<DateKey, T[]> {
  const groups = new Map<DateKey, T[]>();
  for (const session of sessions) {
    const existing = groups.get(session.sessionDate);
    groups.set(session.sessionDate, existing ? [...existing, session] : [session]);
  }

  const sorted = new Map<DateKey, T[]>();
  for (const [day, list] of groups) {
    sorted.set(day, [...list].sort(byStartedAtDescending));
  }
  return sorted;
}

/** Metres logged per date, in `dates` order — the Home-tab-style bar chart's data. */
export function distanceByDay(
  sessions: readonly SessionLike[],
  typeId: string | null,
  dates: readonly DateKey[],
): number[] {
  return dates.map((date) => sessions
    .filter((session) => (typeId === null || session.cardioTypeId === typeId)
      && session.sessionDate === date)
    .reduce((total, session) => total + session.distanceM, 0));
}

/** Metres logged per month of `year`, January first — twelve values, always. */
export function distanceByMonth(
  sessions: readonly SessionLike[],
  typeId: string | null,
  year: number,
): number[] {
  return Array.from({ length: 12 }, (_, monthIndex) => {
    const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
    return sessions
      .filter((session) => (typeId === null || session.cardioTypeId === typeId)
        && session.sessionDate.startsWith(monthPrefix))
      .reduce((total, session) => total + session.distanceM, 0);
  });
}

/** One session that holds a record, with what the record card shows beside it. */
export interface SessionRecord {
  sessionId: string;
  sessionDate: DateKey;
  distanceM: number;
  durationSeconds: number;
  /** That session's average moving speed. */
  speedKmh: number;
}

export interface ActivityRecords {
  sessions: number;
  totalDistanceM: number;
  totalDurationSeconds: number;
  longestDistance: SessionRecord | null;
  longestDuration: SessionRecord | null;
  /**
   * The fastest session's **average** speed. Not a peak: a GPS peak is one
   * noisy step between two fixes, and would be a record nobody ran.
   */
  highestSpeed: SessionRecord | null;
  /** Total distance over total moving time — never an average of the sessions' speeds. */
  averageSpeedKmh: number | null;
  /** When the activity was first recorded, for "12 sessions since March". */
  firstSessionDate: DateKey | null;
}

const speedOf = (distanceM: number, seconds: number): number =>
  seconds > 0 ? (distanceM / seconds) * 3.6 : 0;

/**
 * An activity's records and totals, for the activity window's header and its
 * record cards. Derived, never stored.
 *
 * Sessions are walked oldest first and a record changes hands only when it is
 * **beaten**, so of two equal bests the earlier keeps it — the record was set
 * then. A session with no time or no distance has no average speed and cannot
 * be the fastest; it still counts toward the totals. No sessions: zeros for
 * the counts and null for everything that would otherwise have to be made up.
 */
export function activityRecords<T extends SessionLike & { id: string }>(
  sessions: readonly T[],
  typeId: string,
): ActivityRecords {
  const own = sessions
    .filter((session) => session.cardioTypeId === typeId)
    .sort((a, b) => (a.startedAt < b.startedAt ? -1 : a.startedAt > b.startedAt ? 1 : 0));

  const record = (session: T): SessionRecord => ({
    sessionId: session.id,
    sessionDate: session.sessionDate,
    distanceM: session.distanceM,
    durationSeconds: session.durationSeconds,
    speedKmh: speedOf(session.distanceM, session.durationSeconds),
  });

  let totalDistanceM = 0;
  let totalDurationSeconds = 0;
  let longestDistance: SessionRecord | null = null;
  let longestDuration: SessionRecord | null = null;
  let highestSpeed: SessionRecord | null = null;

  for (const session of own) {
    totalDistanceM += session.distanceM;
    totalDurationSeconds += session.durationSeconds;

    if (longestDistance === null || session.distanceM > longestDistance.distanceM) {
      longestDistance = record(session);
    }
    if (longestDuration === null || session.durationSeconds > longestDuration.durationSeconds) {
      longestDuration = record(session);
    }
    if (session.distanceM > 0 && session.durationSeconds > 0) {
      const candidate = record(session);
      if (highestSpeed === null || candidate.speedKmh > highestSpeed.speedKmh) highestSpeed = candidate;
    }
  }

  return {
    sessions: own.length,
    totalDistanceM,
    totalDurationSeconds,
    longestDistance,
    longestDuration,
    highestSpeed,
    averageSpeedKmh: totalDurationSeconds > 0 ? speedOf(totalDistanceM, totalDurationSeconds) : null,
    firstSessionDate: own.length > 0 ? own[0].sessionDate : null,
  };
}

/** One bar of the activity chart: a day, or a month of a year. */
export interface PeriodSlot {
  distanceM: number;
  durationSeconds: number;
  sessions: number;
}

const emptySlot = (): PeriodSlot => ({ distanceM: 0, durationSeconds: 0, sessions: 0 });

function addTo(slot: PeriodSlot, session: SessionLike): PeriodSlot {
  return {
    distanceM: slot.distanceM + session.distanceM,
    durationSeconds: slot.durationSeconds + session.durationSeconds,
    sessions: slot.sessions + 1,
  };
}

/**
 * Distance, time and session count for each date, in the order given — one
 * activity's, or every activity's when `typeId` is null. A date with nothing
 * is an empty slot, never a missing one.
 */
export function totalsByDay(
  sessions: readonly SessionLike[],
  typeId: string | null,
  dates: readonly DateKey[],
): PeriodSlot[] {
  const index = new Map(dates.map((date, position) => [date, position]));
  const slots = dates.map(emptySlot);
  for (const session of sessions) {
    if (typeId !== null && session.cardioTypeId !== typeId) continue;
    const at = index.get(session.sessionDate);
    if (at !== undefined) slots[at] = addTo(slots[at], session);
  }
  return slots;
}

/** The same, for each month of `year`, January first. */
export function totalsByMonth(
  sessions: readonly SessionLike[],
  typeId: string | null,
  year: number,
): PeriodSlot[] {
  const prefix = `${year}-`;
  const slots = Array.from({ length: 12 }, emptySlot);
  for (const session of sessions) {
    if (typeId !== null && session.cardioTypeId !== typeId) continue;
    if (!session.sessionDate.startsWith(prefix)) continue;
    const month = Number(session.sessionDate.slice(5, 7)) - 1;
    if (month >= 0 && month < 12) slots[month] = addTo(slots[month], session);
  }
  return slots;
}
