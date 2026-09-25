import {
  CARDIO_KINDS, DEFAULT_BODY_WEIGHT_KG, STANDING_MET, TRAIL_TERRAIN_FACTOR,
  metFor, segmentKcal, totalKcal, sessionCalories, type EnergySegment,
} from '../cardio-energy';

/**
 * Calorie model — MET-based energy expenditure for the four cardio kinds.
 *
 * There is no ground truth to check this against — nobody straps a metabolic
 * cart onto a training run — so what these tests can prove is narrower than
 * "the number is right": that the curves reproduce the Compendium's own
 * published anchors exactly, that effort and calories move together in the
 * directions physiology demands (faster costs more, heavier costs more,
 * rougher ground costs more), and that no combination of inputs — including
 * hostile ones — ever produces `NaN` or `Infinity` on a screen a person is
 * looking at mid-run.
 */

/** 1 mph in km/h. The source anchors are all in mph; the API takes km/h. */
const MPH_TO_KMH = 1.609344;
const mphToKmh = (mph: number): number => mph * MPH_TO_KMH;

/** A segment covering `metres` in `seconds`, for tests that only care about that. */
function segment(metres: number, seconds: number, grade?: number): EnergySegment {
  return grade === undefined ? { metres, seconds } : { metres, seconds, grade };
}

describe('CARDIO_KINDS', () => {
  test('lists the four calorie models', () => {
    expect(CARDIO_KINDS).toEqual(['walking', 'running', 'trail', 'cycling']);
  });
});

describe('metFor — reproduces the Compendium anchors exactly', () => {
  test('walking at a known band midpoint (17220, 4.2 mph → 5.5 MET)', () => {
    expect(metFor('walking', mphToKmh(4.2))).toBeCloseTo(5.5, 6);
  });

  test('running at a known band midpoint (12050, 6.15 mph → 9.3 MET)', () => {
    expect(metFor('running', mphToKmh(6.15))).toBeCloseTo(9.3, 6);
  });

  test('cycling at a known band midpoint (01020, 10.95 mph → 6.8 MET)', () => {
    expect(metFor('cycling', mphToKmh(10.95))).toBeCloseTo(6.8, 6);
  });

  test('standing still (speed zero) is STANDING_MET for every kind', () => {
    for (const kind of CARDIO_KINDS) {
      expect(metFor(kind, 0)).toBe(STANDING_MET);
    }
  });
});

describe('metFor — monotonic within a kind', () => {
  test.each(CARDIO_KINDS)('%s MET never decreases across a 0–40 km/h sweep', (kind) => {
    let previous = -Infinity;
    for (let kmh = 0; kmh <= 40; kmh += 0.5) {
      const met = metFor(kind, kmh);
      expect(met).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = met;
    }
  });
});

describe('metFor — walking and running share one curve at the boundary', () => {
  test('walking above its top anchor equals the running curve', () => {
    const speedKmh = 12;
    expect(metFor('walking', speedKmh)).toBeCloseTo(metFor('running', speedKmh), 6);
  });

  test('running below its first anchor equals the walking curve', () => {
    const speedKmh = 3;
    expect(metFor('running', speedKmh)).toBeCloseTo(metFor('walking', speedKmh), 6);
  });
});

describe('metFor — trail', () => {
  test('is heavier than running at the same speed', () => {
    const speedKmh = 10;
    expect(metFor('trail', speedKmh)).toBeGreaterThan(metFor('running', speedKmh));
  });

  test('applies the terrain factor only to the movement above standing (Pandolf 1977)', () => {
    const speedKmh = 10;
    const running = metFor('running', speedKmh);
    const trail = metFor('trail', speedKmh);
    expect(trail).toBeCloseTo(STANDING_MET + TRAIL_TERRAIN_FACTOR * (running - STANDING_MET), 6);
  });

  test('equals running when standing still — there is no terrain to weight yet', () => {
    expect(metFor('trail', 0)).toBe(metFor('running', 0));
  });
});

