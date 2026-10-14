/**
 * Design tokens.
 *
 * Nothing else in the app should contain a raw hex code, a magic padding
 * number, or a font size — if a screen needs one, it belongs here first.
 * That rule is what made the palette swap below a one-file change.
 *
 * The values are the dark ramp from [`docs/theming.md`](../../docs/theming.md),
 * which also holds the light pair and the reasoning. **Phase 1 of that plan —
 * dark only — is what is in here.** Light mode is Phase 2 and needs a
 * provider, because the 109 module-scope `StyleSheet.create` blocks in this
 * app are evaluated once at import and cannot follow a theme that changes at
 * runtime. Until that lands, this file is the only theme there is.
 */

/**
 * Four elevation steps, darkest to lightest as they come *forward*:
 *
 *   inset     cells and inputs pressed back into a card
 *   bg        the page behind everything
 *   surface   cards, panels, the tab bar
 *   raised    sheets, windows and menus over a card
 *
 * `inset` is darker than `bg` on purpose — on a near-black ground you cannot
 * recess something by making it darker than the page unless the page itself
 * has somewhere to go. Lift comes from the top edge and a shadow rather than
 * from a border: at this darkness a border reads as a box, a shadow as depth.
 */
const darkPalette = {
  bg: '#0b0d14',
  inset: '#070911',
  surface: '#181d29',
  raised: '#252c3e',

  /**
   * The empty part of the 24-hour split bar — a soft groove, a few steps below
   * the card it sits on.
   *
   * Its own token because it is the one track that has to stay quiet. It
   * borrowed `inset` until the dark swap made `inset` near-black: the bar then
   * read as a hole with colour sitting in it, rather than as one bar. This
   * keeps the step the bar had before the swap — six or seven below the card
   * — measured against the card it sits on now.
   */
  barTrack: '#121722',

  /*
    Neutral ramp — higher number is darker, matching the prototype's usage.
    The semantic names below are what components should use; these are here
    because a handful of places need a step between two of them.

    500 and 600 are `textMuted` and `textFaint`, and both were lifted on
    2026-10-14 (from #828ca3 and #6b7589). Small text needs 4.5:1, and they
    gave 4.13:1 and 3.00:1 on a window — `textFaint` failed on every ground,
    3.63:1 even on a card. Each moved toward the heading colour only as far as
    clearing 4.5:1 on all four grounds takes, so the ramp keeps its hue and
    its order; the theme tests hold the line.
  */
  neutral200: '#e8ebf2',
  neutral300: '#c3cad8',
  neutral400: '#a6afc2',
  neutral500: '#99a2b5',
  neutral600: '#8c95a5',
  neutral700: '#464f63',
  neutral800: '#2b3242',

  accent: '#9384f7',
  accentBright: '#b3a8fa',
  accentMuted: 'rgba(147,132,247,0.16)',

  /**
   * The accent as a **large fill** rather than as text or a line.
   *
   * Equal to `accent` in dark, and that is not an oversight — it is the token
   * light mode needs. There, `#006199` is the only azure readable as a word
   * and `#00a1f1` the only one right as a 40px disc, and the two are not
   * interchangeable. Naming the job now means Phase 2 changes a value rather
   * than hunting for every filled shape.
   */
  accentFill: '#9384f7',

  /**
   * A deeper accent, for a gradient that has to fade into the page.
   *
   * Distinct from `accentFill`: that is the accent at full strength on a
   * surface, this is the end of a gradient where the same hue has to sit
   * *behind* content without lifting it. The chart fills use it.
   */
  accentDeep: '#6b5cd6',

  /**
   * A second accent, for achievement only.
   *
   * Purple was doing every job at once — progress, selection, buttons, the
   * streak flame. Splitting achievement out means the two read as separate
   * systems: purple is "active / in progress", gold is "you did a thing".
   */
  gold: '#e3b55f',
  goldBright: '#f0cd8b',
  goldMuted: 'rgba(227,181,95,0.14)',

  /**
   * "This is the current day."
   *
   * A third meaning needed a third colour: purple is active/selected and gold
   * is achieved, so neither could also mean "today" without carrying two jobs.
   * It is the blue of data-palette slot 1, which is the one reserved colour
   * allowed to be a hue from that set — nothing plots "today" as a series.
   *
   * **Two tokens, like `accent` and `accentFill`.** `today` is for what has to
   * be read — the day number, the ring, the "back to today" label and arrow —
   * and is slot 1 lifted to clear 4.5:1 on every ground (slot 1 itself is
   * 3.83:1 on a window). `todayFill` is slot 1 unchanged, for a filled bar,
   * where contrast with text is not the question.
   */
  today: '#5397e8',
  todayFill: '#3987e5',

  /** A wash for the selected day, light enough to keep the number legible. */
  selectedWash: 'rgba(255,255,255,0.13)',

  /** Regression, and the destructive action colour. */
  warm: '#f2657e',

  /**
   * The shadow inside a pressable card's bottom edge.
   *
   * **Much weaker than the light ramp's, and that is not timidity.** At 0.55
   * it took `surface` down to `#0b0d12` — within 0.1 of L* of the page
   * itself — so the bottom of every card dissolved into the background
   * instead of gaining thickness. On a near-black page there is nowhere
   * darker for a shadow to go, which is the whole reason `innerSheen` below
   * does most of the work here.
   *
   * 0.22 leaves the edge 4 points of L* clear of the page, which keeps the
   * card's boundary while still reading as a lip.
   */
  innerShadow: 'rgba(0,0,0,0.22)',

  /**
   * The light caught along a pressable card's top inside edge.
   *
   * **Depth on a dark UI is made of light, not shadow**, and this file
   * already says so once: `edgeHighlight` is white on dark and *black* on
   * light, because a lit top edge on a pale surface is invisible. The same
   * inversion applies at this scale — so on dark the sheen carries the
   * treatment and the shadow supports it, and on light the two swap over.
   *
   * White at 0.07 lands the top lip at about `raised`, which is the tone this
   * app already uses for a surface lifted above a card. Over a 6px blur that
   * reads as a lit curve rather than as a second colour.
   */
  innerSheen: 'rgba(255,255,255,0.07)',
} as const;

