import {
  MAX_ACCURACY_M, MAX_SPEED_MPS, MIN_STEP_M,
  haversineM, step, trackDistanceM, type Fix,
} from '../gps';

/**
 * GPS distance accumulation.
 *
 * `docs/principles.md` lists this among the five places where being wrong is silent,
 * and it is the worst of them: a run is 5.0 km or 6.3 km, nothing throws
 * either way, and the wrong number is saved, charted, and compared against
 * for the rest of the history. The filters below cannot be checked by looking
 * at the screen — a plausible distance is exactly what a broken filter
 * produces.
 */

/** A fix, with sensible defaults so each test states only what it is about. */
function fix(latitude: number, longitude: number, over: Partial<Fix> = {}): Fix {
  return { latitude, longitude, accuracyM: 5, timestamp: 0, ...over };
}

/*
  One degree of latitude is about 111.32 km anywhere on Earth, which makes
  north-south moves easy to reason about without trusting the function under
  test to check itself.
*/
const METRES_PER_DEGREE_LAT = 111_320;
const metresNorth = (metres: number) => metres / METRES_PER_DEGREE_LAT;

describe('haversineM', () => {
  test('is zero for the same point', () => {
    expect(haversineM(fix(51.5, -0.12), fix(51.5, -0.12))).toBe(0);
  });

  test('matches the known length of a degree of latitude', () => {
    const north = haversineM(fix(0, 0), fix(1, 0));
    expect(north).toBeGreaterThan(110_000);
    expect(north).toBeLessThan(112_000);
  });

  test('is symmetric', () => {
    const a = fix(51.5, -0.12);
    const b = fix(51.51, -0.13);
    expect(haversineM(a, b)).toBeCloseTo(haversineM(b, a), 6);
  });

  /*
    The reason this is haversine and not a flat-earth approximation: a degree
    of longitude shrinks toward the poles, and a grid approximation does not
    know that. Invisible in London, wrong in Tromsø.
  */
  test('knows a degree of longitude is shorter near the pole', () => {
    const atEquator = haversineM(fix(0, 0), fix(0, 1));
    const atSixty = haversineM(fix(60, 0), fix(60, 1));
    expect(atSixty).toBeLessThan(atEquator * 0.55);
  });
});

describe('step — the three filters', () => {
  test('accepts the first fix as an origin, worth nothing', () => {
    expect(step(null, fix(51.5, -0.12))).toEqual({ metres: 0, rejected: null });
  });

  test('drops a fix that admits it is inaccurate', () => {
    const from = fix(51.5, -0.12);
    const to = fix(51.5 + metresNorth(50), -0.12, {
      accuracyM: MAX_ACCURACY_M + 1,
      timestamp: 10_000,
    });

    expect(step(from, to)).toEqual({ metres: 0, rejected: 'inaccurate' });
  });

  test('keeps a fix exactly at the accuracy limit', () => {
    const from = fix(51.5, -0.12);
    const to = fix(51.5 + metresNorth(50), -0.12, {
      accuracyM: MAX_ACCURACY_M,
      timestamp: 10_000,
    });

    expect(step(from, to).rejected).toBeNull();
  });

  /*
    The filter that matters most in practice. A phone on a table reports a
    cloud of positions metres apart; without a floor, a coffee break becomes
    a kilometre.
  */
  test('ignores jitter below the movement floor', () => {
    const from = fix(51.5, -0.12);
    const to = fix(51.5 + metresNorth(MIN_STEP_M - 1), -0.12, { timestamp: 1000 });

    expect(step(from, to)).toEqual({ metres: 0, rejected: 'too-close' });
  });

  test('rejects a jump no runner could have made', () => {
    const from = fix(51.5, -0.12, { timestamp: 0 });
    // 300 m in one second — a tower handoff, not a sprint.
    const to = fix(51.5 + metresNorth(300), -0.12, { timestamp: 1000 });

    expect(step(from, to)).toEqual({ metres: 0, rejected: 'impossible' });
  });

  test('accepts the same jump when it had time to happen', () => {
    const from = fix(51.5, -0.12, { timestamp: 0 });
    const to = fix(51.5 + metresNorth(300), -0.12, { timestamp: 60_000 });

    const result = step(from, to);
    expect(result.rejected).toBeNull();
    expect(result.metres).toBeCloseTo(300, 0);
  });

  /*
    A platform replaying a cached position can hand back two fixes sharing a
    timestamp. `metres / 0` is Infinity, which would reject a perfectly good
    step as impossible — so the speed check is skipped rather than divided.
  */
  test('does not reject a real step when two fixes share a timestamp', () => {
    const from = fix(51.5, -0.12, { timestamp: 5000 });
    const to = fix(51.5 + metresNorth(20), -0.12, { timestamp: 5000 });

    const result = step(from, to);
    expect(result.rejected).toBeNull();
    expect(result.metres).toBeCloseTo(20, 0);
  });

  test('counts an ordinary step', () => {
    const from = fix(51.5, -0.12, { timestamp: 0 });
    const to = fix(51.5 + metresNorth(10), -0.12, { timestamp: 4000 });

    const result = step(from, to);
    expect(result.rejected).toBeNull();
    expect(result.metres).toBeCloseTo(10, 0);
  });

  test('a fix with no reported accuracy is still measured', () => {
    // Some platforms omit it. Refusing every such fix would record nothing.
    const from = fix(51.5, -0.12, { timestamp: 0 });
    const to = fix(51.5 + metresNorth(10), -0.12, { accuracyM: null, timestamp: 4000 });

    expect(step(from, to).rejected).toBeNull();
  });
});