describe('metFor — grade (ACSM metabolic equations)', () => {
  test('an uphill grade costs more than flat ground', () => {
    const flat = metFor('running', 10, 0);
    const uphill = metFor('running', 10, 0.1);
    expect(uphill).toBeGreaterThan(flat);
  });

  test('a downhill grade is treated exactly like flat ground', () => {
    const flat = metFor('running', 10, 0);
    const downhill = metFor('running', 10, -0.1);
    expect(downhill).toBe(flat);
  });

  test('walking uphill also costs more, at its own (steeper) coefficient', () => {
    const flat = metFor('walking', 4, 0);
    const uphill = metFor('walking', 4, 0.1);
    expect(uphill).toBeGreaterThan(flat);
  });

  test('trail applies the terrain factor to the grade term too', () => {
    const runningUphill = metFor('running', 10, 0.1);
    const runningFlat = metFor('running', 10, 0);
    const runningGradeTerm = runningUphill - runningFlat;

    const trailUphill = metFor('trail', 10, 0.1);
    const trailFlat = metFor('trail', 10, 0);
    const trailGradeTerm = trailUphill - trailFlat;

    expect(trailGradeTerm).toBeCloseTo(TRAIL_TERRAIN_FACTOR * runningGradeTerm, 6);
  });

  test('cycling ignores grade entirely — no published equation in this model', () => {
    const flat = metFor('cycling', 20, 0);
    const uphill = metFor('cycling', 20, 0.2);
    expect(uphill).toBe(flat);
  });

  test('grade beyond the clamp counts no more than the clamp', () => {
    const atClamp = metFor('running', 10, 0.3);
    const beyondClamp = metFor('running', 10, 0.9);
    expect(beyondClamp).toBe(atClamp);
  });

  test('grade at zero speed adds nothing — nobody climbs standing still', () => {
    expect(metFor('running', 0, 0.2)).toBe(STANDING_MET);
  });
});

describe('metFor — guards against bad input', () => {
  test('a negative speed is treated as standing still', () => {
    expect(metFor('running', -5)).toBe(STANDING_MET);
  });

  test('a non-finite speed is treated as standing still', () => {
    expect(metFor('running', NaN)).toBe(STANDING_MET);
    expect(metFor('running', Infinity)).toBe(STANDING_MET);
    expect(metFor('running', -Infinity)).toBe(STANDING_MET);
  });

  test('a non-finite grade is treated as flat, never as an unbounded climb', () => {
    expect(metFor('running', 10, NaN)).toBe(metFor('running', 10, 0));
    expect(metFor('running', 10, Infinity)).toBe(metFor('running', 10, 0));
  });
});

describe('segmentKcal', () => {
  test('running one hour at a known Compendium speed', () => {
    const speedKmh = mphToKmh(6.15);
    const oneHour = segment(speedKmh * 1000, 3600);
    expect(segmentKcal('running', 70, oneHour)).toBeCloseTo(9.3 * 70, 5);
  });

  test('more weight burns more calories for the same effort', () => {
    const oneHour = segment(mphToKmh(6.15) * 1000, 3600);
    expect(segmentKcal('running', 90, oneHour)).toBeGreaterThan(segmentKcal('running', 70, oneHour));
  });

  test('more speed burns more calories within a kind, at the same duration', () => {
    const slow = segment(mphToKmh(5) * 1000, 3600);
    const fast = segment(mphToKmh(10) * 1000, 3600);
    expect(segmentKcal('running', 70, fast)).toBeGreaterThan(segmentKcal('running', 70, slow));
  });

  test('trail burns more than running for the identical segment', () => {
    const twentyMinutes = segment(2000, 1200);
    expect(segmentKcal('trail', 70, twentyMinutes)).toBeGreaterThan(segmentKcal('running', 70, twentyMinutes));
  });

  test('zero duration contributes nothing', () => {
    expect(segmentKcal('walking', 70, segment(0, 0))).toBe(0);
  });

  test('zero distance over real time is standing calories, not NaN', () => {
    expect(segmentKcal('walking', 70, segment(0, 3600))).toBeCloseTo(STANDING_MET * 70, 5);
  });

  test('a negative duration contributes nothing', () => {
    expect(segmentKcal('running', 70, segment(1000, -10))).toBe(0);
  });

  test('never returns NaN or Infinity, even for pathological input', () => {
    const hostile: EnergySegment = { metres: Infinity, seconds: NaN, grade: -Infinity };
    const result = segmentKcal('cycling', NaN, hostile);
    expect(Number.isFinite(result)).toBe(true);
  });

  test('a negative weight is treated as zero weight', () => {
    expect(segmentKcal('running', -10, segment(1000, 600))).toBe(0);
  });
});

describe('totalKcal and sessionCalories', () => {
  test('totalKcal sums unrounded segment calories', () => {
    const segments = [segment(1000, 600), segment(2000, 600)];
    const expected = segmentKcal('running', 70, segments[0]) + segmentKcal('running', 70, segments[1]);
    expect(totalKcal('running', 70, segments)).toBeCloseTo(expected, 9);
  });

  test('sessionCalories rounds the total to the nearest calorie', () => {
    const segments = [segment(1234, 600)];
    expect(sessionCalories('running', 70, segments)).toBe(Math.round(totalKcal('running', 70, segments)));
  });

  test('an empty session burns nothing', () => {
    expect(sessionCalories('running', 70, [])).toBe(0);
    expect(totalKcal('running', 70, [])).toBe(0);
  });
});

describe('DEFAULT_BODY_WEIGHT_KG', () => {
  test('is the documented fallback', () => {
    expect(DEFAULT_BODY_WEIGHT_KG).toBe(70);
  });
});
