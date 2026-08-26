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
import type { Tabs } from 'expo-router';

import { colors, springs } from '@/theme';

/**
 * What a custom tab bar is handed, derived from expo-router's own `Tabs`.
 *
 * The underlying type is `BottomTabBarProps` from `@react-navigation/bottom-tabs`,
 * which is not a dependency here — it arrives *underneath* expo-router, and the
 * only import path to it runs through expo-router's `build/` directory.
 * Reaching inside another package's build output is a break waiting for the
 * next upgrade. `import type` means nothing is pulled in at runtime.
 */
type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

/* ---------------------------------------------------------------- geometry */

/*
 * Taken 1:1 from the reference, which is authored at 360pt wide — a real phone
 * width, so there is nothing to rescale.
 *
 *   <rect x=0 y=18 width=360 height=78 rx=22 />        the bar
 *   <path d="M0 18 L0 52 A36 36 0 0 0 72 52 L72 18 Z"/> the cut
 *   <circle cx=36 cy=52 r=24 />                         the disc
 *
 * Two relationships carry the whole look and must move together if either is
 * retuned: NOTCH_R - PILL_R is the gap ring, and CY - OVERHANG places the disc
 * high in the bar so the cut has room for its rounded bottom.
 */

/** Clear space above the bar. The glow spills into it; the bar does not. */
const OVERHANG = 18;
const BAR_H = 78;
/** The bar's own corner radius — `rx="22"` in the reference. */
const BAR_RADIUS = 22;
const PILL_R = 24;
/** Radius of the cut. The 12pt difference from `PILL_R` is the gap ring. */
const NOTCH_R = 36;
/** Disc centre, measured from the top of the whole component. */
const CY = 52;
const ICON_SIZE = 26;

/** Flat top, straight sides, semicircular bottom — the shape of the cut. */
const NOTCH_H = CY - OVERHANG + NOTCH_R;

/**
 * How far the glow reaches past the disc.
 *
 * The reference's outer bloom is `drop-shadow(0 0 52px …)`, so the halo fades
 * out roughly 52pt out from the edge.
 */
const GLOW_SPREAD = 52;
const GLOW_SIZE = PILL_R * 2 + GLOW_SPREAD * 2;

/* ------------------------------------------------------------------ spring */

/*
 * Integrated by hand rather than with `withSpring`, for one reason: the stretch
 * needs the disc's *velocity*, and `withSpring` does not expose it. Running the
 * integration makes velocity an ordinary variable, and re-targeting mid-flight
 * carries it over — which is what lets rapid taps flow instead of restarting.
 *
 * These are the reference's own constants. They are not Reanimated's
 * `damping`/`stiffness`, which are scaled differently; do not copy them across.
 */
const STIFFNESS = 260;
const DAMPING = 22;
/** Velocity, in points per second, at which the stretch is at its fullest. */
const PEAK_VELOCITY = 900;
/** How far the disc elongates at peak velocity. */
const MAX_STRETCH = 0.55;
/** Below this distance and speed the spring is done and the loop can stop. */
const SETTLE_DISTANCE = 0.05;
const SETTLE_VELOCITY = 1;