export const darkColors = Object.freeze({
  ...darkPalette,

  // Semantic names. Prefer these in components — they survive a palette change.
  text: darkPalette.neutral200,
  textSecondary: darkPalette.neutral400,
  textMuted: darkPalette.neutral500,
  textFaint: darkPalette.neutral600,
  divider: darkPalette.neutral800,

  /** Text and icons drawn on top of an accent-filled surface. */
  onAccent: darkPalette.bg,

  /**
   * A 1px lighter top edge on raised surfaces.
   *
   * Cards read as flat panels without it. This is the cheapest possible way to
   * suggest a light source above the screen, and it costs one border property
   * rather than a shadow that Android renders differently anyway.
   */
  edgeHighlight: 'rgba(255,255,255,0.05)',
} as const);

/**
 * Every colour token, widened to `string`.
 *
 * `darkColors` is `as const`, which makes each value its own literal type —
 * useful for catching a typo in the dark set, useless for a second palette,
 * because `#dee8ef` is then "not assignable to `#0b0d14`". The two ramps have
 * to agree on the *keys*, not the values.
 */
export type Colors = { [K in keyof typeof darkColors]: string };

/**
 * The light ramp, from `docs/theming.md`.
 *
 * **The two azures are not interchangeable and this is the easiest thing here
 * to get wrong.** `accentFill` (`#00a1f1`) is 2.3:1 against the ground — fine
 * as a 40px disc, unreadable as a word or a 2px line. Anything text-sized
 * takes `accent` (`#006199`). Anything filled takes `accentFill`, with
 * `#000031` on top of it, which is why `onAccent` differs from dark's.
 * `today` and `todayFill` are the same pair, for the same reason.
 *
 * The ground is `#dee8ef` rather than white on purpose: that is what makes an
 * `#e7fcff` card lift without a shadow doing all the work.
 *
 * **`inset` used to equal the ground, and that was wrong on device.** The
 * reasoning was that a recessed cell goes *down* toward the page, so on a card
 * it should land on the page's own colour — which is sound for a cell inside a
 * card and false everywhere else. Ninety-two styles use `inset` as a
 * background and a great many of them sit directly on the page, so they simply
 * vanished: a muscle group with no exercises was unstyled text, the period
 * switch showed only its selected segment, and every toggle in the app lost
 * its off state. It is now a real step below the ground, which reads as
 * recessed against both the page and a card.
 *
 * `edgeHighlight` is black at low alpha, not white. A lit top edge on a light
 * surface is invisible; what reads as depth here is a darker hairline.
 */
