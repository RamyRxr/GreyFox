/**
 * Display formatting. Pure functions — no React, no store, no database.
 *
 * Storage is canonical: kilograms, metres, seconds. Nothing here changes what
 * is stored; it only decides how a stored value is read out. The app is
 * metric-only, so there is no unit branching.
 */

/**
 * A number with its decimal only when it has one — `7`, not `7.0`.
 *
 * Was written out three times under the name `round`, in two charts and a
 * delta chip, which is two copies too many for four characters of logic and
 * one of the three rounded first for no reason anyone recorded.
 */
export function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * A figure on a chart's y-axis: `20`, `2.5`, `1.2k`.
 *
 * No unit — it is named once, in the section heading — and short, because the
 * gutter it sits in is narrow: thousands become `k`, and a whole tick never
 * reads `20.0`, even when floating point leaves it a hair off whole.
 *
 * Was written twice, in the trend charts and the set chart, and the two had
 * drifted: one shortened thousands, the other dropped the stray `.0`.
 */
export function formatAxisTick(value: number): string {
  if (value >= 1000) return `${Math.round(value / 100) / 10}k`;
  return String(Number(value.toFixed(1)));
}

/**
 * One decimal place, as a number: `82.3 + 0.1` is `82.4`, not the
 * `82.39999999999999` binary floating point produces.
 *
 * The precision figures in the app are read at — a kitchen scale's tenth of a
 * gram, a plate's tenth of a kilogram. It was written out nine times, three of
 * them under this same name.
 */
export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * A number for reading, with thousands separated: `16,800`, `1,234.5`.
 *
 * With `decimals`, exactly that many (`7.0` for `decimals` 1). Without, as
 * many as the value has, up to three — a goal typed as `2.25` reads `2.25`, a
 * whole number reads whole.
 *
 * **One format, built by hand, for every count in the app.** It used to be
 * three: `toLocaleString()` in ten places, which follows the phone's
 * language — `16,800` on one phone, `16 800` on another, and whatever the
 * test runner's locale is in a test — and a bare `${n}` in the rest, so one
 * day's calories read `2450 kcal` on Today and `2,450 kcal` on Graphs. The
 * app's language decides the separators, never the phone's region: English
 * by default, French with `FRENCH_NUMBERS` — see `NumberStyle`.
 */
export function formatCount(
  value: number,
  decimals?: number,
  style: NumberStyle = ENGLISH_NUMBERS,
): string {
  if (!Number.isFinite(value)) {
    return decimals ? (0).toFixed(decimals).replace('.', style.decimal) : '0';
  }
  let digits = Math.abs(value).toFixed(decimals ?? 3);
  if (decimals === undefined) digits = digits.replace(/\.?0+$/, '');
  const [whole, fraction] = digits.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, style.group);
  // A value that rounds to zero is not negative: no "-0".
  const sign = value < 0 && Number(digits) !== 0 ? '-' : '';
  return `${sign}${grouped}${fraction ? `${style.decimal}${fraction}` : ''}`;
}

/**
 * How a language writes a number: what separates the thousands, and what
 * comes before the decimals.
 *
 * English writes `16,800` and `7.5`; French writes `16 800` and `7,5`, the
 * thousands kept apart by a narrow no-break space so a figure never breaks
 * across two lines. Passed in rather than read from the phone, for the reason
 * `formatCount` gives: the app's language decides, and a test can pin it.
 */
export interface NumberStyle {
  group: string;
  decimal: string;
}

export const ENGLISH_NUMBERS: NumberStyle = { group: ',', decimal: '.' };
export const FRENCH_NUMBERS: NumberStyle = { group: ' ', decimal: ',' };

/**
 * Weight, always kilograms.
 *
 * Large totals get thousands separators rather than being converted to tonnes:
 * sets are logged in kg, so reporting volume in anything else forces the reader
 * to do arithmetic to relate the total back to what they lifted.
 */
export function formatKg(kg: number): string {
  // One decimal at most, and none on a whole number: `82 kg`, `82.5 kg`.
  return `${formatCount(round1(kg))} kg`;
}

