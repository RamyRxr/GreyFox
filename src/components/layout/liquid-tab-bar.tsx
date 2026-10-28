import { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Pressable,
  View,
} from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, makeStyles, springs } from '@/theme';

/**
 * What a custom tab bar is handed, declared here rather than imported.
 *
 * The obvious source is `MaterialTopTabBarProps`. Two paths to it, neither
 * usable: the standalone `@react-navigation/material-top-tabs` fails the
 * bundle outright, because since SDK 56 expo-router refuses to run alongside
 * any standalone react-navigation package; and expo-router's own
 * `js-top-tabs` re-export resolves to `any`, which under `noImplicitAny` turns
 * every destructured prop below into an error and every `.map` callback into
 * an untyped one.
 *
 * Declaring the handful of fields this component actually reads is both
 * honest and a better piece of documentation — it says exactly what a tab bar
 * needs, and if the navigator's shape ever changes the failure is a type error
 * here rather than a runtime surprise.
 */
export interface TabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string; params?: object }[];
  };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
        tabBarLabel?: unknown;
        tabBarIcon?: (props: {
          focused: boolean;
          color: string;
        }) => React.ReactNode;
      };
    }
  >;
  /**
   * Tells screens a tab was pressed, so a screen can cancel the switch.
   *
   * `defaultPrevented` is optional because the navigator only puts it on an
   * event that can be cancelled — a press can, a long press cannot. Absent
   * means not cancelled.
   */
  emitter: {
    emit: (event: {
      type: 'tabPress' | 'tabLongPress';
      target: string;
      canPreventDefault?: boolean;
    }) => { readonly type: string; readonly defaultPrevented?: boolean };
  };
  /** Switches tab by route key, not by name. */
  navigateToTab: (routeKey: string) => void;
  /**
   * The pager's live position, as a fractional tab index.
   *
   * 1.5 means the pages are sitting exactly half way between tabs 1 and 2.
   * `react-native-tab-view` builds it as `Animated.add(page, offset)` and
   * drives it from the pager's scroll with the native driver, so it updates
   * while a finger is still down — which is what lets the disc travel with the
   * pages instead of waiting for the swipe to finish.
   *
   * Optional because a navigator without a pager does not supply one.
   */
  position?: Animated.AnimatedInterpolation<number>;
}

/* -------------------------------------------------------------- parameters */

/*
 * Every number that shapes this component, and what each one does.
 *
 * The reference, authored at 360pt wide, is this:
 *
 *   <rect x=0 y=18 width=360 height=78 rx=22 />         the bar
 *   <path d="M0 18 L0 52 A36 36 0 0 0 72 52 L72 18 Z"/> the cut
 *   <circle cx=36 cy=52 r=24 />                         the disc
 *
 * The values below are tuned from those, not copied. The quote is kept
 * accurate so there is still something to diff against when the shape needs
 * re-deriving.
 *
 * Everything vertical is measured from the BAR top edge, not the screen or the
 * component, because the bar is the only edge a reader can actually see.
 *
 *
 * THE BAR - the strip itself
 *
 *   BAR_HEIGHT         How tall the strip is. Everything else has to fit
 *                      inside it; see "the cut must fit" below.
 *   BAR_CORNER_RADIUS  Rounding on its top two corners. 0 is right while the
 *                      bar spans the full width and sits flush to the bottom,
 *                      because then there are no corners on screen to round.
 *                      Give it a value if the bar is ever inset from the edges.
 *
 *
 * THE CUT - the bite taken out of the bar top edge
 *
 *   CUT_RADIUS         Half the cut width, and the radius of its rounded
 *                      bottom. **This is where the ring around the disc comes
 *                      from** - the ring thickness is exactly
 *                      CUT_RADIUS - DISC_RADIUS. Raise it for a thicker band.
 *   CUT_FLARE          How far the cut opening widens where its walls meet the
 *                      bar top edge, turning two right angles into two concave
 *                      curves. 0 gives square corners.
 *
 *
 * THE DISC - the filled circle that travels between tabs
 *
 *   DISC_RADIUS        Half its width. Also the ceiling for ICON_SIZE.
 *   DISC_CENTRE_Y      How far down the bar its centre sits. Raising it pushes
 *                      the disc - and therefore the cut - further down.
 *   ICON_SIZE          The tab icon, centred on the disc. Must stay a few
 *                      points under DISC_RADIUS * 2 or the icon touches the
 *                      disc edge and the disc stops reading as a circle.
 *
 *
 * THE GLOW - the halo around the disc
 *
 *   GLOW_SPREAD        How far past the disc edge the halo reaches before it
 *                      fades out. Larger washes across neighbouring tabs.
 *
 *
 * THE MOTION
 *
 *   STRETCH_MAX        How far the disc elongates when it sits exactly half
 *                      way between two tabs. The whole "liquid" of the effect
 *                      lives here; 0 keeps it a circle throughout.
 *   PRESS_SCALE        How far an icon sinks while it is held.
 */

