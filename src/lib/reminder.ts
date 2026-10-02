/**
 * The daily "log today" reminder's time, as numbers.
 *
 * Pure, so the arithmetic is tested rather than trusted to a phone: a time
 * stored as minutes after midnight has to come back out as the hour and
 * minute the notification is scheduled for, and a slip there fires the
 * reminder at the wrong time every day with nothing said.
 */

/** 20:00 — evening, when most of the day is there to be logged. */
export const DEFAULT_REMINDER_MINUTES = 20 * 60;

/** One tap of the time stepper. A reminder is set to the quarter hour. */
export const REMINDER_STEP_MINUTES = 15;

/** The last time the stepper reaches, 23:45; it starts at 00:00. */
export const LAST_REMINDER_MINUTES = 24 * 60 - REMINDER_STEP_MINUTES;

/**
 * Minutes after midnight -> the hour and minute a daily notification is
 * scheduled at. Out-of-range values wrap round the clock rather than being
 * handed to the phone as an hour of 24.
 */
export function reminderClock(minutes: number): { hour: number; minute: number } {
  const day = 24 * 60;
  const safe = ((Math.round(minutes) % day) + day) % day;
  return { hour: Math.floor(safe / 60), minute: safe % 60 };
}
