import type { Fix } from '../gps';
import { trackDistanceM } from '../gps';
import {
  EMPTY_TRACK, acceptFix, buildTimeline, metresAt, minuteBuckets, speedPerMinute,
  timelineCalories, calorieCurve, scaleCurve, averageSpeedKmh, liveSpeedKmh,
  kmSplits, LIVE_SPEED_WINDOW_SECONDS, MIN_PARTIAL_SPLIT_M,
  type SeriesPoint, type Timeline,
  kmMarks,
} from '../cardio-series';
import { sessionCalories } from '../cardio-energy';

/**
 * The recorded track as a timeline.
 *
 * `acceptFix` is the one accumulation rule shared by the live recording
 * screen (fed one fix at a time) and every screen that reopens a finished
 * session (folded over the saved points via `buildTimeline`). Everything
 * else here — buckets, splits, the calorie curve — reads a `Timeline` on
 * demand rather than storing any of it, so a model change (a better MET
 * curve, a fixed bug) applies retroactively to every session ever recorded
 * instead of only the next one.
 */

/*
  Same trick as gps.test.ts: one degree of latitude is ~111.32 km anywhere on
  Earth, so a "metres north of the origin" fixture is easy to reason about
  without trusting the function under test to check itself.
*/
const METRES_PER_DEGREE_LAT = 111_320;
const metresNorth = (metres: number) => metres / METRES_PER_DEGREE_LAT;

/** A `SeriesPoint`, with sensible defaults so each test states only what it's about. */
function point(metresFromOrigin: number, over: Partial<SeriesPoint> = {}): SeriesPoint {
  return {
    latitude: 51.5 + metresNorth(metresFromOrigin),
    longitude: -0.12,
    accuracyM: 5,
    timestamp: 0,
    movingSeconds: null,
    segment: 0,
    ...over,
  };
}

describe('acceptFix', () => {
  test('the first fix is accepted as the origin, at zero metres', () => {
    const result = acceptFix(EMPTY_TRACK, point(0, { timestamp: 0, movingSeconds: 0 }));

    expect(result.accepted).toBe(true);
    expect(result.rejected).toBeNull();
    expect(result.state.samples).toEqual([{ seconds: 0, metres: 0, segment: 0 }]);
    expect(result.state.distanceM).toBe(0);
  });

  test('a real step accumulates distance and appends a sample', () => {
    const first = acceptFix(EMPTY_TRACK, point(0, { timestamp: 0, movingSeconds: 0 }));
    const second = acceptFix(first.state, point(20, { timestamp: 10_000, movingSeconds: 10 }));

    expect(second.accepted).toBe(true);
    expect(second.state.distanceM).toBeCloseTo(20, 0);
    expect(second.state.samples[1]).toEqual({
      seconds: 10, metres: second.state.distanceM, segment: 0,
    });
  });

  test('a rejected fix changes nothing — not the anchor, no sample', () => {
    const first = acceptFix(EMPTY_TRACK, point(0, { timestamp: 0, movingSeconds: 0 }));
    const rejected = acceptFix(
      first.state,
      point(1, { timestamp: 1000, movingSeconds: 1, accuracyM: 50 }),
    );

    expect(rejected.accepted).toBe(false);
    expect(rejected.rejected).toBe('inaccurate');
    expect(rejected.state).toBe(first.state);
  });

  test('does not mutate the state it was given', () => {
    const before: typeof EMPTY_TRACK = EMPTY_TRACK;
    acceptFix(before, point(0, { timestamp: 0, movingSeconds: 0 }));

    expect(before).toEqual(EMPTY_TRACK);
  });

  test('a new segment starts from zero — no distance counted across the pause', () => {
    const first = acceptFix(EMPTY_TRACK, point(0, { timestamp: 0, movingSeconds: 0, segment: 0 }));
    // 500 m away, but the first fix of a new segment after a resume.
    const afterPause = acceptFix(
      first.state,
      point(500, { timestamp: 60_000, movingSeconds: 10, segment: 1 }),
    );

    expect(afterPause.accepted).toBe(true);
    expect(afterPause.state.distanceM).toBe(first.state.distanceM);
    expect(afterPause.state.samples[1].metres).toBe(afterPause.state.distanceM);
    expect(afterPause.state.samples[1].segment).toBe(1);
  });

  test('legacy points with no moving time fall back to the wall-clock offset', () => {
    const first = acceptFix(EMPTY_TRACK, point(0, { timestamp: 1_000, movingSeconds: null }));
    const second = acceptFix(first.state, point(20, { timestamp: 11_000, movingSeconds: null }));

    expect(second.state.samples[1].seconds).toBeCloseTo(10, 6);
  });

  test('sample seconds never decrease even if a fix reports an earlier moving time', () => {
    const first = acceptFix(EMPTY_TRACK, point(0, { timestamp: 0, movingSeconds: 10 }));
    const second = acceptFix(first.state, point(20, { timestamp: 5000, movingSeconds: 5 }));

    expect(second.state.samples[1].seconds).toBe(10);
  });
});