describe('trackDistanceM', () => {
  test('is zero for an empty track or a single fix', () => {
    expect(trackDistanceM([])).toBe(0);
    expect(trackDistanceM([fix(51.5, -0.12)])).toBe(0);
  });

  test('sums a straight walk', () => {
    const track = [0, 10, 20, 30].map((metres, at) =>
      fix(51.5 + metresNorth(metres), -0.12, { timestamp: at * 4000 }));

    expect(trackDistanceM(track)).toBeCloseTo(30, 0);
  });

  /*
    The whole point of the accumulator, in one case: a phone that does not
    move must not accumulate.
  */
  test('a stationary phone records nothing', () => {
    const still = Array.from({ length: 60 }, (_, at) =>
      // Two metres of scatter, sixty times — an hour of standing still.
      fix(51.5 + metresNorth(at % 2 === 0 ? 0 : 2), -0.12, { timestamp: at * 1000 }));

    expect(trackDistanceM(still)).toBe(0);
  });

  /**
   * The rule that keeps one bad fix cheap.
   *
   * A rejected fix must not become the anchor. If it did, the next real fix
   * would be measured from the glitch — so a single wild reading would be
   * paid for twice, once going out and once coming back.
   */
  test('measures from the last believed position, not the rejected one', () => {
    const track = [
      fix(51.5, -0.12, { timestamp: 0 }),
      // A 300 m teleport that gets rejected.
      fix(51.5 + metresNorth(300), -0.12, { timestamp: 1000 }),
      // Then a real 10 m step from the *original* position.
      fix(51.5 + metresNorth(10), -0.12, { timestamp: 8000 }),
    ];

    expect(trackDistanceM(track)).toBeCloseTo(10, 0);
  });

  test('an inaccurate fix in the middle costs nothing', () => {
    const track = [
      fix(51.5, -0.12, { timestamp: 0 }),
      fix(51.5 + metresNorth(500), -0.12, { accuracyM: 90, timestamp: 4000 }),
      fix(51.5 + metresNorth(10), -0.12, { timestamp: 8000 }),
    ];

    expect(trackDistanceM(track)).toBeCloseTo(10, 0);
  });

  /*
    A live total and a recomputed one have to agree, or a session shows one
    distance while running and another when opened afterwards.
  */
  test('agrees with accumulating the same fixes one at a time', () => {
    const track = [0, 12, 25, 41, 60, 88].map((metres, at) =>
      fix(51.5 + metresNorth(metres), -0.12, { timestamp: at * 5000 }));

    let live = 0;
    let anchor: Fix | null = null;
    for (const point of track) {
      const result = step(anchor, point);
      if (result.rejected === null) {
        live += result.metres;
        anchor = point;
      }
    }

    expect(live).toBeCloseTo(trackDistanceM(track), 6);
  });

  test('the speed ceiling is the documented one', () => {
    // Guards the constant itself: loosening it silently is how a teleport
    // detector stops detecting teleports.
    expect(MAX_SPEED_MPS).toBe(12);
  });
});

describe('step — a fix that is not a number', () => {
  /*
    Some Android devices report a NaN coordinate while the GPS is still cold.
    Accepted, one such fix makes the step NaN, and NaN added to the running
    total makes every metre after it NaN too — the rest of the run gone, with
    nothing thrown. It is rejected as inaccurate instead.
  */
  it('rejects a NaN or infinite coordinate as inaccurate', () => {
    const origin = fix(51.5, -0.12);
    expect(step(origin, fix(Number.NaN, -0.12))).toEqual({ metres: 0, rejected: 'inaccurate' });
    expect(step(origin, fix(51.5, Infinity))).toEqual({ metres: 0, rejected: 'inaccurate' });
    expect(step(null, fix(Number.NaN, Number.NaN)).rejected).toBe('inaccurate');
  });

  it('keeps the total finite across a bad fix', () => {
    const total = trackDistanceM([
      fix(51.5, -0.12, { timestamp: 0 }),
      fix(Number.NaN, -0.12, { timestamp: 5000 }),
      fix(51.5 + metresNorth(20), -0.12, { timestamp: 10_000 }),
    ]);
    expect(Number.isFinite(total)).toBe(true);
    expect(total).toBeCloseTo(20, 0);
  });
});
