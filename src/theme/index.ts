/**
 * Design tokens.
 *
 * Every value here is lifted from the prototype in `design/`, not invented.
 * Nothing else in the app should contain a raw hex code, a magic padding
 * number, or a font size — if a screen needs one, it belongs here first.
 *
 * The app is dark-only, so there is a single palette rather than a light/dark
 * pair. That is a deliberate simplification, not an oversight.
 */

/**
 * Surfaces stack from darkest to lightest as they come *forward*:
 *
 *   bg        the screen behind everything
 *   surface   cards and the tab bar, lifted off the background
 *   inset     cells and inputs pressed back into a card
 *
 * An input sitting inside a cell inside a card drops back to `bg`, which is
 * why the same value appears at both ends of the stack.
 */
const palette = {
  bg: '#161826',
  surface: '#232532',
  inset: '#1d1f2b',

  // Neutral ramp — higher number is darker, matching the prototype's usage.
  neutral200: '#e9e9ed',
  neutral300: '#b2b6ca',
  neutral400: '#9397ab',
  neutral500: '#75798c',
  neutral600: '#595d6c',
  neutral700: '#4c4f63',
  neutral800: '#3f424d',

  accent: '#9184d9',
  accentBright: '#b3a9e6',
  accentMuted: '#2b2741',

  /**
   * A deeper accent, for a large filled shape rather than a small one.
   *
   * `accent` is tuned to read against a dark surface as a thin line, a chip
   * border or a few words of text. Filling something the size of the tab bar's
   * disc with it puts far more of that colour on screen at once, and the same
   * hue that looks right at 2pt wide glares at 40. This is the same colour
   * taken down in value so a large area of it sits at the same visual weight.
   */
  accentDeep: '#6d61b5',

  /**
   * A second accent, for achievement only.
   *
   * Purple was doing every job at once — progress, selection, buttons, the
   * streak flame. Splitting achievement out means the two read as separate
   * systems: purple is "active / in progress", gold is "you did a thing".
   * The flame was already this colour, so the language was half there.
   */
  gold: '#d9b784',
  goldBright: '#efd4a6',
  goldMuted: '#33291c',

  /**
   * "This is the current day."
   *
   * A third meaning needed a third colour: purple is active/selected and gold
   * is achieved, so neither could also mean "today" without one of them
   * carrying two jobs again. Taken from the category palette so it already
   * belongs to the app.
   */
  today: '#7a9fd9',

  /** A wash for the selected day, light enough to keep the number legible. */
  selectedWash: 'rgba(255,255,255,0.13)',

  /** Regression, and the destructive action colour. */
  warm: '#d98fa8',
} as const;

export const colors = {
  ...palette,

  // Semantic names. Prefer these in components — they survive a palette change.
  text: palette.neutral200,
  textSecondary: palette.neutral400,
  textMuted: palette.neutral500,
  textFaint: palette.neutral600,
  divider: palette.neutral800,

  /** Text and icons drawn on top of an accent-filled surface. */
  onAccent: palette.bg,

  /**
   * A 1px lighter top edge on raised surfaces.
   *
   * Cards read as flat panels without it. This is the cheapest possible way to
   * suggest a light source above the screen, and it costs one border property
   * rather than a shadow that Android renders differently anyway.
   */
  edgeHighlight: 'rgba(255,255,255,0.055)',
} as const;

/**
 * Colours assigned to user-created things — hours categories today, and
 * anything else that needs to be visually distinguishable later.
 *
 * Deliberately muted rather than saturated: a Today screen showing six of
 * these at once should read as one palette, not a set of warning lights.
 * New categories cycle through this list by index.
 */
/**
 * The four Eisenhower quadrants, in the order they are read.
 *
 * Red / orange / yellow / green, but pitched to this palette rather than taken
 * from a traffic light. Everything else here sits around 60% lightness and
 * middling saturation; four fully saturated primaries dropped into that would
 * read as error states rather than as categories, and the matrix would shout
 * louder than anything else on the screen.
 */
export const quadrantColors = {
  'urgent-important': '#d98f8f',
  'urgent-only': '#d9a87a',
  'important-only': '#d9c47a',
  neither: '#8fc49a',
} as const;

export const categoryColors = [
  '#9184d9', // purple
  '#7ab8b0', // teal
  '#7a9fd9', // blue
  '#d98fa8', // pink
  '#d9b784', // gold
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
  /** The horizontal rules behind a plot. Readable, not decorative. */
  grid: colors.neutral800,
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

export const theme = {
  colors,
  categoryColors,
  quadrantColors,
  chart,
  spacing,
  radius,
  typography,
  layout,
} as const;

export type Theme = typeof theme;