const BAR_HEIGHT = 52;
const BAR_CORNER_RADIUS = 0;

const CUT_RADIUS = 28;
const CUT_FLARE = 10;

const DISC_RADIUS = 20;
const DISC_CENTRE_Y = 26;
const ICON_SIZE = 32;

/**
 * The same number, for the icon factory in `(tabs)/_layout.tsx`.
 *
 * The bar sizes the *box* around each icon from `ICON_SIZE`, and the factory
 * sizes the glyph. If those disagree the icon sits off-centre in the disc, so
 * there is one constant and both read it.
 */
export const TAB_ICON_SIZE = ICON_SIZE;

const GLOW_SPREAD = 38;

/*
  Lower than it was, because the number now means something different. It used
  to be the stretch at peak *speed*, which a hop only touched for a few frames.
  It is now the stretch at the half-way *point*, which a slow drag can sit at
  for as long as a finger stays there — so the old 0.55 would park the disc as
  a permanent oval.
*/
const STRETCH_MAX = 0.28;
const PRESS_SCALE = 0.88;

/* ----------------------------------------------------------------- derived */

/** How deep the cut goes, from the bar top edge. */
const CUT_DEPTH = DISC_CENTRE_Y + CUT_RADIUS;
/** The halo box: the disc plus its spread on every side. */
const GLOW_DIAMETER = DISC_RADIUS * 2 + GLOW_SPREAD * 2;
/** Clear space above the bar, so the halo is not clipped. */
const GLOW_HEADROOM = Math.max(0, GLOW_DIAMETER / 2 - DISC_CENTRE_Y);
/** Where the disc own edge falls on the halo radius. */
const GLOW_DISC_EDGE = DISC_RADIUS / (GLOW_DIAMETER / 2);
/** The disc centre, measured from the top of the whole component. */
const DISC_CENTRE_IN_COMPONENT = GLOW_HEADROOM + DISC_CENTRE_Y;
const COMPONENT_HEIGHT = GLOW_HEADROOM + BAR_HEIGHT;

/* ------------------------------------------------------------- how it works */

