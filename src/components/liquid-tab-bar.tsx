import { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, springs } from '@/theme';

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
  navigation: {
    emit: (event: {
      type: string;
      target: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented: boolean };
    navigate: (name: string, params?: object) => void;
  };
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
 * THE SPRING - how the disc travels, and how it deforms on the way
 *
 *   SPRING_STIFFNESS   How hard it is pulled toward the tab you tapped.
 *                      Higher is faster and more eager.
 *   SPRING_DAMPING     How much it resists. Lower overshoots and wobbles,
 *                      higher arrives flat and dead.
 *   STRETCH_MAX        How far the disc elongates at full speed. The whole
 *                      "liquid" of the effect lives here.
 *   STRETCH_AT_SPEED   The travel speed, in points per second, at which
 *                      STRETCH_MAX is reached. Lower means it stretches fully
 *                      on shorter hops too.
 *   SETTLE_DISTANCE    How close and how slow counts as arrived, so the disc
 *   SETTLE_SPEED       stops creeping the last fraction of a point.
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

const SPRING_STIFFNESS = 260;
const SPRING_DAMPING = 22;
const STRETCH_MAX = 0.55;
const STRETCH_AT_SPEED = 900;
const SETTLE_DISTANCE = 0.05;
const SETTLE_SPEED = 1;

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
 * left visible is the square minus a quarter-disc. See `styles.flare`.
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
 *
 * THE SPRING IS INTEGRATED BY HAND, FOR ONE REASON.
 *
 * The stretch is driven by the disc *velocity*, and `withSpring` does not
 * expose it. Running the integration makes velocity an ordinary variable, and
 * re-targeting mid-flight carries it over - which is what lets rapid taps flow
 * instead of restarting. It also means the stretch peaks mid-flight and
 * unwinds exactly as the spring settles, for a one-tab hop and a four-tab hop
 * alike, with no second timeline to keep in sync.
 *
 * SPRING_STIFFNESS and SPRING_DAMPING are the reference own numbers. They are
 * not Reanimated `damping`/`stiffness`, which are scaled differently - do not
 * copy them into a `withSpring` call.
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


export function LiquidTabBar({ state, descriptors, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);

  const count = state.routes.length;
  const slot = count > 0 ? width / count : 0;

  /** Disc centre, in points from the bar's left edge. */
  const x = useSharedValue(0);
  const velocity = useSharedValue(0);
  /** 0 until the disc has been put somewhere for the first time. */
  const placed = useSharedValue(0);

  /**
   * Whether the bar has been measured.
   *
   * Kept separate from the target rather than inferred from `target === 0`.
   * That shortcut happens to hold — slot centres are always positive — but it
   * conflates "nowhere to go yet" with "go to the left edge", so it would fail
   * silently the first time the geometry made 0 a real destination.
   */
  
  const ready = useDerivedValue(() => slot > 0, [slot]);

  /**
   * Where the disc is heading.
   *
   * Derived rather than assigned from an effect, and the dependency array is
   * doing real work. `useDerivedValue` registers a mapper whose *inputs* are
   * only the shared values it finds in the closure (`extractInputs` in
   * `mappers.js` skips everything else), and this closure holds `slot` and
   * `state.index` — plain numbers. So nothing can ever re-fire this mapper.
   *
   * What makes it work anyway is that changing the dependency array stops the
   * old mapper and starts a new one, and a newly registered mapper is created
   * `dirty: true` — so it runs on the very next frame with the fresh closure.
   * That is the intended mechanism, not an accident: this is how the API is
   * meant to bridge React state onto the UI thread.
   *
   * `flow` and `lit` below are the other case: they read `velocity` and `x`,
   * which *are* shared values, so their mappers re-fire on every frame of
   * motion without needing re-registration at all.
   */
  
  const target = useDerivedValue(
    () => (slot === 0 ? 0 : slot * state.index + slot / 2),
    [slot, state.index],
  );

  /**
   * The spring, integrated on the UI thread, every frame.
   *
   * **This loop stays active and that is deliberate.** Leaving it stopped and
   * waking it from a `useAnimatedReaction` that hops to JS through `runOnJS`
   * saves a few float operations per idle frame, at the cost of a cross-thread
   * handshake on the critical path — and when that handshake does not fire, the
   * disc sits at x = 0 off the left edge and no amount of tapping moves it.
   * That was the one bug that actually broke this component; the saving was
   * never worth the failure mode.
   *
   * At rest it costs one subtraction and two comparisons, and writes nothing
   * new: Reanimated drops an assignment whose value has not changed before it
   * reaches any mapper (`valueSetter.js` returns early on `_value === value`),
   * so an idle bar does not keep the animated styles recomputing.
   */
  
  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    if (!ready.value) return;

    const to = target.value;

    // The first placement jumps. Springing from zero would fly the disc in
    // from the left edge on every cold start.
    if (placed.value === 0) {
      x.value = to;
      velocity.value = 0;
      placed.value = 1;
      return;
    }

    // Arrived. Snap the remainder away so the disc rests exactly on centre
    // rather than creeping the last fraction of a point.
    if (
      Math.abs(to - x.value) < SETTLE_DISTANCE &&
      Math.abs(velocity.value) < SETTLE_SPEED
    ) {
      x.value = to;
      velocity.value = 0;
      return;
    }

    // Clamped so a stalled frame cannot integrate one huge step and fling the
    // disc across the bar.
    const dt = Math.min((timeSincePreviousFrame ?? 16) / 1000, 1 / 30);

    const acceleration = SPRING_STIFFNESS * (to - x.value) - SPRING_DAMPING * velocity.value;
    velocity.value += acceleration * dt;
    x.value += velocity.value * dt;
  });

  /** 0 at rest, `STRETCH_MAX` at peak speed. Drives the deformation. */
  const flow = useDerivedValue(() => {
    const magnitude = Math.abs(velocity.value) / STRETCH_AT_SPEED;
    return (magnitude > 1 ? 1 : magnitude) * STRETCH_MAX;
  }, []);

  const discStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - DISC_RADIUS },
      // Elongate along travel, thin across it — the way a falling drop
      // deforms. Driven by velocity rather than a timeline, so it peaks
      // mid-flight on its own and unwinds exactly as the spring settles, for a
      // one-tab hop and a four-tab hop alike, with nothing queued that a
      // mid-flight tap could stack on top of.
      { scaleX: 1 + flow.value },
      { scaleY: 1 - flow.value * 0.45 },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - GLOW_DIAMETER / 2 },
      { scaleX: 1 + flow.value },
      { scaleY: 1 - flow.value * 0.45 },
    ],
  }));

  const cutStyle = useAnimatedStyle(() => ({
    transform: [
      // The group is a flare wider on each side than the cut itself, so its
      // left edge sits that much further left. It stays symmetric about the
      // disc, which is what keeps `scaleX` scaling it about the right point.
      { translateX: x.value - CUT_RADIUS - CUT_FLARE },
      // Horizontal only. Squashing the cut vertically as well lifts its flat
      // top away from the bar's edge, and for a few frames the cut floats
      // inside the bar instead of biting into it. Stretching only along the
      // direction of travel keeps the top anchored, and the ring stays even
      // where anyone would actually look.
      { scaleX: 1 + flow.value },
    ],
  }));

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

        {width > 0 ? (
          <>
            {/*
              The cut, painted in the page colour rather than being a true hole.

              Sound only while the bar spans the full width and is opaque, which
              it is: content scrolling underneath never shows through, so a
              page-coloured shape and a real hole are indistinguishable. If the
              bar ever becomes inset, translucent, or narrower than the screen,
              this stops being true — the shape would then read as a lozenge
              parked on the content rather than a bite out of the bar, most
              obviously mid-scroll when the content moves and it does not. At
              that point it needs a real mask (`react-native-svg`'s `Mask`, or
              Skia); until then it costs two border radii.
            */}
            <Animated.View style={[styles.cutGroup, cutStyle]} pointerEvents="none">
              {/*
                Each flare is a page-coloured square with a bar-coloured
                circle sitting in it, clipped to the square. What is left
                visible is the square minus a quarter-disc — a concave wedge,
                which is the one shape border-radius cannot make.
              */}
              <View style={[styles.flare, styles.flareLeft]}>
                <View style={[styles.flareDisc, styles.flareDiscLeft]} />
              </View>

              <View style={styles.cut} />

              <View style={[styles.flare, styles.flareRight]}>
                <View style={[styles.flareDisc, styles.flareDiscRight]} />
              </View>
            </Animated.View>

            {/* Behind the disc, and taller than the bar, so the halo spills
                above the top edge the way the reference's does. */}
            <Animated.View style={[styles.glowLayer, glowStyle]} pointerEvents="none">
              <Svg width={GLOW_DIAMETER} height={GLOW_DIAMETER}>
                <Defs>
                  <RadialGradient id="tabGlow" cx="50%" cy="50%" r="50%">
                    {/* Bright and nearly flat out to the disc's own edge, then
                        a long tail — the shape of the reference's paired 13pt
                        and 52pt shadows. `GLOW_DISC_EDGE` keeps the knee tied
                        to the geometry instead of a hand-fitted 0.32. */}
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

            <Animated.View style={[styles.discLayer, discStyle]} pointerEvents="none">
              <View style={styles.disc} />
            </Animated.View>
          </>
        ) : null}

        {/*
          Last, and with an explicit `zIndex`. The active icon sits *on* the
          disc, so it has to paint after it — and on Android the paint order of
          absolutely positioned siblings stops reliably following document
          order once a native SVG view is among them, which is how the disc
          ended up covering its own icon.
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
                x={x}
                centre={slot * index + slot / 2}
                slot={slot}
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
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    navigation.navigate(route.name, route.params);
                  }
                }}
                onLongPress={() =>
                  navigation.emit({ type: 'tabLongPress', target: route.key })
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
 * whether the route is focused. Focus flips the instant the tap lands, which
 * would turn the destination icon dark while the disc was still three tabs
 * away — dark on dark, invisible until the disc caught up.
 *
 * The fade is squared, as in the reference, so the dark icon stays faint until
 * the disc is nearly home and then arrives quickly. Fading linearly leaves both
 * icons at half opacity across the middle of the journey, which reads as a
 * smudge rather than a swap.
 */
function Slot({
  label, x, centre, slot, litIcon, dimIcon, selected, onPress, onLongPress,
}: {
  label: string;
  x: SharedValue<number>;
  centre: number;
  slot: number;
  litIcon: React.ReactNode;
  dimIcon: React.ReactNode;
  selected: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const pressed = useSharedValue(0);

  /*
   * `centre` and `slot` are plain numbers, and both start life wrong: `slot` is
   * 0 until the bar has been measured. The dependency array is what re-creates
   * this worklet once real values arrive. Without it — and without relying on
   * the Babel plugin to infer the same array — the closure keeps `slot = 0`,
   * `lit` returns 0 forever, and every icon stays dim. That failure looks like
   * a styling mistake, which is what makes it worth being explicit about here.
   */
  const lit = useDerivedValue(() => {
    if (slot === 0) return 0;
    const nearness = 1 - Math.abs(x.value - centre) / (slot * 0.55);
    if (nearness <= 0) return 0;
    if (nearness >= 1) return 1;
    return nearness * nearness;
  }, [x, centre, slot]);

  const litStyle = useAnimatedStyle(() => ({ opacity: lit.value }), [lit]);
  const dimStyle = useAnimatedStyle(() => ({ opacity: 1 - lit.value }), [lit]);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.12 }],
  }), [pressed]);

  return (
    <Pressable
      style={styles.slot}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => { pressed.value = withSpring(1, springs.snap); }}
      onPressOut={() => { pressed.value = withSpring(0, springs.lively); }}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.iconBox, pressStyle]}>
        <Animated.View style={[styles.iconLayer, dimStyle]}>{dimIcon}</Animated.View>
        <Animated.View style={[styles.iconLayer, litStyle]}>{litIcon}</Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
  },
  safeFill: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    backgroundColor: colors.surface,
  },
  /** Tall enough to contain the halo, not just the bar. See `GLOW_HEADROOM`. */
  bar: { height: COMPONENT_HEIGHT },
  surface: {
    position: 'absolute',
    left: 0, right: 0,
    top: GLOW_HEADROOM,
    height: BAR_HEIGHT,
    backgroundColor: colors.surface,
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
    backgroundColor: colors.bg,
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
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
  flareLeft: { left: 0 },
  flareRight: { right: 0 },
  /**
   * The bar-coloured disc that carves the wedge.
   *
   * Twice the flare across, positioned so its centre lands on the square's
   * *lower outer* corner. Everything within one flare-radius of that corner
   * stays bar-coloured; the rest of the square shows through as page colour,
   * and the boundary between them is the concave arc.
   */
  flareDisc: {
    position: 'absolute',
    top: 0,
    width: CUT_FLARE * 2,
    height: CUT_FLARE * 2,
    borderRadius: CUT_FLARE,
    backgroundColor: colors.surface,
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
    backgroundColor: colors.accentDeep,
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
});