export const lightColors: Colors = Object.freeze({
  ...darkColors,

  bg: '#dee8ef',
  surface: '#e7fcff',
  inset: '#cbdae6',
  /* Light mode's split-bar track is what it has always been: the inset. */
  barTrack: '#cbdae6',
  /* A window over a card. Near-white already, so it lifts by going whiter. */
  raised: '#f4feff',

  neutral200: '#000031',
  neutral300: 'rgba(0,0,49,0.88)',
  neutral400: 'rgba(0,0,49,0.86)',
  neutral500: 'rgba(0,0,49,0.78)',
  neutral600: 'rgba(0,0,49,0.68)',
  neutral700: '#5c87a6',
  neutral800: '#7ba3c0',

  /*
    `accent` and `gold` were each a shade lighter before 2026-10-14 (#00679f,
    #8a5a00): as words on `inset` they gave 4.28:1 and 4.15:1, under the 4.5:1
    small text needs. Darkened toward the heading navy and black only as far
    as clearing it takes.
  */
  accent: '#006199',
  accentBright: '#0090d8',
  accentMuted: 'rgba(0,161,241,0.14)',
  accentFill: '#00a1f1',
  accentDeep: '#00a1f1',

  gold: '#805400',
  goldBright: '#a86e00',
  goldMuted: 'rgba(128,84,0,0.12)',

  /*
    `today` was the fill azure, and it was drawn as words: the day number in
    every week strip, the "back to today" label and its arrow, all at 2.0–2.8:1
    — the exact mistake the note above warns about for `accent`. Now the
    readable azure for those, and `todayFill` keeps the bright one for a bar.
  */
  today: '#005fa3',
  todayFill: '#00a1f1',
  selectedWash: 'rgba(0,0,49,0.10)',
  warm: '#b3003c',

  /*
    Navy at 0.13, not black.

    Every neutral in this ramp is tinted toward `#000031`, and a grey shadow
    among them reads as dirt. It lands a card's bottom edge at about `#c9dbe4`
    — within a point or two of `inset`, so the edge matches the colour this
    app already uses for "recessed" instead of introducing a new one.

    It stays where it is because it works: the edge sits 5 points of L* below
    the page, so it reads as a lip against a ground that is lighter than it.
    That is the luxury a light ramp has and a dark one does not.
  */
  innerShadow: 'rgba(0,0,49,0.13)',

  /*
    None, deliberately.

    The sheen is what gives a dark card its lit top edge; on a surface that is
    already `#e7fcff` there is no headroom to brighten into, so it would be
    invisible at best and a milky band at worst. Light mode's depth comes from
    the shadow above and from `edgeHighlight`, which is itself dark here.
  */
  innerSheen: 'transparent',

  text: '#000031',
  textSecondary: 'rgba(0,0,49,0.86)',
  /*
    Raised twice: 0.56/0.42, then 0.66/0.54, now 0.78/0.68.

    **The second round was measured against the wrong thing.** Those alphas
    clear WCAG comfortably — `textMuted` was 6.8:1 on a card and `textFaint`
    4.4:1 — and the icons still read as washed out on a real screen in
    daylight. Contrast ratio is a legibility floor, not a measure of how
    present a 12px glyph looks: at that size the eye is reading a few dozen
    pixels of stroke, and a translucent navy that passes as text is thin as a
    mark.
 
    So these are pitched by how they look rather than by the floor they
    clear, which is what dark mode's were pitched by too — its icons sit on a
    near-black ground at full-ish brightness and nobody has ever called them
    faint. The floor is still met by a wide margin; see the theme tests.
  */
  textMuted: 'rgba(0,0,49,0.78)',
  textFaint: 'rgba(0,0,49,0.68)',
  /*
    Darkened from #afcfe4, then again from #94b8d2.
 
    It draws a card's edge, a row separator and the ring round every nav
    button, and at the old value it was doing the first two and losing the
    third against a page that is itself pale.
  */
  divider: '#7ba3c0',

  /* On `accentFill`, which is the only accent large enough to sit text on. */
  onAccent: '#000031',

  edgeHighlight: 'rgba(0,0,49,0.06)',
});

