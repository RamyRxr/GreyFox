import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { formatMinuteOfDay } from '../format';
import {
  DEFAULT_REMINDER_MINUTES, LAST_REMINDER_MINUTES, REMINDER_STEP_MINUTES, reminderClock,
} from '../reminder';

/**
 * The daily reminder's time.
 *
 * Stored as minutes after midnight, shown as a clock, scheduled as an hour and
 * a minute. Each conversion is a place the reminder can drift to the wrong
 * time every single day without anything failing.
 */

describe('reminderClock', () => {
  it('turns minutes after midnight into the hour and minute to schedule', () => {
    expect(reminderClock(0)).toEqual({ hour: 0, minute: 0 });
    expect(reminderClock(1200)).toEqual({ hour: 20, minute: 0 });
    expect(reminderClock(1290)).toEqual({ hour: 21, minute: 30 });
    expect(reminderClock(LAST_REMINDER_MINUTES)).toEqual({ hour: 23, minute: 45 });
  });

  it('wraps round the clock rather than scheduling an hour of 24', () => {
    expect(reminderClock(24 * 60)).toEqual({ hour: 0, minute: 0 });
    expect(reminderClock(24 * 60 + 15)).toEqual({ hour: 0, minute: 15 });
    expect(reminderClock(-15)).toEqual({ hour: 23, minute: 45 });
  });

  it('rounds a fractional value to a whole minute', () => {
    expect(reminderClock(1199.6)).toEqual({ hour: 20, minute: 0 });
  });
});

describe('formatMinuteOfDay', () => {
  it('reads as a 24-hour clock', () => {
    expect(formatMinuteOfDay(0)).toBe('00:00');
    expect(formatMinuteOfDay(DEFAULT_REMINDER_MINUTES)).toBe('20:00');
    expect(formatMinuteOfDay(9 * 60 + 5)).toBe('09:05');
    expect(formatMinuteOfDay(LAST_REMINDER_MINUTES)).toBe('23:45');
  });

  it('agrees with the hour and minute that get scheduled', () => {
    for (let minutes = 0; minutes <= LAST_REMINDER_MINUTES; minutes += REMINDER_STEP_MINUTES) {
      const { hour, minute } = reminderClock(minutes);
      expect(formatMinuteOfDay(minutes))
        .toBe(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
    }
  });
});

describe('the default', () => {
  it('matches the default the migration gives existing phones', () => {
    const sql = readFileSync(
      join(__dirname, '..', '..', '..', 'drizzle', '0013_daily_reminder.sql'), 'utf8',
    );
    expect(sql).toContain(`DEFAULT ${DEFAULT_REMINDER_MINUTES} NOT NULL`);
  });

  it('is a time the stepper can land on', () => {
    expect(DEFAULT_REMINDER_MINUTES % REMINDER_STEP_MINUTES).toBe(0);
    expect(DEFAULT_REMINDER_MINUTES).toBeLessThanOrEqual(LAST_REMINDER_MINUTES);
  });
});
