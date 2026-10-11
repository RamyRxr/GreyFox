import { useMemo } from 'react';

import { useAllHourEntries } from '@/features/hours';
import { useCardioSessions } from '@/features/cardio';
import { useAllMeals } from '@/features/nutrition';
import { todayKey, weekDates } from '@/lib';
import type { DateKey } from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

export type DayState =
  /** Something was logged. The circle is lit. */
  | 'completed'
  /** Today, nothing logged yet — outlined, findable, not yet earned. */
  | 'today-empty'
  /** A day that has passed with nothing on it. A visible gap in the streak. */
  | 'past-empty'
  /** Not yet reachable. Dim and inert. */
  | 'future';

export interface Day {
  date: DateKey;
  state: DayState;
}

/**
 * Which dates have anything at all logged against them.
 *
 * One definition, used by the streak counter and by every day circle, so the
 * two can never disagree about whether a day "counted".
 */
export function useLoggedDates(): Set<DateKey> {
  const hourEntries = useAllHourEntries();
  const meals = useAllMeals();
  const sessions = useCardioSessions();

  return useMemo(() => {
    const dates = new Set<DateKey>();
    for (const [date, day] of Object.entries(hourEntries)) {
      if (Object.keys(day).length > 0) dates.add(date);
    }
    for (const [date, day] of Object.entries(meals)) {
      if (day.length > 0) dates.add(date);
    }
    for (const session of sessions) dates.add(session.sessionDate);
    return dates;
  }, [hourEntries, meals, sessions]);
}

/** The seven days of a week, each tagged with how its circle should render. */
export function useWeek(anchor: DateKey, weekStartsOn: 0 | 1): Day[] {
  const logged = useLoggedDates();

  return useMemo(() => {
    const today = todayKey();
    return weekDates(anchor, weekStartsOn).map((date) => ({
      date,
      state: dayState(date, today, logged.has(date)),
    }));
  }, [anchor, weekStartsOn, logged]);
}

/**
 * How a day's circle renders, given whether it has what the strip counts.
 *
 * One rule for both strips. Today's counts anything logged; the Cardio tab's
 * counts only a session — they differ in what they pass as `hasEntries`, not
 * in what a lit, outlined, gap or dim circle means.
 */
export function dayState(date: DateKey, today: DateKey, hasEntries: boolean): DayState {
  if (hasEntries) return 'completed';
  if (date === today) return 'today-empty';
  return date > today ? 'future' : 'past-empty';
}