/**
 * The colours in force right now.
 *
 * **Mutated in place rather than replaced, and that is the whole mechanism.**
 * Every `colors.x` written inside JSX is read on each render, so mutating
 * this object and re-rendering the tree updates all 1,325 of them with no
 * edit. A `StyleSheet.create` block is the opposite — evaluated once at
 * import — which is why those, and only those, move to `makeStyles`.
 *
 * Exported as a live binding so existing imports keep working unchanged. Do
 * not destructure it at module scope; that copies the values and freezes
 * them at whatever was in force when the file was first imported.
 */
export type ColorScheme = 'dark' | 'light';

/**
 * The colours in force right now.
 *
 * **Replaced on a scheme change, never mutated**, and the difference is not
 * stylistic. Reanimated serialises whatever a worklet closes over to the UI
 * thread; three components pass `colors` into `interpolateColor` inside
 * `useAnimatedStyle`. Writing to the object after that point makes Worklets
 * warn once per key — and the copy already on the UI thread keeps the old
 * palette, so those animations would interpolate to the wrong colour in
 * light mode and nothing would say so.
 *
 * Reassigning a `let` export is safe because module bindings are live: a
 * `colors.x` in JSX compiles to a read through the binding, so all 1,325 of
 * them see the new object on the next render, and a worklet re-captures it
 * because the scheme change re-renders everything below the provider.
 *
 * Both ramps are frozen, so a future `Object.assign` here fails loudly in
 * development instead of reintroducing this quietly.
 */
export let colors: Colors = darkColors;

/** Swaps the live palette. Called by `ThemeProvider`, nowhere else. */
export function applyColorScheme(scheme: ColorScheme): void {
  colors = scheme === 'light' ? lightColors : darkColors;
}

/**
 * The inner edges that make a pressable card feel like an object.
 *
 * **Two of them, at opposite edges, and each ramp decides which one leads.**
 * Light from above means the top inside lip catches it and the bottom inside
 * lip falls into shadow — together that reads as a surface with a thickness,
 * which is what separates a card you can press from a rectangle of colour.
 *
 * The first version had only the shadow, and it was right for light mode and
 * wrong for dark: on a near-black page a shadow has nowhere darker to go, so
 * the bottom edge simply matched the background and the card dissolved into
 * it. Hence the sheen, which does the work on dark exactly as `edgeHighlight`
 * does at 1px — and hence each ramp setting both colours, one of which is
 * usually close to nothing.
 *
 * Small numbers on purpose: at these blurs it is a suggestion of thickness,
 * and anything more becomes a vignette. A grid of vignettes is busier than
 * the data sitting on top of it.
 *
 * Needs the New Architecture, which Expo SDK 55 and up require anyway.
 * `boxShadow` is a no-op on the old one rather than an error, so a card would
 * simply look as it did before.
 */
export function innerEdge(ramp: Pick<Colors, 'innerShadow' | 'innerSheen'>) {
  return [
    { offsetX: 0, offsetY: 3, blurRadius: 6, color: ramp.innerSheen, inset: true },
    { offsetX: 0, offsetY: -2, blurRadius: 4, color: ramp.innerShadow, inset: true },
  ] as const;
}

/**
 * The eight-hue data palette, in a **fixed order**.
 *
 * Slot 1, then 2, then 3 — never a generated hue and never a cycle. The order
 * *is* the colourblind-safety mechanism: the set was validated adjacent-pair
 * by adjacent-pair, and shuffling it or inserting into the middle breaks the
 * guarantee. Measured against this ground and this card, worst adjacent ΔE is
 * 8.4 under protanopia and every hue clears 3:1 on a surface.
 *
 * This is the *other* colour system. Chrome colour means one of four things —
 * active, achieved, destructive, today. Colour here means identity and
 * nothing else, and the two never borrow from each other. See
 * `docs/theming.md` for why three earlier palettes failed by trying to be
 * both.
 */
export const dataPalette = [
  '#3987e5', // 1 · blue
  '#d95926', // 2 · orange
  '#199e70', // 3 · aqua
  '#c98500', // 4 · yellow
  '#d55181', // 5 · magenta
  '#008300', // 6 · green
  '#9085e9', // 7 · violet
  '#e66767', // 8 · red
] as const;

/**
 * The four Eisenhower quadrants, in the order they are read.
 *
 * Not from `dataPalette`, deliberately. These are four fixed meanings rather
 * than four series, and they want the traffic-light reading the data palette
 * is built to avoid — but pitched to this ground so the matrix does not
 * shout louder than everything around it.
 */