/** Metres in, kilometres out. */
export function formatKm(meters: number, decimals = 2): string {
  return `${(meters / 1000).toFixed(decimals)} km`;
}

/** Seconds -> `"HH:MM:SS"`, for a clock that is counting. */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

/**
 * Seconds -> `"45s"`, `"1m 30s"`, for a rest between sets.
 *
 * Separate from `formatDuration`, which rounds to whole minutes and so reports
 * a 90-second rest as "2 min" and a 45-second one as "1 min". Rest is the one
 * duration in the app where the seconds are the whole point — the difference
 * between 60 and 90 is the difference between two training styles.
 */
export function formatRest(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return seconds === 0 ? `${minutes}m` : `${minutes}m ${seconds}s`;
}

/**
 * Seconds -> `"45s"`, `"1m30s"`, `"2m"` — the tight form, for a stepper.
 *
 * Same figure as `formatRest`, without the space. A stepper sits between two
 * buttons in half a card, and it is read as one token you are nudging rather
 * than as a sentence — `1m 30s` there reads as two values, and it is the one
 * place where losing the space costs nothing and buys the room the buttons
 * need. Everywhere the rest is quoted in prose keeps `formatRest`.
 */
export function formatRestTight(totalSeconds: number): string {
  return formatRest(totalSeconds).replace(' ', '');
}

/**
 * Minutes -> `"45m"`, `"2h"`, `"2h 25m"` — time already spent, read at a
 * glance: nobody reads a training week in minutes. Only the parts that say
 * something are shown. A span still being dialled is `formatSpanHm`.
 */