describe('buildTimeline', () => {
  test('matches trackDistanceM for a single-segment track', () => {
    const points = [0, 12, 25, 41, 60, 88].map((metres, at) =>
      point(metres, { timestamp: at * 5000, movingSeconds: at * 5 }));

    const timeline = buildTimeline(points, 1000);
    const fixes: Fix[] = points;

    expect(timeline.distanceM).toBeCloseTo(trackDistanceM(fixes), 6);
  });

  test('clamps sample seconds into [0, durationSeconds]', () => {
    const points = [
      point(0, { timestamp: 0, movingSeconds: 0 }),
      point(20, { timestamp: 20_000, movingSeconds: 20 }),
    ];

    const timeline = buildTimeline(points, 10);

    expect(timeline.samples.every((sample) => sample.seconds >= 0 && sample.seconds <= 10)).toBe(true);
  });

  test('a two-segment track counts no distance across the pause', () => {
    const points = [
      point(0, { timestamp: 0, movingSeconds: 0, segment: 0 }),
      point(500, { timestamp: 60_000, movingSeconds: 10, segment: 1 }),
    ];

    const timeline = buildTimeline(points, 100);

    expect(timeline.distanceM).toBe(0);
  });

  test('an inaccurate fix in the middle costs nothing', () => {
    const points = [
      point(0, { timestamp: 0, movingSeconds: 0 }),
      point(500, { timestamp: 1000, movingSeconds: 1, accuracyM: 50 }),
      point(10, { timestamp: 8000, movingSeconds: 8 }),
    ];

    const timeline = buildTimeline(points, 100);

    expect(timeline.distanceM).toBeCloseTo(10, 0);
  });

  test('is finite and empty for no points', () => {
    const timeline = buildTimeline([], 0);

    expect(timeline.samples).toEqual([]);
    expect(timeline.distanceM).toBe(0);
    expect(Number.isFinite(timeline.distanceM)).toBe(true);
  });
});

describe('metresAt', () => {
  const timeline: Timeline = {
    samples: [
      { seconds: 0, metres: 0, segment: 0 },
      { seconds: 10, metres: 100, segment: 0 },
      { seconds: 20, metres: 300, segment: 0 },
    ],
    durationSeconds: 20,
    distanceM: 300,
  };

  test('is zero at or below the first sample', () => {
    expect(metresAt(timeline, 0)).toBe(0);
    expect(metresAt(timeline, -5)).toBe(0);
  });

  test('interpolates linearly between two samples', () => {
    expect(metresAt(timeline, 5)).toBeCloseTo(50, 6);
  });

  test('is flat at the total after the last sample', () => {
    expect(metresAt(timeline, 20)).toBe(300);
    expect(metresAt(timeline, 999)).toBe(300);
  });

  test('clamps rather than extrapolating', () => {
    expect(metresAt(timeline, -100)).toBe(0);
    expect(metresAt(timeline, 1e9)).toBe(300);
  });

  test('is zero for an empty timeline', () => {
    expect(metresAt({ samples: [], durationSeconds: 0, distanceM: 0 }, 0)).toBe(0);
  });
});

