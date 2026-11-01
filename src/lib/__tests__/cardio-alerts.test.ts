import {
  alertSpeech, alertText, alertsForStep, EMPTY_LEDGER, ledgerForRestore,
  type AlertLedger, type AlertProgress, type CardioAlert,
} from '../cardio-alerts';
import { buildTimeline, timelineCalories, type SeriesPoint } from '../cardio-series';
import type { CardioTarget } from '../cardio-target';
import { cardio as enCardio } from '../../i18n/en/cardio';
import { cardio as frCardio } from '../../i18n/fr/cardio';

const EN = enCardio.alerts;
const FR = frCardio.alerts;

/**
 * The run alerts: one per kilometre, and "target reached".
 *
 * Heard with the phone in a pocket, so a wrong one is worse than none — an
 * alert that says 2 km when the screen says 1.8, or one that repeats after a
 * restart, teaches the runner to stop trusting it. These pin that an alert is
 * decided from the same numbers the screen shows, exactly once.
 */

const NONE: CardioTarget = { kind: 'none' };
const at = (distanceM: number, movingSeconds: number, kcal = 0): AlertProgress =>
  ({ distanceM, movingSeconds, kcal });
/** A ledger that has announced every km up to `km` — what a session at that distance holds. */
const through = (km: number): AlertLedger => ({ kmAnnounced: km, lastKmSeconds: km * 360, targetAnnounced: false });

function step(
  before: AlertProgress,
  after: AlertProgress,
  options: { target?: CardioTarget; ledger?: AlertLedger; paused?: boolean } = {},
) {
  return alertsForStep({
    before,
    after,
    target: options.target ?? NONE,
    ledger: options.ledger ?? EMPTY_LEDGER,
    paused: options.paused ?? false,
  });
}

describe('km alerts', () => {
  it('announces crossing 1 km, exactly once', () => {
    const first = step(at(950, 360), at(1050, 400));
    expect(first.alerts).toEqual([
      { kind: 'km', km: 1, totalSeconds: 380, splitSeconds: 380 },
    ]);

    const again = step(at(1050, 400), at(1150, 440), { ledger: first.ledger });
    expect(again.alerts).toEqual([]);
  });

  it('interpolates the moment the km was crossed, not when the fix arrived', () => {
    // 900 m at 300 s, 1200 m at 400 s: 1000 m is a third of the way, at 333.3 s.
    const { alerts } = step(at(900, 300), at(1200, 400));
    expect(alerts[0]).toMatchObject({ km: 1 });
    expect((alerts[0] as { totalSeconds: number }).totalSeconds).toBeCloseTo(333.33, 1);
  });

  it('announces 1 and 2, in order, when one fix jumps from 0.9 km to 2.1 km', () => {
    const { alerts, ledger } = step(at(900, 300), at(2100, 700));
    expect(alerts.map((alert) => (alert as { km: number }).km)).toEqual([1, 2]);
    expect(ledger.kmAnnounced).toBe(2);
  });

  it('gives each km its own split, measured from the km before it', () => {
    const one = step(at(900, 300), at(1100, 340));
    const two = step(at(1900, 700), at(2100, 740), { ledger: one.ledger });
    const split = two.alerts[0] as Extract<CardioAlert, { kind: 'km' }>;
    expect(split.km).toBe(2);
    expect(split.totalSeconds).toBeCloseTo(720, 5);
    expect(split.splitSeconds).toBeCloseTo(720 - 320, 5);
  });

  it('announces nothing while paused, and remembers nothing', () => {
    const { alerts, ledger } = step(at(950, 360), at(1050, 400), { paused: true });
    expect(alerts).toEqual([]);
    expect(ledger).toEqual(EMPTY_LEDGER);
  });

  it('announces nothing when the distance did not move', () => {
    expect(step(at(1500, 500), at(1500, 560), { ledger: through(1) }).alerts).toEqual([]);
  });
});

