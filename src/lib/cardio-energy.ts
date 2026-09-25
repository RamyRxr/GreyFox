import type { CardioKind } from '@/types';

/**
 * Calories burned during cardio, from a MET (Metabolic Equivalent of Task)
 * model — the same model behind every fitness watch's calorie estimate.
 *
 * `1 MET` is defined as `1 kcal per kg of body weight per hour` — the energy
 * cost of sitting quietly. Everything else is a multiple of that: a MET of
 * 9.3 burns 9.3x the resting rate. Once a MET is known for an activity and a
 * speed, calories fall straight out of `kcal = MET x weightKg x hours`.
 *
 * ## Where the MET numbers come from
 *
 * The anchors below are band midpoints from the **2024 Adult Compendium of
 * Physical Activities** (Herrmann et al. 2024, pacompendium.com) — the
 * standard reference exercise physiologists use, and the same one Garmin,
 * Apple and Fitbit's public methodology papers cite. It publishes MET values
 * for *speed bands* ("11–11.9 mph"), not exact speeds, so each anchor here is
 * the midpoint of one band paired with its published MET — for example code
 * `12050` covers 6.0–6.3 mph at 9.3 MET, so the anchor is `(6.15 mph, 9.3)`.
 *
 * Between anchors there is no published number, so this model interpolates
 * linearly — a straight line is the simplest curve that doesn't invent
 * structure the source data doesn't have. Every curve is anchored at
 * `(0, STANDING_MET)` so that near-zero speed (GPS jitter while stopped at a
 * light, say) never scores as if it were brisk movement, and every curve
 * holds flat above its top anchor rather than extrapolating a line past the
 * last measured point.
 *
 * ## Trail terrain (Pandolf / Soule & Goldman)
 *
 * Off-road effort is modelled as running effort scaled by a terrain
 * coefficient, following Pandolf et al. (1977), which applies the Soule &
 * Goldman (1972, *J Appl Physiol* 32(5):706-708) terrain factor `eta` to the
 * *speed and grade terms* of the metabolic equation and not to the standing
 * baseline — walking in place on sand costs barely more than walking in
 * place on pavement; it is covering ground on sand that costs more. Their
 * published coefficients: blacktop 1.0, dirt road 1.1, light brush 1.2,
 * heavy brush 1.5, swampy bog 1.8, loose sand 2.1. `TRAIL_TERRAIN_FACTOR`
 * uses 1.2 — a mixed trail, between a dirt road and heavy brush, which is a
 * more realistic default than either paved-flat or bog-flat.
 *
 * ## Grade (ACSM metabolic equations)
 *
 * The American College of Sports Medicine's walking and running VO2
 * equations both split into a flat-speed term and a grade term:
 *
 * - walking: `VO2 = 0.1*S + 1.8*S*G + 3.5`
 * - running: `VO2 = 0.2*S + 0.9*S*G + 3.5`
 *
 * where `S` is speed in metres/minute and `G` is grade as a fraction. This
 * model already gets the flat-speed term from the Compendium curves above, so
 * only the grade term is added, converted from VO2 (mL/kg/min) to MET by
 * dividing by 3.5 (the definition of one MET). Downhill grade is not a
 * negative cost in either published equation, so it is clamped to flat rather
 * than credited.
 */

/** The four activities this model has a curve for, in the order the UI lists them. */
export const CARDIO_KINDS: readonly CardioKind[] = ['walking', 'running', 'trail', 'cycling'];

/**
 * Used only when the person has never logged a body weight on or before the
 * session date. An average adult weight is a far better guess than zero —
 * zero would silently erase every calorie estimate rather than merely
 * approximating it.
 */
export const DEFAULT_BODY_WEIGHT_KG = 70;

/**
 * Compendium code 07040, "standing quietly (in queue, shopping, etc.)".
 * The floor every curve starts from, and what near-zero speed reports as.
 */
export const STANDING_MET = 1.3;

/**
 * Soule & Goldman's terrain coefficient for a mixed trail — see the module
 * doc comment above for the full table this sits inside.
 */
export const TRAIL_TERRAIN_FACTOR = 1.2;

/**
 * One stretch of a session with a roughly constant effort — a minute bucket
 * of a recorded track, or a hand-entered manual session treated as one
 * segment end to end.
 */
export interface EnergySegment {
  seconds: number;
  metres: number;
  /** Rise/run fraction, uphill positive. Omitted or 0 means flat ground. */
  grade?: number;
}

/** One mile per hour, in km/h — the unit every Compendium anchor is published in. */
const MPH_TO_KMH = 1.609344;
const mphToKmh = (mph: number): number => mph * MPH_TO_KMH;