describe('minuteBuckets', () => {
  test('covers the whole duration in 60 s buckets, the last one partial', () => {
    const timeline: Timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 90, metres: 900, segment: 0 },
      ],
      durationSeconds: 90,
      distanceM: 900,
    };

    const buckets = minuteBuckets(timeline);

    expect(buckets).toHaveLength(2);
    expect(buckets[0]).toEqual({ startSeconds: 0, seconds: 60, metres: 600 });
    expect(buckets[1]).toEqual({ startSeconds: 60, seconds: 30, metres: 300 });
  });

  test('a zero-duration timeline has no buckets', () => {
    expect(minuteBuckets({ samples: [], durationSeconds: 0, distanceM: 0 })).toEqual([]);
  });
});

describe('speedPerMinute', () => {
  test('one entry per bucket, in km/h', () => {
    const timeline: Timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 60, metres: 1000, segment: 0 },
      ],
      durationSeconds: 60,
      distanceM: 1000,
    };

    const result = speedPerMinute(timeline);
    expect(result).toHaveLength(1);
    expect(result[0].minute).toBe(0);
    expect(result[0].kmh).toBeCloseTo(60, 9);
  });

  test('a bucket with no movement reads zero, never missing', () => {
    const timeline: Timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 120, metres: 0, segment: 0 },
      ],
      durationSeconds: 120,
      distanceM: 0,
    };

    expect(speedPerMinute(timeline)).toEqual([
      { minute: 0, kmh: 0 },
      { minute: 1, kmh: 0 },
    ]);
  });
});

/** A short, uneven timeline shared by the calorie tests below. */
function sampleTimeline(): Timeline {
  return buildTimeline(
    [0, 200, 500, 900, 1400].map((metres, at) =>
      point(metres, { timestamp: at * 60_000, movingSeconds: at * 60 })),
    240,
  );
}

describe('timelineCalories', () => {
  test('equals sessionCalories over the minute buckets', () => {
    const timeline = sampleTimeline();

    expect(timelineCalories(timeline, 'running', 70))
      .toBe(sessionCalories('running', 70, minuteBuckets(timeline)));
  });
});

describe('calorieCurve', () => {
  test('starts at zero and its last point matches timelineCalories exactly', () => {
    const timeline = sampleTimeline();
    const curve = calorieCurve(timeline, 'running', 70);

    expect(curve[0]).toEqual({ minute: 0, kcal: 0 });
    expect(curve[curve.length - 1].kcal).toBe(timelineCalories(timeline, 'running', 70));
  });

  test('is non-decreasing', () => {
    const timeline = sampleTimeline();
    const curve = calorieCurve(timeline, 'cycling', 90);

    for (let i = 1; i < curve.length; i += 1) {
      expect(curve[i].kcal).toBeGreaterThanOrEqual(curve[i - 1].kcal);
    }
  });

  test('the last point matches timelineCalories for several different weights', () => {
    const timeline = sampleTimeline();

    for (const weightKg of [50, 70, 100]) {
      const curve = calorieCurve(timeline, 'walking', weightKg);
      expect(curve[curve.length - 1].kcal).toBe(timelineCalories(timeline, 'walking', weightKg));
    }
  });

  test('a zero-duration timeline is a single point at zero', () => {
    const timeline: Timeline = { samples: [], durationSeconds: 0, distanceM: 0 };

    expect(calorieCurve(timeline, 'running', 70)).toEqual([{ minute: 0, kcal: 0 }]);
  });
});

describe('scaleCurve', () => {
  const curve = [{ minute: 0, kcal: 0 }, { minute: 1, kcal: 50 }, { minute: 2, kcal: 100 }];

  test('rescales so the last point equals the given total', () => {
    const scaled = scaleCurve(curve, 200);

    expect(scaled[scaled.length - 1].kcal).toBe(200);
    expect(scaled[0].kcal).toBe(0);
  });

  test('stays non-decreasing after rescaling', () => {
    const scaled = scaleCurve(curve, 33);

    for (let i = 1; i < scaled.length; i += 1) {
      expect(scaled[i].kcal).toBeGreaterThanOrEqual(scaled[i - 1].kcal);
    }
  });

  test('a null total leaves the curve unchanged', () => {
    expect(scaleCurve(curve, null)).toEqual(curve);
  });

  test('a model whose own total is zero is left unchanged', () => {
    const zeroCurve = [{ minute: 0, kcal: 0 }];
    expect(scaleCurve(zeroCurve, 500)).toEqual(zeroCurve);
  });
});