describe('target alerts', () => {
  const fiveKm: CardioTarget = { kind: 'distance', metres: 5000 };

  it('announces a distance target once, and never again', () => {
    const ledger: AlertLedger = { kmAnnounced: 4, lastKmSeconds: 1400, targetAnnounced: false };
    const reached = step(at(4990, 1795), at(5010, 1802), { target: fiveKm, ledger });
    expect(reached.alerts.map((alert) => alert.kind)).toEqual(['km', 'target']);

    const later = step(at(5010, 1802), at(6010, 2150), { target: fiveKm, ledger: reached.ledger });
    expect(later.alerts.map((alert) => alert.kind)).toEqual(['km']);
  });

  it('announces a duration target when moving time crosses it', () => {
    const halfHour: CardioTarget = { kind: 'duration', seconds: 1800 };
    const { alerts } = step(at(3000, 1795), at(3020, 1805), { target: halfHour, ledger: through(3) });
    expect(alerts).toEqual([{ kind: 'target', target: halfHour, atSeconds: 1800 }]);
  });

  it('gives no target alert without a target', () => {
    expect(step(at(4990, 1795), at(5010, 1802), { ledger: through(4) }).alerts.map((alert) => alert.kind))
      .toEqual(['km']);
  });

  it('announces nothing for a target while paused', () => {
    const halfHour: CardioTarget = { kind: 'duration', seconds: 1800 };
    expect(step(at(0, 1795), at(0, 1805), { target: halfHour, paused: true }).alerts).toEqual([]);
  });

  /*
    The calorie target is judged against the same model the screen shows:
    `timelineCalories` over the same points. An alert computed any other way
    could say "300 kcal" while the card says 296.
  */
  it('crosses a calorie target at the point the energy model says', () => {
    const points: SeriesPoint[] = Array.from({ length: 41 }, (_, index) => ({
      latitude: 51.5 + (index * 50) / 111_320,
      longitude: -0.12,
      accuracyM: 5,
      timestamp: 1_700_000_000_000 + index * 15_000,
      movingSeconds: index * 15,
      segment: 0,
    }));
    const kcalAt = (seconds: number) =>
      timelineCalories(buildTimeline(points, seconds), 'running', 70);

    const target: CardioTarget = { kind: 'calories', kcal: kcalAt(420) };
    const before = at(0, 405, kcalAt(405));
    const after = at(0, 420, kcalAt(420));
    const justShort = at(0, 390, kcalAt(390));

    expect(step(justShort, before, { target }).alerts).toEqual([]);
    expect(step(before, after, { target }).alerts.map((alert) => alert.kind)).toEqual(['target']);
  });
});

describe('ledgerForRestore', () => {
  it('counts every km and target a restored session had already passed', () => {
    const target: CardioTarget = { kind: 'distance', metres: 2000 };
    const ledger = ledgerForRestore(at(2300, 900), target, [{ metres: 1000, seconds: 400 }, { metres: 2000, seconds: 790 }]);
    expect(ledger).toEqual({ kmAnnounced: 2, lastKmSeconds: 790, targetAnnounced: true });
  });

  it('means a restored session announces nothing it already announced', () => {
    const restored = ledgerForRestore(at(2300, 900), NONE, [
      { metres: 1000, seconds: 400 }, { metres: 2000, seconds: 790 },
    ]);
    expect(step(at(2300, 900), at(2600, 1000), { ledger: restored }).alerts).toEqual([]);

    const next = step(at(2900, 1100), at(3050, 1150), { ledger: restored });
    expect(next.alerts).toEqual([
      expect.objectContaining({ kind: 'km', km: 3 }),
    ]);
    expect((next.alerts[0] as { splitSeconds: number }).splitSeconds).toBeGreaterThan(0);
  });

  it('starts empty for a session that had not reached anything', () => {
    expect(ledgerForRestore(at(400, 200), NONE, [])).toEqual(EMPTY_LEDGER);
  });
});

describe('alert wording', () => {
  it('says the km, the total time and that km’s time', () => {
    const alert: CardioAlert = { kind: 'km', km: 2, totalSeconds: 760, splitSeconds: 375 };
    expect(alertText(alert, EN)).toBe('2 km · 12:40 · last km 6:15');
  });

  it('writes an hour into the total once there is one', () => {
    const alert: CardioAlert = { kind: 'km', km: 12, totalSeconds: 3725, splitSeconds: 310 };
    expect(alertText(alert, EN)).toBe('12 km · 1:02:05 · last km 5:10');
  });

  it('says the target in its own unit', () => {
    expect(alertText({ kind: 'target', target: { kind: 'distance', metres: 5000 }, atSeconds: 1800 }, EN))
      .toBe('Target reached · 5.00 km');
    expect(alertText({ kind: 'target', target: { kind: 'calories', kcal: 300 }, atSeconds: 1800 }, EN))
      .toBe('Target reached · 300 kcal');
    expect(alertText({ kind: 'target', target: { kind: 'duration', seconds: 2700 }, atSeconds: 2700 }, EN))
      .toBe('Target reached · 45 min');
  });

  it('speaks in words, not symbols', () => {
    expect(alertSpeech({ kind: 'km', km: 1, totalSeconds: 372, splitSeconds: 372 }, EN))
      .toBe('1 kilometre. 6 minutes 12 seconds. Last kilometre, 6 minutes 12 seconds.');
    expect(alertSpeech({ kind: 'km', km: 2, totalSeconds: 3725, splitSeconds: 360 }, EN))
      .toBe('2 kilometres. 1 hour 2 minutes 5 seconds. Last kilometre, 6 minutes.');
    expect(alertSpeech({ kind: 'target', target: { kind: 'distance', metres: 5000 }, atSeconds: 0 }, EN))
      .toBe('Target reached. 5 kilometres.');
  });

  it('speaks every kind of target, and a target with no amount', () => {
    expect(alertSpeech({ kind: 'target', target: { kind: 'calories', kcal: 300.4 }, atSeconds: 0 }, EN))
      .toBe('Target reached. 300 calories.');
    expect(alertSpeech({ kind: 'target', target: { kind: 'duration', seconds: 1800 }, atSeconds: 0 }, EN))
      .toBe('Target reached. 30 minutes.');
    expect(alertSpeech({ kind: 'target', target: { kind: 'none' }, atSeconds: 0 }, EN))
      .toBe('Target reached.');
  });
});

