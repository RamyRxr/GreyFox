import {
  caloriesAfterCorrection, readSessionForm, startedAtOn, type SessionFormText,
} from '../cardio-manual';

/**
 * A cardio session typed in by hand — a treadmill, a ride the phone did not
 * record — or a recorded one corrected. The silent failures: a typo turned
 * into a 300 km/h run that tops every record, a start time on the wrong day,
 * and calories left at the old figure after the distance was fixed.
 */

const form = (patch: Partial<SessionFormText> = {}): SessionFormText => ({
  hours: '0', minutes: '45', seconds: '', distanceKm: '8,2', time: '07:30', ...patch,
});

describe('readSessionForm', () => {
  test('reads hours, minutes, seconds, a comma distance and the time', () => {
    expect(readSessionForm(form({ hours: '1', minutes: '05', seconds: '30' }))).toEqual({
      ok: true, durationSeconds: 3930, distanceM: 8200, startMinutes: 450,
    });
  });

  test('blank boxes count as zero, as long as the total is not', () => {
    expect(readSessionForm(form({ hours: '', minutes: '30' }))).toMatchObject({ ok: true, durationSeconds: 1800 });
  });

  test('refuses a session with no time in it', () => {
    expect(readSessionForm(form({ hours: '', minutes: '', seconds: '' }))).toEqual({ ok: false, problem: 'duration' });
  });

  test('refuses minutes or seconds past 59', () => {
    expect(readSessionForm(form({ minutes: '75' }))).toEqual({ ok: false, problem: 'duration' });
    expect(readSessionForm(form({ seconds: '60' }))).toEqual({ ok: false, problem: 'duration' });
  });

  test('refuses a missing or zero distance', () => {
    expect(readSessionForm(form({ distanceKm: '' }))).toEqual({ ok: false, problem: 'distance' });
    expect(readSessionForm(form({ distanceKm: '0' }))).toEqual({ ok: false, problem: 'distance' });
  });

  test('refuses a speed no human reaches, which is a typo', () => {
    // 150 km in 30 minutes: 300 km/h.
    expect(readSessionForm(form({ minutes: '30', distanceKm: '150' }))).toEqual({ ok: false, problem: 'speed' });
  });

  test('accepts a fast bike ride', () => {
    expect(readSessionForm(form({ hours: '2', minutes: '0', distanceKm: '90' }))).toMatchObject({ ok: true });
  });

  test('refuses a time that is not a time of day', () => {
    expect(readSessionForm(form({ time: '25:00' }))).toEqual({ ok: false, problem: 'time' });
    expect(readSessionForm(form({ time: 'morning' }))).toEqual({ ok: false, problem: 'time' });
  });

  test('accepts 7:05 and 7h05 as well as 07:05', () => {
    expect(readSessionForm(form({ time: '7:05' }))).toMatchObject({ startMinutes: 425 });
    expect(readSessionForm(form({ time: '7h05' }))).toMatchObject({ startMinutes: 425 });
  });
});

describe('startedAtOn', () => {
  test('is that local time on that calendar day', () => {
    const at = new Date(startedAtOn('2026-10-27', 450));
    expect([at.getFullYear(), at.getMonth() + 1, at.getDate(), at.getHours(), at.getMinutes()])
      .toEqual([2026, 10, 27, 7, 30]);
  });

  test('late in the evening stays on the same day', () => {
    const at = new Date(startedAtOn('2026-10-27', 23 * 60 + 50));
    expect(at.getDate()).toBe(27);
  });
});

describe('caloriesAfterCorrection', () => {
  const before = { kind: 'running' as const, durationSeconds: 2580, distanceM: 8290, calories: 676 };

  test('keeps the stored figure when nothing it depends on changed', () => {
    // A recorded run's calories come from its minute-by-minute route; a
    // single-segment estimate would quietly replace a better number.
    expect(caloriesAfterCorrection(before, { kind: 'running', durationSeconds: 2580, distanceM: 8290 }, 80))
      .toBe(676);
  });

  test('works the figure out again when the distance was corrected', () => {
    const fixed = caloriesAfterCorrection(before, { kind: 'running', durationSeconds: 2580, distanceM: 5290 }, 80);
    expect(fixed).not.toBe(676);
    expect(fixed).toBeGreaterThan(0);
  });

  test('works it out again when the activity changed', () => {
    const asWalk = caloriesAfterCorrection(before, { kind: 'walking', durationSeconds: 2580, distanceM: 8290 }, 80);
    expect(asWalk).not.toBe(676);
  });

  test('a session that had no figure gets one', () => {
    expect(caloriesAfterCorrection({ ...before, calories: null }, before, 80)).toBeGreaterThan(0);
  });
});