export const quadrantColors = {
  'urgent-important': '#e07a7a',
  'urgent-only': '#dd9a52',
  'important-only': '#cdb45c',
  neither: '#6fb98a',
} as const;

/**
 * What a newly created category, nutrition value or cardio type is assigned.
 *
 * The first five slots of `dataPalette`, in its order, so a category made
 * today and one made next year sit in the same system — and so a chart of
 * five categories is five colours that were checked against each other.
 *
 * **Changing this does not change anything already created.** A category's
 * colour is a column in the database, written when the row was. A palette
 * change is therefore two changes: this, and a migration remapping the stored
 * hexes. Without the second, the app shows both palettes at once.
 */
export const categoryColors = [
  dataPalette[0],
  dataPalette[1],
  dataPalette[2],
  dataPalette[3],
  dataPalette[4],
] as const;

/**
 * Spacing scale. The prototype uses a small number of values consistently,
 * so this is a real scale rather than a rounded-off approximation of one.
 */
export const spacing = {
  xs: 4,
  sm: 7,
  md: 10,
  lg: 14,
  xl: 16,
  xxl: 24,
} as const;

export const radius = {
  sm: 8, // inputs, back button
  md: 10, // grid cells
  lg: 14, // cards
  xl: 12, // media thumbnails
  pill: 999,
} as const;

/**
 * Type scale.
 *
 * `tabular` matters more than it looks: without it, digits have varying
 * widths and a number that updates in place — a running clock, a live
 * distance — visibly jitters as it counts.
 */
export const typography = {
  /**
   * The single most important number on a screen — a streak count, a PR, a
   * live distance. Deliberately a different weight class from `statValue` so
   * "the big number" is unmistakable rather than merely the largest text.
   */
  hero: { fontSize: 44, fontWeight: '700', letterSpacing: -1.5 },
  statValue: { fontSize: 19, fontWeight: '600', letterSpacing: -0.2 },

  title: { fontSize: 21, fontWeight: '500', letterSpacing: -0.3 },

  /** Small uppercase line above a title. Always accent-coloured. */
  kicker: { fontSize: 12, fontWeight: '500', letterSpacing: 1.3 },

  /** Uppercase label at the top of a card. */
  cardLabel: { fontSize: 12, fontWeight: '500', letterSpacing: 1 },
  
  /** A row in a list or table. */
  row: { fontSize: 14, fontWeight: '400' },
  value: { fontSize: 14, fontWeight: '400' },
  label: { fontSize: 14, fontWeight: '400' },
  caption: { fontSize: 14, fontWeight: '400' },
  tabLabel: { fontSize: 12, fontWeight: '500' },
} as const;

/**
 * Motion.
 *
 * Durations are short because this is a logging app — every animation sits
 * between the user and the thing they came to do. Easing is where the quality
 * is: `out` decelerates into place so a bar "arrives" instead of stopping
 * dead, and `spring` gives a check mark a little overshoot so it reads as a
 * small win rather than a state change.
 */
export const motion = {
  fast: 140,
  normal: 240,
  slow: 420,
  celebrate: 900,
} as const;

/**
 * Spring configurations for Reanimated.
 *
 * Springs rather than durations for anything the user can interrupt. A timed
 * animation that is re-triggered halfway restarts from wherever it happens to
 * be and takes the full duration again; a spring simply retargets, carrying
 * its current velocity. Tapping Edit twice quickly is the case that exposes
 * the difference — with timings it stutters, with springs it just turns round.
 *
 * `damping` above ~2·√(stiffness·mass) means no overshoot at all. `crisp` sits
 * just under that on purpose: a hair of overshoot reads as physical, more than
 * a hair reads as a toy.
 */
export const springs = {
  /** State changes that must not draw attention to themselves. */
  crisp: { damping: 26, stiffness: 320, mass: 0.9 },
  /** Things arriving — a chip, a pill, a cell. A little overshoot. */
  lively: { damping: 17, stiffness: 260, mass: 0.85 },
  /** Reflow, where several things move at once and must move together. */
  layout: { damping: 24, stiffness: 200, mass: 1 },
  /** The tab bar indicator. Fast enough to beat the screen transition. */
  snap: { damping: 20, stiffness: 420, mass: 0.7 },
  /**
   * The tab bar pill.
   *
   * Lower damping than `snap` so it arrives with one small overshoot instead
   * of stopping dead — the settle is what sells the liquid. Kept above a
   * damping ratio of ~0.7 so it never visibly wobbles; a nav bar that bounces
   * twice reads as a toy.
   */
  liquid: { damping: 15, stiffness: 190, mass: 0.85 },
} as const;