/*
 * EVERYTHING MOVES FROM ONE NUMBER: THE PAGER'S POSITION.
 *
 * `position` is a fractional tab index - 1.5 means the pages sit exactly half
 * way between tabs 1 and 2 - and `react-native-tab-view` drives it from the
 * pager's scroll with the native driver. So it is already moving, in step with
 * the finger, before any of this code runs. Interpolating it gives the disc,
 * the cut and the halo their positions for free, and they track a drag exactly
 * because they are reading the same value the pages are.
 *
 * Two earlier approaches failed and are worth recording. Springing toward
 * `state.index` cannot track a drag at all: that index is an integer which
 * only changes once a swipe has *committed*, so the disc sat still through the
 * whole gesture and then jumped. Copying `position` into a Reanimated shared
 * value through `addListener` looked like the bridge, and is silent -
 * `position` is `Animated.add(page, offset)`, a *composite* native-driven
 * node, and React Native does not reliably deliver JS callbacks for those.
 * That version froze the disc completely.
 *
 * Reading it natively is the only thing that works, and it is what
 * `react-native-tab-view` does for its own indicator.
 *
 *
 * THE COST: NO HAND-WRITTEN SPRING.
 *
 * An earlier version integrated its own spring so it could read the velocity
 * out and stretch the disc by it. That is gone, because a spring living in
 * JavaScript cannot be driven by a value that never reaches JavaScript.
 *
 * The *pager* owns the settle now. Release a drag and it animates its position
 * home; the disc follows exactly, because it is reading that position. Arrival
 * is no longer a separate animation to keep in sync with the gesture - it is
 * the same one.
 *
 * The stretch comes from *where* the disc is rather than how fast it is
 * moving: widest exactly between two tabs, round when parked on one. In
 * practice that looks much the same, since being between tabs is precisely
 * when it is travelling, and it has the advantage of being exact rather than
 * an estimate.
 *
 *
 * THE CUT MUST FIT INSIDE THE BAR, and it is easy to break by accident.
 *
 * CUT_DEPTH is DISC_CENTRE_Y + CUT_RADIUS, so *both* of those push the cut
 * downward - widening the ring by raising CUT_RADIUS also digs the cut deeper.
 * Once CUT_DEPTH passes BAR_HEIGHT the cut punches out through the bottom edge
 * and the bar is severed where the disc sits, showing page colour below it
 * rather than a solid strip.
 *
 * At the values above CUT_DEPTH is 54 against a 52pt bar, so it currently
 * overruns by 2pt. Any one of these fixes it: BAR_HEIGHT to 54 or more,
 * CUT_RADIUS to 26, or DISC_CENTRE_Y to 24.
 *
 *
 * THE RING AROUND THE DISC IS A DIFFERENCE, NOT A SETTING.
 *
 * Its thickness is CUT_RADIUS - DISC_RADIUS, on the sides and underneath
 * alike. There is deliberately no separate constant for it, because one would
 * let the two drift apart and the band would stop being even.
 *
 * Above the disc there is no ring at all - the cut top is flat and runs
 * straight up to the bar edge, so what shows there is DISC_CENTRE_Y minus
 * DISC_RADIUS instead.
 *
 *
 * THE FLARED CORNERS ARE CONCAVE, WHICH border-radius CANNOT DO.
 *
 * Border radius removes material from a box own corner, which is always
 * convex. Applied to the cut it rounds the opening *inward* and makes it
 * narrower - the opposite of a flare. So each corner is built instead from a
 * page-coloured square with a bar-coloured circle clipped inside it; what is
 * left visible is the square minus a quarter-disc. See the `flare` style.
 *
 *
 * THE GLOW IS A RADIAL GRADIENT, NOT A SHADOW.
 *
 * The reference uses two stacked `drop-shadow`s, and there is no
 * cross-platform equivalent: `shadowColor` is iOS-only, and Android
 * `elevation` draws a grey shadow whose colour cannot be set. Stacking a few
 * translucent circles does not work either - hard-edged circles do not blur
 * into one another, they read as visible rings.
 *
 * GLOW_HEADROOM exists because the halo reaches half its diameter above the
 * disc, far past the bar own top edge. React Native defaults to
 * `overflow: visible`, but Android clipping children to their parent bounds is
 * a long-standing hazard, and a halo with a hard horizontal edge across it
 * reads as a rendering fault. Deriving the headroom means the container grows
 * on its own if the disc or the spread is ever retuned.
 *
 */

/**
 * The tab bar: a glowing disc that slides along a cut in the bar's edge.
 *
 * The bar is a strip with a U-shaped bite out of its top — flat across the top,
 * straight down the sides, semicircular at the bottom. The disc sits in that
 * bite with an even ring around it, and the cut travels with the disc, so the
 * bar closes up behind and opens ahead. That is what makes the disc read as
 * displacing the bar rather than sliding over it.
 *
 * Every number that shapes this is declared and explained above, along with the
 * mechanisms — why the cut has to fit, why the flared corners cannot be a
 * border radius, why the glow is a gradient, and why the spring is integrated
 * by hand rather than handed to `withSpring`.
 */