/**
 * The tab bar: a glowing disc that slides along a notch cut into the bar.
 *
 * The bar is a rounded panel with a U-shaped bite out of its top edge — flat
 * across the top, straight down the sides, semicircular at the bottom. The disc
 * sits in that bite with an even gap around it, and the cut travels with the
 * disc, so the bar closes up behind and opens ahead. That is what makes the
 * disc read as displacing the bar rather than sliding over it.
 *
 * **The glow is a real gradient.** The reference uses two `drop-shadow`
 * filters, which fall off smoothly. An earlier version here stacked three
 * translucent circles to fake it, and that was the single worst thing about it:
 * hard-edged circles do not blur into each other, they read as three visible
 * rings. A radial gradient is the only way to get a soft halo in React Native
 * without a blur library — `shadowColor` is iOS-only, and Android's `elevation`
 * draws a grey shadow whose colour cannot be set.
 *
 * **On the lag.** The reference stutters because it runs its spring on
 * `requestAnimationFrame` — the browser's main thread, where any layout or
 * paint lands as a dropped frame. Here the integration runs in
 * `useFrameCallback`, on Reanimated's UI thread, so it holds frame rate while
 * JavaScript is busy. That matters most exactly when a tab bar is under load:
 * the moment you tap, the destination screen is mounting on the JS thread.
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
   * Where the disc is heading.
   *
   * Derived rather than assigned from an effect. Writing a shared value inside
   * `useEffect` is the obvious way to do this and it is the wrong one: React
   * treats values an effect captures as immutable, and Reanimated has to
   * re-enter the UI thread to apply the write. Deriving it means the target
   * simply *is* a function of the active index, recomputed on the UI thread.
   */
  const target = useDerivedValue(
    () => (slot === 0 ? 0 : slot * state.index + slot / 2),
    [slot, state.index],
  );

  /**
   * The spring, integrated on the UI thread, every frame.
   *
   * **This loop runs continuously and that is deliberate.** An earlier version
   * left it inactive and woke it from a `useAnimatedReaction` that called back
   * into JavaScript through `runOnJS` — saving a few float operations per idle
   * frame. It also never fired, so the disc sat at x = 0, off the left edge,
   * and no amount of tapping moved it. The saving was imaginary and the failure
   * was total: a nav bar that does not move is not a nav bar.
   *
   * What it costs now is one subtraction, two multiplies and a comparison per
   * frame, on the UI thread, which is the same thing the reference does with
   * `requestAnimationFrame`. There is no cross-thread handshake left to
   * mis-sequence.
   */
  useFrameCallback(({ timeSincePreviousFrame }) => {
    'worklet';
    const to = target.value;
    // The bar has not been measured yet; there is nowhere to go.
    if (to === 0) return;

    // The first placement jumps. Springing from zero would fly the disc in
    // from the left edge on every cold start.
    if (placed.value === 0) {
      x.value = to;
      velocity.value = 0;
      placed.value = 1;
      return;
    }

    // Already there — skip the integration rather than jitter around it.
    if (Math.abs(to - x.value) < SETTLE_DISTANCE && Math.abs(velocity.value) < SETTLE_VELOCITY) {
      x.value = to;
      velocity.value = 0;
      return;
    }

    // Clamped so a stalled frame cannot integrate one huge step and fling the
    // disc across the bar.
    const dt = Math.min((timeSincePreviousFrame ?? 16) / 1000, 1 / 30);

    const acceleration = STIFFNESS * (to - x.value) - DAMPING * velocity.value;
    velocity.value += acceleration * dt;
    x.value += velocity.value * dt;
  });

  /** 0 at rest, `MAX_STRETCH` at peak speed. Drives the deformation. */
  const flow = useDerivedValue(() => {
    const magnitude = Math.abs(velocity.value) / PEAK_VELOCITY;
    return (magnitude > 1 ? 1 : magnitude) * MAX_STRETCH;
  });

  const discStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - PILL_R },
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
      { translateX: x.value - GLOW_SIZE / 2 },
      { scaleX: 1 + flow.value },
      { scaleY: 1 - flow.value * 0.45 },
    ],
  }));

  const notchStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - NOTCH_R },
      // Horizontal only. The reference squashes the cut vertically too, which
      // lifts its flat top away from the bar's edge and briefly leaves the
      // notch floating inside the bar. Stretching only along the direction of
      // travel keeps the top anchored, and the ring stays even where anyone
      // would actually look.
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
              Content scrolls beneath the bar, and a real cut-out would show a
              moving slice of it through the gap — busy, and unreadable behind
              the glow. A flat-topped, round-bottomed rectangle in the
              background colour is indistinguishable from a hole here, and it
              costs two border radii instead of an SVG mask.
            */}
            <Animated.View style={[styles.notch, notchStyle]} pointerEvents="none" />

            {/* Behind the disc, and wider than the bar is tall, so the halo
                spills above the top edge the way the reference's does. */}
            <Animated.View style={[styles.glowLayer, glowStyle]} pointerEvents="none">
              <Svg width={GLOW_SIZE} height={GLOW_SIZE}>
                <Defs>
                  <RadialGradient id="tabGlow" cx="50%" cy="50%" r="50%">
                    {/* Bright and nearly flat out to the disc's own edge, then
                        a long tail — the shape of the reference's paired
                        13pt and 52pt shadows. */}
                    <Stop offset="0" stopColor={colors.accent} stopOpacity={0.55} />
                    <Stop offset="0.32" stopColor={colors.accent} stopOpacity={0.45} />
                    <Stop offset="0.46" stopColor={colors.accent} stopOpacity={0.18} />
                    <Stop offset="0.7" stopColor={colors.accent} stopOpacity={0.05} />
                    <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle
                  cx={GLOW_SIZE / 2}
                  cy={GLOW_SIZE / 2}
                  r={GLOW_SIZE / 2}
                  fill="url(#tabGlow)"
                />
              </Svg>
            </Animated.View>

            <Animated.View style={[styles.discLayer, discStyle]} pointerEvents="none">
              <View style={styles.disc} />
            </Animated.View>
          </>
        ) : null}

        <View style={styles.row} pointerEvents="box-none">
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
                  size: ICON_SIZE,
                })}
                dimIcon={options.tabBarIcon?.({
                  focused: false,
                  color: colors.textMuted,
                  size: ICON_SIZE,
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

  const lit = useDerivedValue(() => {
    if (slot === 0) return 0;
    const nearness = 1 - Math.abs(x.value - centre) / (slot * 0.55);
    if (nearness <= 0) return 0;
    if (nearness >= 1) return 1;
    return nearness * nearness;
  });

  const litStyle = useAnimatedStyle(() => ({ opacity: lit.value }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: 1 - lit.value }));
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * 0.12 }],
  }));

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
  bar: { height: OVERHANG + BAR_H },
  surface: {
    position: 'absolute',
    left: 0, right: 0,
    top: OVERHANG,
    height: BAR_H,
    backgroundColor: colors.surface,
    // `rx="22"` in the reference. Only the top corners are rounded here: the
    // bottom two sit against the screen edge, where a radius would show a
    // sliver of page colour in the corners.
    borderTopLeftRadius: BAR_RADIUS,
    borderTopRightRadius: BAR_RADIUS,
  },
  notch: {
    position: 'absolute',
    left: 0,
    top: OVERHANG,
    width: NOTCH_R * 2,
    height: NOTCH_H,
    backgroundColor: colors.bg,
    borderBottomLeftRadius: NOTCH_R,
    borderBottomRightRadius: NOTCH_R,
  },
  glowLayer: {
    position: 'absolute',
    left: 0,
    top: CY - GLOW_SIZE / 2,
    width: GLOW_SIZE,
    height: GLOW_SIZE,
  },
  discLayer: {
    position: 'absolute',
    left: 0,
    top: CY - PILL_R,
    width: PILL_R * 2,
    height: PILL_R * 2,
  },
  disc: {
    width: PILL_R * 2,
    height: PILL_R * 2,
    borderRadius: PILL_R,
    backgroundColor: colors.accent,
  },
  row: {
    position: 'absolute',
    left: 0, right: 0,
    top: OVERHANG,
    height: BAR_H,
    flexDirection: 'row',
  },
  slot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    // Aligned to the disc's centre, not the bar's: the disc sits high in the
    // bar so the cut has room for its rounded bottom, and centring the icon in
    // the bar would leave it visibly low inside the disc.
    justifyContent: 'flex-start',
    paddingTop: CY - OVERHANG - ICON_SIZE / 2,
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