/** A speed/MET anchor, in km/h once converted from the source's mph. */
type Anchor = readonly [speedKmh: number, met: number];

/** No grade term published for a slope steeper than this — treat it as this steep. */
const MAX_GRADE = 0.3;

/** Metres per minute per km/h — how the ACSM grade term wants its speed expressed. */
const METRES_PER_MINUTE_PER_KMH = 1000 / 60;

/** VO2 (mL/kg/min) per MET, by definition. */
const VO2_PER_MET = 3.5;

/**
 * 2024 Compendium walking bands 17151-17230, band midpoints in mph.
 * "<2.0 mph" has no lower bound to take a midpoint of, so it uses the band's
 * own upper edge less half of a typical band width, landing on 1.5 mph.
 */
const WALK_ANCHORS_MPH: readonly Anchor[] = [
  [1.5, 2.3],
  [2.2, 2.8],
  [2.5, 3.0],
  [3.1, 3.8],
  [3.7, 4.8],
  [4.2, 5.5],
  [4.7, 7.0],
];

/** 2024 Compendium running codes 12028-12135. */
const RUN_ANCHORS_MPH: readonly Anchor[] = [
  [4.1, 6.5],
  [4.55, 7.8],
  [5.1, 8.5],
  [5.65, 9.0],
  [6.15, 9.3],
  [6.7, 10.5],
  [7, 11.0],
  [7.5, 11.8],
  [8, 12.0],
  [8.6, 12.5],
  [9, 13.0],
  [9.45, 14.8],
  [10, 14.8],
  [11, 16.8],
  [12, 18.5],
  [13, 19.8],
  [14, 23.0],
];

/**
 * 2024 Compendium cycling codes 01018-01060. ">20 mph" has no upper bound, so
 * its anchor sits at 20 mph itself and the curve holds flat above it — the
 * same "don't extrapolate past the last real measurement" rule every curve
 * follows.
 */
const CYCLE_ANCHORS_MPH: readonly Anchor[] = [
  [5.5, 3.5],
  [9.4, 5.8],
  [10.95, 6.8],
  [12.95, 8.0],
  [14.95, 10.0],
  [17.5, 12.0],
  [20, 16.8],
];

/**
 * Converts a table of (mph, MET) anchors into (km/h, MET), with `(0,
 * STANDING_MET)` prepended so every curve starts from the same floor.
 */
function buildCurve(anchorsMph: readonly Anchor[]): readonly Anchor[] {
  return [
    [0, STANDING_MET],
    ...anchorsMph.map(([mph, met]): Anchor => [mphToKmh(mph), met]),
  ];
}

const WALK_CURVE_KMH = buildCurve(WALK_ANCHORS_MPH);
const RUN_CURVE_KMH = buildCurve(RUN_ANCHORS_MPH);
const CYCLE_CURVE_KMH = buildCurve(CYCLE_ANCHORS_MPH);

const WALK_TOP_KMH = WALK_CURVE_KMH[WALK_CURVE_KMH.length - 1][0];
const WALK_TOP_MET = WALK_CURVE_KMH[WALK_CURVE_KMH.length - 1][1];
const RUN_FIRST_ANCHOR_KMH = RUN_CURVE_KMH[1][0];

/**
 * Piecewise-linear interpolation through a curve's anchors — flat below the
 * first anchor (which is always `(0, STANDING_MET)`, so this only fires for
 * a speed of exactly 0) and flat above the last, since a straight line
 * extrapolated past the last real measurement is a guess this model doesn't
 * make.
 */
function curveValue(curve: readonly Anchor[], speedKmh: number): number {
  const first = curve[0];
  if (speedKmh <= first[0]) return first[1];

  const last = curve[curve.length - 1];
  if (speedKmh >= last[0]) return last[1];

  for (let i = 0; i < curve.length - 1; i += 1) {
    const [x0, y0] = curve[i];
    const [x1, y1] = curve[i + 1];
    if (speedKmh <= x1) {
      const fraction = (speedKmh - x0) / (x1 - x0);
      return y0 + fraction * (y1 - y0);
    }
  }

  return last[1];
}

/** Which ACSM grade coefficient applies — see the module doc comment. */
type Gait = 'walking' | 'running';

interface GaitMet {
  met: number;
  gait: Gait;
}

/**
 * Below the walking curve's top anchor, walking effort. Above it, this model
 * treats the activity as running mechanics — the Compendium simply has
 * nothing published for a 10 km/h "walk", because nobody walks that fast; it
 * is a jog. `max` rather than an unconditional switch, so the transition can
 * never *drop* the estimate at the boundary.
 */
