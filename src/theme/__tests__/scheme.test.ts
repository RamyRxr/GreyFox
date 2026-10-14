import { applyColorScheme, chart, colors, darkColors, lightColors } from '../tokens';

/**
 * The palette, and the two ways it goes wrong without saying so.
 *
 * **One: a colour read once.** `colors` is a binding `applyColorScheme`
 * reassigns, so anything that reads `colors.x` while its module is being
 * imported keeps the dark ramp for the life of the process. Four of these
 * were live at once — chart gridlines, a panel divider, the colour picker's
 * neutral row, and every pushed screen's content background — and not one
 * of them looked like a bug. They looked like colours, just the wrong ones.
 *
 * **Two: a ramp that drifts apart.** A token added to dark and forgotten in
 * light falls back to dark's value on a near-white page, where it is either
 * invisible or nearly black. Nothing type-checks that, because `Colors`
 * widens both ramps to `string`.
 *
 * Neither failure throws, and neither shows up in a screenshot of the mode
 * you happen to be testing in. That is what these are for.
 */

afterEach(() => applyColorScheme('dark'));

describe('the live palette', () => {
  test('swaps when the scheme does', () => {
    applyColorScheme('light');
    expect(colors.bg).toBe(lightColors.bg);

    applyColorScheme('dark');
    expect(colors.bg).toBe(darkColors.bg);
  });

  /*
    The regression this file exists for. `chart.grid` was a plain property
    evaluated while `tokens.ts` was being imported, so it held dark's
    `neutral800` for good and every chart on Graphs drew near-black rules
    across a near-white card.
  */
  test('reaches chart.grid, which is read through a getter', () => {
    applyColorScheme('light');
    expect(chart.grid).toBe(lightColors.neutral800);

    applyColorScheme('dark');
    expect(chart.grid).toBe(darkColors.neutral800);
  });
});

describe('the two ramps', () => {
  test('carry exactly the same tokens', () => {
    expect(Object.keys(lightColors).sort()).toEqual(Object.keys(darkColors).sort());
  });

  test('give every token a real value in both', () => {
    for (const key of Object.keys(darkColors)) {
      expect(typeof lightColors[key as keyof typeof lightColors]).toBe('string');
      expect(lightColors[key as keyof typeof lightColors]).not.toBe('');
    }
  });
});

/* ------------------------------------------------------------- legibility */

/** sRGB relative luminance, per WCAG 2.1. */
function luminance(rgb: readonly number[]): number {
  const [r, g, b] = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** `#rrggbb` or `rgba(r,g,b,a)` — the two forms the ramps are written in. */
function parse(colour: string): { rgb: number[]; alpha: number } {
  if (colour.startsWith('#')) {
    return {
      rgb: [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)),
      alpha: 1,
    };
  }
  const parts = colour.slice(colour.indexOf('(') + 1, -1).split(',').map(Number);
  return { rgb: parts.slice(0, 3), alpha: parts.length > 3 ? parts[3] : 1 };
}

/**
 * Contrast of a foreground over an opaque ground.
 *
 * The light ramp's text tokens are translucent navy, so the foreground has to
 * be composited onto the ground before it is measured — taking the ratio of
 * the raw `rgba` would score every one of them against black.
 */
function contrast(foreground: string, ground: string): number {
  const back = parse(ground);
  const front = parse(foreground);
  const mixed = front.alpha < 1
    ? front.rgb.map((channel, at) => channel * front.alpha + back.rgb[at] * (1 - front.alpha))
    : front.rgb;

  const a = luminance(mixed);
  const b = luminance(back.rgb);
  const [high, low] = a > b ? [a, b] : [b, a];
  return (high + 0.05) / (low + 0.05);
}

/** CIE L*, which is what says whether two near-white blocks look different. */
function lightness(colour: string, ground: string): number {
  const back = parse(ground);
  const front = parse(colour);
  const mixed = front.alpha < 1
    ? front.rgb.map((channel, at) => channel * front.alpha + back.rgb[at] * (1 - front.alpha))
    : front.rgb;
  const y = luminance(mixed);
  return y <= 216 / 24389 ? y * (24389 / 27) : 116 * Math.cbrt(y) - 16;
}

const RAMPS = [['dark', darkColors], ['light', lightColors]] as const;

/** Every token a style uses as `color:` — the colours the app writes words in. */
const TEXT_TOKENS = [
  'text', 'textSecondary', 'textMuted', 'textFaint', 'accent', 'gold', 'warm', 'today',
] as const;
/** Every ground text sits on: the page, a card, a recessed cell, and a window. */
const TEXT_GROUNDS = ['bg', 'surface', 'inset', 'raised'] as const;

describe('tokens that have to stay readable', () => {
  /*
    WCAG's 4.5:1 for normal-size text, for every word-colour on every ground,
    in both schemes.

    This used to hold only `textFaint`, and only to 3:1 — chosen because that
    is what the dark ramp gave (3.63:1 on a card), so the bar fitted the
    colour rather than the reader. Measured properly it was failing far more
    widely: `textFaint` on every dark ground, `textMuted` and `today` on a
    dark window, light `accent` and `gold` on `inset`, and light `today` —
    the fill azure, drawn as the day number — at 2.0:1. Each was moved only
    as far as clearing this takes (2026-10-14).

    The *Fill* tokens are left out on purpose: they are for shapes, and
    `onAccent` is checked against the fill it sits on instead.
  */
  test.each(RAMPS)('%s: every text colour clears 4.5:1 on every ground', (_name, ramp) => {
    // Collected rather than asserted one by one, so a failure names every pair at once.
    const failing = TEXT_TOKENS.flatMap((token) => TEXT_GROUNDS
      .map((ground) => ({ token, ground, ratio: contrast(ramp[token], ramp[ground]) }))
      .filter(({ ratio }) => ratio < 4.5)
      .map(({ token: name, ground, ratio }) => `${name} on ${ground}: ${ratio.toFixed(2)}:1`));
    expect(failing).toEqual([]);
  });

  test.each(RAMPS)('%s: text on an accent fill clears 4.5:1', (_name, ramp) => {
    expect(contrast(ramp.onAccent, ramp.accentFill)).toBeGreaterThanOrEqual(4.5);
  });

  test.each(RAMPS)('%s: textMuted is louder than textFaint', (_name, ramp) => {
    expect(contrast(ramp.textMuted, ramp.surface))
      .toBeGreaterThan(contrast(ramp.textFaint, ramp.surface));
  });

  /*
    `divider` is the app's "this is a container" line — cards, the back
    button, windows, sheets, and now the empty muscle-group tile, which had
    been relying on a fill five points of L* off the page and read as loose
    text. An edge only works if it is visibly darker or lighter than what it
    sits on; contrast ratio is the wrong measure for that at the light end of
    a ramp, so this is L*.
  */
  test.each(RAMPS)('%s: divider draws a visible edge on page and inset', (_name, ramp) => {
    expect(Math.abs(lightness(ramp.divider, ramp.bg) - lightness(ramp.bg, ramp.bg)))
      .toBeGreaterThanOrEqual(10);
    expect(Math.abs(lightness(ramp.divider, ramp.inset) - lightness(ramp.inset, ramp.inset)))
      .toBeGreaterThanOrEqual(10);
  });
});