/**
 * How far a pressable sinks when held.
 *
 * 0.96 is the most scale a control can take before the movement stops reading
 * as "pressed" and starts reading as "something moved". Rows use less than
 * buttons because a whole row shifting is a larger visual event.
 */
export const press = {
  button: 0.96,
  row: 0.985,
} as const;

/** The typed row of a search field. */
const SEARCH_ROW = 41;
/** Its ring's padding and hairline, plus the inset panel's top edge. */
const SEARCH_CHROME = 2 * (2 + 1) + 1;

export const layout = {
  /** Horizontal padding on every screen body. */
  screenPadding: spacing.xl,
  /** Vertical gap between cards in a screen body. */
  cardGap: spacing.md,
  tabIconSize: 22,
  /**
   * Space kept clear at the foot of every screen for the tab bar.
   *
   * The bar is absolutely positioned so content scrolls *under* it rather than
   * being squeezed above it. The cost is that the last card would end up
   * behind it, so every screen body ends with this much empty space. Roughly
   * the bar's height plus its raised cradle plus a comfortable gap; the
   * safe-area inset is added by the bar itself.
   */
  tabBarClearance: 88,

  /**
   * How tall a single-line text field is.
   *
   * One number rather than a `paddingVertical` guessed per form, which is how
   * the app ended up with fields between 33 and 50 points that all looked
   * wrong next to each other. 54 is comfortably past the 44pt minimum target
   * and tall enough that a full-width field reads as a field rather than a
   * line someone drew.
   */
  fieldHeight: 54,

  /**
   * The text row inside a search field, and the outside height of the whole
   * control once its ring and edge are counted.
   *
   * Deliberately shorter than `fieldHeight`. A form field is a value you fill
   * in and it earns its height; a search bar is a filter you glance at, and at
   * 54 it was the tallest thing on a picker whose job is showing the list
   * underneath it. `searchOuter` is derived from the row rather than typed
   * out, because anything standing beside a search field — the "+" that makes
   * a new one of whatever you are searching — has to sit exactly level with
   * it, and two hand-kept numbers drift the first time one of them moves.
   */
  searchHeight: SEARCH_ROW,
  searchOuter: SEARCH_ROW + SEARCH_CHROME,
} as const;

/**
 * What every chart on Home shares.
 *
 * The web reference this was drawn from reads these from CSS custom
 * properties — `var(--chart-line-primary)` and friends. React Native has no
 * cascade, so they live here instead and are passed down as props. Same idea,
 * one source of truth; the only difference is the delivery.
 */
export const chart = {
  /**
   * The horizontal rules behind a plot. Readable, not decorative.
   *
   * **A getter, because a plain property here was frozen to dark.** This
   * object is built while the module is being imported, and at that moment
   * `colors` is still `darkColors` — so `grid: colors.neutral800` captured
   * `#2b3242` once and kept it, and `applyColorScheme` could never reach it.
   * Every chart on Graphs then drew near-black rules across a near-white card
   * in light mode, which is the same class of bug as a module-scope
   * `StyleSheet.create`: a colour read once instead of on every render.
   *
   * A getter defers the read to the call, so it follows the live binding the
   * way a `colors.x` written inside JSX does.
   */
  get grid(): string { return colors.neutral800; },
  /**
   * The area fill under a line, top and bottom of its gradient.
   *
   * 0.35 down to nearly nothing: enough tint to read the shape at a glance,
   * little enough that the axis labels behind it stay legible.
   */
  fillTopOpacity: 0.35,
  fillBottomOpacity: 0.02,
  /** A point on the line: a filled dot inside a ring of the page colour. */
  markerRadius: 5,
  markerRingGap: 2,
  markerStrokeWidth: 2,
  /** How long a chart takes to draw itself in. */
  animationMs: 700,
} as const;

/*
  There used to be a `theme` aggregate and a `Theme` type here, bundling the
  same nine exports into one object. Nothing imported either — every caller
  reaches for the token it needs — and `Theme` now means the thing
  `useTheme()` returns, which is the one worth having the name. Two types
  called Theme in one barrel is an ambiguous re-export and a coin toss for
  anyone reading an import.
*/