export function formatMinutes(total: number): string {
  if (total < 60) return `${total}m`;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

/**
 * Minutes -> `"0h0m"`, `"1h30m"` — a planned span, always both parts.
 *
 * Both halves always shown, including the zeros. A planned duration is a
 * thing being dialled up and down, and a display that changes shape as it
 * crosses an hour — `50m` becoming `1h 0m` — makes the number jump under
 * the thumb that is pressing the button.
 */
export function formatSpanHm(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  return `${Math.floor(safe / 60)}h${safe % 60}m`;
}

/**
 * km/h -> `"9.1 km/h"`. Cardio speaks speed rather than pace: one number that
 * goes up when you go faster, which is the direction people read a figure in.
 */
export function formatSpeed(kmh: number): string {
  return `${(Number.isFinite(kmh) && kmh > 0 ? kmh : 0).toFixed(1)} km/h`;
}

/** kcal -> `"142 kcal"`. Whole numbers: a tenth of a calorie is not a thing anyone burns. */
export function formatKcal(kcal: number): string {
  return `${formatCount(Number.isFinite(kcal) && kcal > 0 ? kcal : 0, 0)} kcal`;
}

/**
 * An ISO instant -> `"07:41"`, in the phone's own time zone.
 *
 * Built by hand rather than with `toLocaleTimeString`, whose output differs
 * between JS engines and locales — Hermes on one phone and V8 in a test would
 * disagree about whether there is an "AM".
 */
export function formatTimeOfDay(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
}

/**
 * Minutes after midnight -> `"20:00"`, the 24-hour clock the rest of the app
 * reads times in. Wraps past midnight rather than printing `"24:15"`.
 */
export function formatMinuteOfDay(minutes: number): string {
  const day = 24 * 60;
  const safe = ((Math.round(minutes) % day) + day) % day;
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

/** Seconds -> `"32 min"`, for a duration being read rather than watched. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${minutes % 60} min`;
}

/**
 * Pace is always derived — duration divided by distance, computed on read.
 * Storing it would go stale the first time a session's distance was corrected,
 * and nothing would report the staleness.
 */
export function paceSecondsPerKm(durationSeconds: number, distanceM: number): number | null {
  if (distanceM <= 0 || durationSeconds <= 0) return null;
  return (durationSeconds / distanceM) * 1000;
}

export function formatPace(secondsPerKm: number | null, suffix = ''): string {
  if (secondsPerKm === null || !Number.isFinite(secondsPerKm) || secondsPerKm <= 0) {
    return '—';
  }
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = Math.round(secondsPerKm % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}${suffix}`;
}

/**
 * Typed number text with every minus sign taken out.
 *
 * **Nothing typed into this app can be negative.** Hours, kcal, grams, kg,
 * reps, kilometres and minutes are all amounts, and a negative one is not a
 * value — it is a slip of the key. Worse, it is one that looks like it worked:
 * a goal of −5 h reads as 5 h of the day *freed*, so the other goals can add
 * up past 24 and nothing complains.
 *
 * So a minus is not refused with a message; it is simply dropped, and "−5"
 * becomes the 5 it was almost certainly meant to be. Numeric fields run their
 * text through this as it is typed, so the box shows what will be saved, and
 * `parseNumber` runs it too, so the rule holds even for text that did not come
 * through a field.
 *
 * Both the ASCII hyphen-minus and U+2212, the typographic minus sign, which
 * some keyboards produce and which `Number` does not read as a sign at all.
 */
export function unsignedText(text: string): string {
  return text.replace(/[-\u2212]/g, '');
}

/**
 * Parses user input that may be blank, comma-decimalled, incomplete, or
 * nonsense. `null` means "not a number yet", which is not the same as zero.
 *
 * **Never negative.** A minus sign is dropped first — see `unsignedText` for
 * why no amount in this app can be below zero.
 *
 * **A trailing dot is treated as incomplete, not as the integer before it.**
 * `Number('5.')` is `5`, so without this rule the moment you type the dot the
 * field commits `5` and re-renders as `"5"` — the dot vanishes under the
 * cursor and the decimal cannot be typed at all. Returning `null` leaves the
 * caller's draft text alone until a real number arrives.
 *
 * This rule used to live in a private copy of this function inside the Today
 * screen, which meant an hours *value* and an hours *target* on that same
 * screen disagreed about what `5.` meant.
 */
export function parseNumber(text: string): number | null {
  const cleaned = unsignedText(text).replace(',', '.').trim();
  if (cleaned === '' || cleaned.endsWith('.')) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/**
 * A number from a form being submitted, rather than a field being typed in.
 *
 * The one difference from `parseNumber`: a trailing separator is complete.
 * While typing, "5." is on its way to "5.5" and must not commit; once Create
 * is pressed it can only mean 5. Everything else — blank is null, zero stays
 * zero, a minus sign is dropped — is `parseNumber`'s rule, deliberately.
 *
 * Both add dialogs used to parse by hand and pass `parsed && …` on, which
 * turned a target of 0 into no target at all.
 */
export function parseSubmittedNumber(text: string): number | null {
  return parseNumber(text.trim().replace(/[.,]$/, ''));
}

/**
 * One nutrition value as it reads on a card: `56 kcal`, `32g P`, `70g C`.
 *
 * Energy keeps its unit spelled out because "kcal" *is* the reading — there is
 * no ambiguity to resolve. Everything else is a bare number in grams or
 * millilitres, where the unit alone says nothing about which of four values
 * you are looking at, so the field's initial does the identifying and the
 * colour dot beside it confirms it.
 *
 * Lived inside `settings/foods-meals` until the day's logged meals needed to
 * read the same way. Two copies of this is two ways for the same meal to read
 * differently depending on which screen you are on.
 */
export function formatFieldValue(
  field: { name: string; unit: string },
  value: number,
): string {
  if (field.unit === 'kcal') return formatKcal(value);
  return `${formatCount(value, 0)}${field.unit} ${field.name.charAt(0).toUpperCase()}`;
}

/**
 * The word for a count: `plural(1, 'set')` is "set", `plural(3, 'set')` is
 * "sets". Pass the plural when it is not the word plus "s":
 * `plural(n, 'category', 'categories')`.
 *
 * The word alone, not the number with it, so a caller can put the number
 * wherever it goes — in the same string, or in a larger text beside it.
 *
 * It was a private helper of the run alerts while every other count in the
 * app wrote the ternary out by hand, and twenty-two of those forgot the
 * singular: "1 reps", "1 sets", "That backup holds … 1 meals".
 */
export function plural(count: number, word: string, pluralWord = `${word}s`): string {
  return count === 1 ? word : pluralWord;
}