describe('averageSpeedKmh', () => {
  test('total distance over total moving time', () => {
    expect(averageSpeedKmh(10_000, 3600)).toBeCloseTo(10, 6);
  });

  test('zero or negative moving time is zero, not Infinity', () => {
    expect(averageSpeedKmh(1000, 0)).toBe(0);
    expect(averageSpeedKmh(1000, -5)).toBe(0);
  });
});

describe('liveSpeedKmh', () => {
  test('one jittery fix barely moves it', () => {
    const timeline: Timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 5, metres: 6, segment: 0 },
      ],
      durationSeconds: 5,
      distanceM: 6,
    };

    const speed = liveSpeedKmh(timeline, 5);

    expect(speed).toBeGreaterThan(0);
    expect(speed).toBeLessThan(10);
  });

  test('decays to zero once the samples stop', () => {
    const timeline: Timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 30, metres: 100, segment: 0 },
      ],
      durationSeconds: 30,
      distanceM: 100,
    };

    // Well past the last sample plus the averaging window — nothing left to average.
    expect(liveSpeedKmh(timeline, 30 + LIVE_SPEED_WINDOW_SECONDS * 3)).toBe(0);
  });

  test('is zero at the very start', () => {
    expect(liveSpeedKmh({ samples: [], durationSeconds: 0, distanceM: 0 }, 0)).toBe(0);
  });
});

describe('kmSplits', () => {
  test('an exact-boundary split interpolates precisely', () => {
    const timeline: Timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 400, metres: 1200, segment: 0 },
      ],
      durationSeconds: 400,
      distanceM: 1200,
    };

    const splits = kmSplits(timeline);

    expect(splits[0].km).toBe(1);
    expect(splits[0].distanceM).toBe(1000);
    expect(splits[0].seconds).toBeCloseTo(333.333, 2);
    expect(splits[0].partial).toBe(false);
  });

  test('a remainder under the minimum is dropped, not reported as a tiny split', () => {
    const timeline: Timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 400, metres: 1000 + MIN_PARTIAL_SPLIT_M - 1, segment: 0 },
      ],
      durationSeconds: 400,
      distanceM: 1000 + MIN_PARTIAL_SPLIT_M - 1,
    };

    expect(kmSplits(timeline)).toHaveLength(1);
  });

  test('a remainder at or over the minimum is reported as a partial split', () => {
    const timeline: Timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 400, metres: 1200, segment: 0 },
      ],
      durationSeconds: 400,
      distanceM: 1200,
    };

    const splits = kmSplits(timeline);

    expect(splits).toHaveLength(2);
    expect(splits[1].km).toBe(2);
    expect(splits[1].distanceM).toBe(200);
    expect(splits[1].partial).toBe(true);
  });

  test('no distance means no splits', () => {
    expect(kmSplits({ samples: [], durationSeconds: 0, distanceM: 0 })).toEqual([]);
  });
});

describe('kmMarks', () => {
  /*
    The moment each whole km was reached, so a session restored after the app
    was killed measures its next km split from the right place.
  */
  it('marks each whole km at the moment the route first reached it', () => {
    const timeline = {
      samples: [
        { seconds: 0, metres: 0, segment: 0 },
        { seconds: 400, metres: 1200, segment: 0 },
        { seconds: 800, metres: 2100, segment: 0 },
      ],
      durationSeconds: 900,
      distanceM: 2100,
    };
    const marks = kmMarks(timeline);
    expect(marks.map((mark) => mark.metres)).toEqual([1000, 2000]);
    expect(marks[0].seconds).toBeCloseTo(333.33, 1);
    expect(marks[1].seconds).toBeCloseTo(400 + (800 / 900) * 400, 5);
  });

  it('marks nothing short of a km, or on an empty route', () => {
    expect(kmMarks({ samples: [], durationSeconds: 0, distanceM: 0 })).toEqual([]);
    expect(kmMarks({
      samples: [{ seconds: 0, metres: 0, segment: 0 }, { seconds: 100, metres: 400, segment: 0 }],
      durationSeconds: 100,
      distanceM: 400,
    })).toEqual([]);
  });
});
