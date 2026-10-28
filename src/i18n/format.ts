import {
  FRENCH_NUMBERS, formatAxisTick, formatCount, formatDuration, formatKcal, formatKg, formatKm,
  formatMinutes, formatNumber, formatPace, formatRest, formatRestTight, formatSpanHm, formatSpeed,
  round1,
} from '@/lib';

/**
 * Numbers with their units, as each language writes them.
 *
 * English is exactly what the app always wrote: the same functions in
 * `lib/format.ts`. French changes two things — a comma before decimals and a
 * narrow space between thousands (`7,5 kg`, `16 800 kcal`), and time written
 * the French way (`2 h 25`, `1 min 30 s` rather than `2h 25m`, `1m 30s`).
 *
 * Clocks (`01:02:15`), times of day (`20:00`) and pace (`5:30`) read the same
 * in both, so they are not here — call `lib/format.ts` for those.
 */
export interface Formats {
  /** `16,800` · `16 800`. */
  count: (value: number, decimals?: number) => string;
  /** `7` or `7.5` · `7,5` — one decimal at most. */
  number: (value: number) => string;
  /** A chart's axis figure: `2.5`, `1.2k` · `2,5`, `1,2k`. */
  axisTick: (value: number) => string;
  /** `82.5 kg` · `82,5 kg`. */
  kg: (kg: number) => string;
  /** Metres in: `5.20 km` · `5,20 km`. */
  km: (meters: number, decimals?: number) => string;
  /** `9.1 km/h` · `9,1 km/h`. */
  speed: (kmh: number) => string;
  /** `2,450 kcal` · `2 450 kcal`. */
  kcal: (kcal: number) => string;
  /** Rest between sets: `45s`, `1m 30s` · `45 s`, `1 min 30 s`. */
  rest: (seconds: number) => string;
  /** The same, for a narrow space: `1m30s` · `1 min 30`. */
  restTight: (seconds: number) => string;
  /** Minutes in: `45m`, `2h 25m` · `45 min`, `2 h 25`. */
  minutes: (total: number) => string;
  /** Minutes in, compact: `2h25m` · `2 h 25`. */
  spanHm: (totalMinutes: number) => string;
  /** Seconds in: `25 min`, `1 h 5 min` — the same in both. */
  duration: (seconds: number) => string;
  /** Seconds per km in: `5:30`, `5:30 /km` — the same in both. */
  pace: (secondsPerKm: number | null, suffix?: string) => string;
}

export const ENGLISH_FORMATS: Formats = {
  count: (value, decimals) => formatCount(value, decimals),
  number: formatNumber,
  axisTick: formatAxisTick,
  kg: formatKg,
  km: formatKm,
  speed: formatSpeed,
  kcal: formatKcal,
  rest: formatRest,
  restTight: formatRestTight,
  minutes: formatMinutes,
  spanHm: formatSpanHm,
  duration: formatDuration,
  pace: formatPace,
};

/** The English output with its decimal point turned into a comma. */
const comma = (text: string) => text.replace('.', ',');

function frRest(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe < 60) return `${safe} s`;
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
}

function frMinutes(total: number): string {
  const safe = Math.max(0, Math.round(total));
  if (safe < 60) return `${safe} min`;
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${String(minutes).padStart(2, '0')}`;
}

export const FRENCH_FORMATS: Formats = {
  count: (value, decimals) => formatCount(value, decimals, FRENCH_NUMBERS),
  number: (value) => comma(formatNumber(value)),
  axisTick: (value) => comma(formatAxisTick(value)),
  kg: (kg) => `${formatCount(round1(kg), undefined, FRENCH_NUMBERS)} kg`,
  km: (meters, decimals) => comma(formatKm(meters, decimals)),
  speed: (kmh) => comma(formatSpeed(kmh)),
  kcal: (kcal) => `${formatCount(Number.isFinite(kcal) && kcal > 0 ? kcal : 0, 0, FRENCH_NUMBERS)} kcal`,
  rest: frRest,
  restTight: (seconds) => {
    const safe = Math.max(0, Math.round(seconds));
    if (safe < 60) return `${safe} s`;
    const rest = safe % 60;
    return rest === 0 ? `${Math.floor(safe / 60)} min` : `${Math.floor(safe / 60)} min ${rest}`;
  },
  minutes: frMinutes,
  spanHm: frMinutes,
  duration: formatDuration,
  pace: formatPace,
};