/*
  The same alerts in French. Two things differ beyond the words, and both are
  silent when wrong: French counts 0 and 1 as singular ("0 seconde",
  "1 kilomètre"), and a decimal is a comma — on the notification, and in the
  sentence the voice reads, where "5.5" would be read "cinq point cinq".
*/
describe('alert wording in French', () => {
  it('writes the km line with a French "last km"', () => {
    expect(alertText({ kind: 'km', km: 2, totalSeconds: 760, splitSeconds: 375 }, FR))
      .toBe('2 km · 12:40 · dernier km 6:15');
    expect(alertText({ kind: 'km', km: 12, totalSeconds: 3725, splitSeconds: 310 }, FR))
      .toBe('12 km · 1:02:05 · dernier km 5:10');
  });

  it('writes a reached target with a decimal comma', () => {
    expect(alertText({ kind: 'target', target: { kind: 'distance', metres: 5000 }, atSeconds: 1800 }, FR))
      .toBe('Objectif atteint · 5,00 km');
    expect(alertText({ kind: 'target', target: { kind: 'calories', kcal: 1200 }, atSeconds: 1800 }, FR))
      .toBe('Objectif atteint · 1\u202F200 kcal');
    expect(alertText({ kind: 'target', target: { kind: 'duration', seconds: 2700 }, atSeconds: 2700 }, FR))
      .toBe('Objectif atteint · 45 min');
  });

  it('speaks a km in French, singular below two', () => {
    expect(alertSpeech({ kind: 'km', km: 1, totalSeconds: 372, splitSeconds: 372 }, FR))
      .toBe('1 kilomètre. 6 minutes 12 secondes. Dernier kilomètre, 6 minutes 12 secondes.');
    expect(alertSpeech({ kind: 'km', km: 2, totalSeconds: 3661, splitSeconds: 301 }, FR))
      .toBe('2 kilomètres. 1 heure 1 minute 1 seconde. Dernier kilomètre, 5 minutes 1 seconde.');
    expect(alertSpeech({ kind: 'km', km: 3, totalSeconds: 7200, splitSeconds: 0 }, FR))
      .toBe('3 kilomètres. 2 heures. Dernier kilomètre, 0 seconde.');
  });

  it('speaks a target in French, with a comma the voice reads as "virgule"', () => {
    expect(alertSpeech({ kind: 'target', target: { kind: 'distance', metres: 5500 }, atSeconds: 0 }, FR))
      .toBe('Objectif atteint. 5,5 kilomètres.');
    expect(alertSpeech({ kind: 'target', target: { kind: 'distance', metres: 1500 }, atSeconds: 0 }, FR))
      .toBe('Objectif atteint. 1,5 kilomètre.');
    expect(alertSpeech({ kind: 'target', target: { kind: 'calories', kcal: 300 }, atSeconds: 0 }, FR))
      .toBe('Objectif atteint. 300 calories.');
    expect(alertSpeech({ kind: 'target', target: { kind: 'duration', seconds: 2700 }, atSeconds: 0 }, FR))
      .toBe('Objectif atteint. 45 minutes.');
    expect(alertSpeech({ kind: 'target', target: { kind: 'none' }, atSeconds: 0 }, FR))
      .toBe('Objectif atteint.');
  });

  it('never lets an English word into a French alert', () => {
    const alerts: CardioAlert[] = [
      { kind: 'km', km: 4, totalSeconds: 1500, splitSeconds: 370 },
      { kind: 'target', target: { kind: 'distance', metres: 5000 }, atSeconds: 1800 },
      { kind: 'target', target: { kind: 'duration', seconds: 3600 }, atSeconds: 3600 },
    ];
    for (const alert of alerts) {
      expect(`${alertText(alert, FR)} ${alertSpeech(alert, FR)}`)
        .not.toMatch(/\b(last|target|reached|kilometres?|hours?|seconds?)\b/i);
    }
  });
});

describe('a ledger behind the distance', () => {
  /*
    Not a case the recorder produces — the ledger moves with every step — but
    the rule is worth pinning: a km the ledger has not announced is announced,
    once, rather than skipped because the fix that passed it was missed.
  */
  it('catches up on every km it has not announced, in order', () => {
    const { alerts } = step(at(2500, 900), at(2600, 930));
    expect(alerts.map((alert) => (alert as { km: number }).km)).toEqual([1, 2]);
  });
});