function walkingMet(speedKmh: number): GaitMet {
  if (speedKmh <= WALK_TOP_KMH) {
    return { met: curveValue(WALK_CURVE_KMH, speedKmh), gait: 'walking' };
  }

  const runMet = curveValue(RUN_CURVE_KMH, speedKmh);
  return runMet >= WALK_TOP_MET
    ? { met: runMet, gait: 'running' }
    : { met: WALK_TOP_MET, gait: 'walking' };
}

/**
 * Below the run curve's first anchor, a "runner" at that speed is walking —
 * the walking curve is the honest answer. From the first anchor up, the
 * running curve.
 */
function runningMet(speedKmh: number): GaitMet {
  if (speedKmh < RUN_FIRST_ANCHOR_KMH) {
    return { met: curveValue(WALK_CURVE_KMH, speedKmh), gait: 'walking' };
  }
  return { met: curveValue(RUN_CURVE_KMH, speedKmh), gait: 'running' };
}

function toFiniteNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** Uphill only, per the ACSM equations; clamped so an unrealistic slope can't dominate the estimate. */
function clampGrade(grade: number): number {
  if (!Number.isFinite(grade) || grade <= 0) return 0;
  return Math.min(grade, MAX_GRADE);
}

/**
 * The ACSM grade term, converted from VO2 to MET. Zero for flat ground,
 * downhill, or standing still — climbing costs nothing if there is no
 * distance being covered to climb over.
 */
function gradeTerm(gait: Gait, speedKmh: number, grade: number): number {
  if (grade <= 0 || speedKmh <= 0) return 0;

  const speedMetresPerMinute = speedKmh * METRES_PER_MINUTE_PER_KMH;
  const coefficient = gait === 'running' ? 0.9 : 1.8;
  return (coefficient * speedMetresPerMinute * grade) / VO2_PER_MET;
}

/**
 * MET for one kind of cardio at one speed (and, uphill, one grade).
 *
 * Guards non-finite and negative speed/grade to zero/flat rather than
 * propagating `NaN` — a GPS glitch computing an implied speed of
 * `Infinity` must not poison a whole session's calorie total.
 */
export function metFor(kind: CardioKind, speedKmh: number, grade = 0): number {
  const safeSpeed = toFiniteNonNegative(speedKmh);
  const safeGrade = clampGrade(grade);

  if (kind === 'cycling') {
    // No published grade equation for cycling in this model — see the module doc comment.
    return curveValue(CYCLE_CURVE_KMH, safeSpeed);
  }

  if (kind === 'walking') {
    const { met, gait } = walkingMet(safeSpeed);
    return met + gradeTerm(gait, safeSpeed, safeGrade);
  }

  if (kind === 'running') {
    const { met, gait } = runningMet(safeSpeed);
    return met + gradeTerm(gait, safeSpeed, safeGrade);
  }

  // 'trail' — running effort, scaled by the terrain factor above standing (Pandolf 1977).
  const { met: runningMetValue, gait } = runningMet(safeSpeed);
  const base = STANDING_MET + TRAIL_TERRAIN_FACTOR * (runningMetValue - STANDING_MET);
  const climb = TRAIL_TERRAIN_FACTOR * gradeTerm(gait, safeSpeed, safeGrade);
  return base + climb;
}

/** The implied speed of a segment, in km/h. Zero duration has no speed to imply. */
function segmentSpeedKmh(seconds: number, metres: number): number {
  if (seconds <= 0) return 0;
  return (metres / seconds) * 3.6;
}

/**
 * Calories for one segment, unrounded. The building block both `totalKcal`
 * (a whole session) and every chart that shows calories accumulating over
 * time are built from.
 */
export function segmentKcal(kind: CardioKind, weightKg: number, segment: EnergySegment): number {
  const safeSeconds = toFiniteNonNegative(segment.seconds);
  if (safeSeconds <= 0) return 0;

  const safeWeight = toFiniteNonNegative(weightKg);
  const safeMetres = toFiniteNonNegative(segment.metres);
  const speedKmh = segmentSpeedKmh(safeSeconds, safeMetres);
  const met = metFor(kind, speedKmh, segment.grade ?? 0);
  const hours = safeSeconds / 3600;

  return met * safeWeight * hours;
}

/** The unrounded calorie total for a whole session, summed segment by segment. */
export function totalKcal(
  kind: CardioKind,
  weightKg: number,
  segments: readonly EnergySegment[],
): number {
  return segments.reduce((total, segment) => total + segmentKcal(kind, weightKg, segment), 0);
}

/**
 * The calorie figure actually shown and stored — `totalKcal` rounded to a
 * whole calorie, because no one needs "the run burned 412.7 kcal".
 */
export function sessionCalories(
  kind: CardioKind,
  weightKg: number,
  segments: readonly EnergySegment[],
): number {
  return Math.round(totalKcal(kind, weightKg, segments));
}