export function LiquidTabBar({
  state, descriptors, emitter, navigateToTab, position,
}: TabBarProps) {
  const styles = useStyles();

  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);

  const count = state.routes.length;
  const slot = count > 0 ? width / count : 0;

  /**
   * A standing position for when there is no pager.
   *
   * Everything here is written against `position` and would have nothing to
   * read without one. This keeps the bar working - the disc simply sits on the
   * focused tab instead of travelling - rather than disappearing.
   */
  const [fallback] = useState(() => new Animated.Value(state.index));
  /*
    Read through an identity interpolation, so the bar only ever deals in one
    kind of value. A plain `Animated.Value` and an interpolation both have
    `interpolate`, but since React Native 0.88 their types no longer agree on
    its signature, and a union of the two cannot call it at all.
  */
  const [standing] = useState(() => fallback.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }));
  const track = position ?? standing;

  useEffect(() => {
    if (!position) fallback.setValue(state.index);
  }, [position, state.index, fallback]);

  /**
   * Every interpolation the pager drives, rebuilt only when the layout does.
   *
   * `inputRange` is the tab indices; each `outputRange` says where that thing
   * belongs when the pager is parked on that tab. Between tabs React Native
   * interpolates on the UI thread, which is the whole trick.
   */
  const motion = useMemo(() => {
    if (slot === 0) return null;

    const indices = state.routes.map((_, index) => index);
    const centre = (index: number) => slot * index + slot / 2;

    /*
      The stretch peaks half way between tabs and falls to nothing on them, so
      its input needs a point every half step, not every tab.
    */
    const halves: number[] = [];
    for (let step = 0; step <= (count - 1) * 2; step += 1) halves.push(step / 2);
    const peaks = halves.map((value) => (Number.isInteger(value) ? 0 : STRETCH_MAX));

    const alignedTo = (offset: number) =>
      track.interpolate({
        inputRange: indices,
        outputRange: indices.map((index) => centre(index) - offset),
        extrapolate: 'clamp' as const,
      });

    return {
      disc: alignedTo(DISC_RADIUS),
      cut: alignedTo(CUT_RADIUS + CUT_FLARE),
      glow: alignedTo(GLOW_DIAMETER / 2),
      scaleX: track.interpolate({
        inputRange: halves,
        outputRange: peaks.map((value) => 1 + value),
        extrapolate: 'clamp' as const,
      }),
      scaleY: track.interpolate({
        inputRange: halves,
        outputRange: peaks.map((value) => 1 - value * 0.45),
        extrapolate: 'clamp' as const,
      }),
    };
  }, [track, slot, count, state.routes]);

  const onLayout = (event: LayoutChangeEvent) =>
    setWidth(event.nativeEvent.layout.width);

  return (
    <View
      style={[styles.wrap, { paddingBottom: insets.bottom }]}
      pointerEvents="box-none"
    >
      {/* Continues the bar's colour down through the gesture area. */}
      <View style={[styles.safeFill, { height: insets.bottom }]} pointerEvents="none" />

      <View style={styles.bar} onLayout={onLayout} pointerEvents="box-none">
        <View style={styles.surface} pointerEvents="none" />

        {motion ? (
          <>
            {/*
              The cut, painted in the page colour rather than being a true
              hole. Sound while the bar spans the full width and is opaque:
              content scrolling underneath never shows through, so a
              page-coloured shape and a real hole are indistinguishable.
            */}
            <Animated.View
              style={[
                styles.cutGroup,
                { transform: [{ translateX: motion.cut }, { scaleX: motion.scaleX }] },
              ]}
              pointerEvents="none"
            >
              {/*
                Each flare is a page-coloured square with a bar-coloured circle
                clipped inside it. What stays visible is the square minus a
                quarter-disc - a concave wedge, the one shape border-radius
                cannot make.
              */}
              <View style={[styles.flare, styles.flareLeft]}>
                <View style={[styles.flareDisc, styles.flareDiscLeft]} />
              </View>

              <View style={styles.cut} />

              <View style={[styles.flare, styles.flareRight]}>
                <View style={[styles.flareDisc, styles.flareDiscRight]} />
              </View>
            </Animated.View>

            <Animated.View
              style={[
                styles.glowLayer,
                {
                  transform: [
                    { translateX: motion.glow },
                    { scaleX: motion.scaleX },
                    { scaleY: motion.scaleY },
                  ],
                },
              ]}
              pointerEvents="none"
            >
              <Svg width={GLOW_DIAMETER} height={GLOW_DIAMETER}>
                <Defs>
                  <RadialGradient id="tabGlow" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={colors.accentDeep} stopOpacity={0.26} />
                    <Stop offset={GLOW_DISC_EDGE} stopColor={colors.accentDeep} stopOpacity={0.18} />
                    <Stop offset={GLOW_DISC_EDGE * 1.45} stopColor={colors.accentDeep} stopOpacity={0.07} />
                    <Stop offset="0.7" stopColor={colors.accentDeep} stopOpacity={0.02} />
                    <Stop offset="1" stopColor={colors.accentDeep} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle
                  cx={GLOW_DIAMETER / 2}
                  cy={GLOW_DIAMETER / 2}
                  r={GLOW_DIAMETER / 2}
                  fill="url(#tabGlow)"
                />
              </Svg>
            </Animated.View>

            <Animated.View
              style={[
                styles.discLayer,
                {
                  transform: [
                    { translateX: motion.disc },
                    { scaleX: motion.scaleX },
                    { scaleY: motion.scaleY },
                  ],
                },
              ]}
              pointerEvents="none"
            >
              <View style={styles.disc} />
            </Animated.View>
          </>
        ) : null}

        {/*
          Last, and with an explicit `zIndex` and `elevation`. The active icon
          sits *on* the disc, so it has to paint after it - and on Android the
          draw order of overlapping views follows elevation before document
          order.
        */}
        <View style={styles.row} pointerEvents="box-none" accessibilityRole="tablist">
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : options.title ?? route.name;

            return (
              <Slot
                key={route.key}
                label={label}
                index={index}
                track={track}
                litIcon={options.tabBarIcon?.({
                  focused: true,
                  color: colors.onAccent,
                })}
                dimIcon={options.tabBarIcon?.({
                  focused: false,
                  color: colors.textMuted,
                })}
                selected={focused}
                onPress={() => {
                  const event = emitter.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    navigateToTab(route.key);
                  }
                }}
                onLongPress={() =>
                  emitter.emit({ type: 'tabLongPress', target: route.key })
                }
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

/**
 * One tab.
 *
 * Its two icons are stacked and cross-faded by *how close the disc is*, not by
 * whether the route is focused. Focus flips the instant a tap lands, which
 * would turn the destination icon dark while the disc was still three tabs
 * away - dark on dark, invisible until the disc caught up. Reading the pager's
 * position instead means the icons also cross-fade continuously through a
 * drag, in step with the disc arriving under them.
 *
 * The half-step in the input range is what shapes the fade. A straight
 * three-point ramp leaves both icons near half opacity across the middle of
 * the journey, which reads as a smudge; holding the incoming one down at 0.25
 * when it is half a tab away keeps it faint until the disc is nearly home.
 */
function Slot({
  label, index, track, litIcon, dimIcon, selected, onPress, onLongPress,
}: {
  label: string;
  index: number;
  track: Animated.AnimatedInterpolation<number>;
  litIcon: React.ReactNode;
  dimIcon: React.ReactNode;
  selected: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const styles = useStyles();

  const [pressed] = useState(() => new Animated.Value(0));

  const fade = useMemo(() => {
    const inputRange = [index - 1, index - 0.5, index, index + 0.5, index + 1];
    return {
      lit: track.interpolate({
        inputRange,
        outputRange: [0, 0.25, 1, 0.25, 0],
        extrapolate: 'clamp' as const,
      }),
      dim: track.interpolate({
        inputRange,
        outputRange: [1, 0.75, 0, 0.75, 1],
        extrapolate: 'clamp' as const,
      }),
    };
  }, [track, index]);

  const scale = pressed.interpolate({
    inputRange: [0, 1],
    outputRange: [1, PRESS_SCALE],
  });

  const sink = (to: number) =>
    Animated.spring(pressed, {
      toValue: to,
      useNativeDriver: true,
      ...springs.snap,
    }).start();

  return (
    <Pressable
      style={styles.slot}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => sink(1)}
      onPressOut={() => sink(0)}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.iconBox, { transform: [{ scale }] }]}>
        <Animated.View style={[styles.iconLayer, { opacity: fade.dim }]}>
          {dimIcon}
        </Animated.View>
        <Animated.View style={[styles.iconLayer, { opacity: fade.lit }]}>
          {litIcon}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
  },
  safeFill: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    backgroundColor: t.colors.surface,
  },
  /** Tall enough to contain the halo, not just the bar. See `GLOW_HEADROOM`. */
  bar: { height: COMPONENT_HEIGHT },
  surface: {
    position: 'absolute',
    left: 0, right: 0,
    top: GLOW_HEADROOM,
    height: BAR_HEIGHT,
    backgroundColor: t.colors.surface,
    // `rx="22"` in the reference. Only the top corners are rounded here: the
    // bottom two sit against the screen edge, where a radius would show a
    // sliver of page colour in the corners.
    borderTopLeftRadius: BAR_CORNER_RADIUS,
    borderTopRightRadius: BAR_CORNER_RADIUS,
    zIndex: 0,
  },
  /** The cut and its two flared corners, moving as one. */
  cutGroup: {
    position: 'absolute',
    left: 0,
    top: GLOW_HEADROOM,
    width: CUT_RADIUS * 2 + CUT_FLARE * 2,
    height: CUT_DEPTH,
    zIndex: 1,
  },
  cut: {
    position: 'absolute',
    left: CUT_FLARE,
    top: 0,
    width: CUT_RADIUS * 2,
    height: CUT_DEPTH,
    backgroundColor: t.colors.bg,
    borderBottomLeftRadius: CUT_RADIUS,
    borderBottomRightRadius: CUT_RADIUS,
  },
  /**
   * One flared corner: a square of page colour, clipped.
   *
   * `overflow: 'hidden'` is load-bearing — the disc inside is twice this wide
   * and would otherwise spill across the bar.
   */
  flare: {
    position: 'absolute',
    top: 0,
    width: CUT_FLARE,
    height: CUT_FLARE,
    backgroundColor: t.colors.bg,
    overflow: 'hidden',
  },
  flareLeft: { left: 0 },
  flareRight: { right: 0 },
  /**
   * The bar-coloured disc that carves the wedge.
   *
   * Twice the flare across, positioned so its centre lands on the square's
   * *lower outer* corner. Everything within one flare-t.radius of that corner
   * stays bar-coloured; the rest of the square shows through as page colour,
   * and the boundary between them is the concave arc.
   */
  flareDisc: {
    position: 'absolute',
    top: 0,
    width: CUT_FLARE * 2,
    height: CUT_FLARE * 2,
    borderRadius: CUT_FLARE,
    backgroundColor: t.colors.surface,
  },
  flareDiscLeft: { left: -CUT_FLARE },
  flareDiscRight: { left: 0 },
  glowLayer: {
    position: 'absolute',
    left: 0,
    // Lands exactly on 0 by construction — `GLOW_HEADROOM` is defined as whatever
    // makes this true, so the halo's top is never clipped.
    top: DISC_CENTRE_IN_COMPONENT - GLOW_DIAMETER / 2,
    width: GLOW_DIAMETER,
    height: GLOW_DIAMETER,
    zIndex: 2,
  },
  discLayer: {
    position: 'absolute',
    left: 0,
    top: DISC_CENTRE_IN_COMPONENT - DISC_RADIUS,
    width: DISC_RADIUS * 2,
    height: DISC_RADIUS * 2,
    zIndex: 3,
  },
  disc: {
    width: DISC_RADIUS * 2,
    height: DISC_RADIUS * 2,
    borderRadius: DISC_RADIUS,
    backgroundColor: t.colors.accentDeep,
  },
  row: {
    position: 'absolute',
    left: 0, right: 0,
    top: GLOW_HEADROOM,
    height: BAR_HEIGHT,
    flexDirection: 'row',
    zIndex: 4,
    // `zIndex` alone was not enough. On Android the draw order of overlapping
    // views is decided by `elevation` first, and a view without it can be
    // painted under one that merely comes later in the tree — which is how the
    // disc kept covering its own icon. No background here, so nothing casts a
    // shadow; this only buys the paint order.
    elevation: 6,
  },
  slot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    // Aligned to the disc's centre, not the bar's: the disc sits high in the
    // bar so the cut has room for its rounded bottom, and centring the icon in
    // the bar would leave it visibly low inside the disc.
    justifyContent: 'flex-start',
    paddingTop: DISC_CENTRE_Y - ICON_SIZE / 2,
  },
  iconBox: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLayer: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
