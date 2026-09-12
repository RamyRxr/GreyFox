import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, TextPath, Text as SvgText } from 'react-native-svg';
import { FireIcon } from 'phosphor-react-native';

import { colors, spacing } from '@/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface Ring {
  id: string;
  label: string;
  color: string;
  /** What has been logged so far. */
  current: number;
  /** What is being aimed at. Rings are only drawn for a real target. */
  target: number;
  /** Printed after both numbers — "kcal", "g". */
  unit: string;
}

/**
 * The narrowest a band can be and still hold a label inside it.
 *
 * `LABEL_SIZE` plus the gap between bands. This is what drives the ring's
 * overall size now: with the label at the app's 12pt floor, a fixed 208pt ring
 * gave eight categories a 6pt band each and the words sat clean outside the
 * strokes they were meant to be written along. The ring grows with the number
 * of rings instead, up to whatever the card can give it.
 */
const MIN_BAND = 17;
/** As wide as this chart is ever allowed to get, whatever the card offers. */
const MAX_OUTER = 340;
/** The fallback before the first layout, so nothing renders at zero. */
const DEFAULT_OUTER = 208;
/**
 * Diameter kept clear in the middle.
 *
 * The rings used to divide the whole disc between them, so a fifth category
 * shrank the innermost one to a dot. Reserving the hub means the bands are
 * computed from what is actually left, and there is somewhere for the flame to
 * sit that does not overlap an arc.
 */
const HUB = 54;
/** Air between neighbouring bands, so two arcs never read as one. */
const GAP = 4;
/** How long one ring takes to sweep round, and the stagger between them. */
const SWEEP_MS = 1100;
const STAGGER_MS = 130;
/**
 * The curved label's type size, and roughly how wide one character is at it.
 *
 * 12 is the floor for readable text in this app; the ratio is a ratio, so the
 * width estimate follows the size up on its own.
 */
const LABEL_SIZE = 12;
const LABEL_CHAR_W = 0.62;

/**
 * Concentric progress rings — one per value with a target.
 *
 * Replaces a stacked bar that could only ever describe one thing: kcal against
 * its goal. Nutrition is several goals at once, and they are not parts of a
 * whole — 40 g of protein is not a slice of 2,400 kcal — so a bar divided
 * between them was the wrong shape for the data. Concentric rings say
 * "several independent races, each to its own finish", which is what this is.
 *
 * **The name rides the ring, and there is no legend.** A column of labels
 * beside the rings made the reader match colour to word and back again, and it
 * cost half the width — so the arcs were small and off to one side. Setting
 * each name into its own band with `TextPath` puts the word on the thing it
 * describes, and lets the rings be the centrepiece they are meant to be.
 *
 * The label starts at three o'clock and runs clockwise, which is where the arc
 * has most room: twelve o'clock is where progress starts, so a word there
 * would sit under the moving end of the stroke.
 */
export function ActivityRings({ rings }: { rings: Ring[] }) {
  /** How much room the card is actually giving this chart. */
  const [available, setAvailable] = useState(0);

  /*
    Size follows the ring count, capped by the room there is.

    Band width used to fall out of a fixed diameter, so each extra category
    made every stroke thinner — and once the label reached the app's 12pt
    floor, the thinner bands could no longer contain the word written along
    them. Working the other way round keeps the band wide enough to hold a
    label and lets the chart grow instead.
  */
  const wanted = HUB + rings.length * 2 * MIN_BAND;
  const outer = Math.min(
    wanted,
    MAX_OUTER,
    available > 0 ? available : DEFAULT_OUTER,
  );
  const band = (outer - HUB) / 2 / Math.max(rings.length, 1);
  const stroke = Math.max(5, band - GAP);

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}
    >
      {rings.length === 0 ? null : (
      <View style={[styles.plot, { width: outer, height: outer }]}>
        {rings.map((ring, index) => (
          <RingArc
            key={ring.id}
            ring={ring}
            index={index}
            outer={outer}
            band={band}
            stroke={stroke}
          />
        ))}

        {/*
          The hub. Gold, not the accent: reaching a target is an achievement,
          and the app keeps those two colours apart everywhere else.
        */}
        <View style={styles.hub} pointerEvents="none">
          <FireIcon size={24} color={colors.gold} weight="fill" />
        </View>
      </View>
      )}
    </View>
  );
}

/**
 * One ring, and the name written along it.
 *
 * The arc is rotated a quarter turn so it starts at twelve o'clock rather than
 * at three, because a progress arc that begins on the right reads as already
 * underway.
 *
 * It is capped at a full turn. Eating twice your protein goal is worth knowing,
 * but a ring that laps itself just looks like a ring that has not moved.
 */
function RingArc({
  ring, index, outer, band, stroke,
}: {
  ring: Ring;
  index: number;
  outer: number;
  band: number;
  stroke: number;
}) {
  const centre = outer / 2;
  const radius = centre - index * band - band / 2;
  const circumference = radius * 2 * Math.PI;
  const fraction = Math.min(ring.current / ring.target, 1);

  // Starts empty and sweeps to its value, so the ring draws itself in.
  const offset = useSharedValue(circumference);

  useEffect(() => {
    offset.value = withDelay(
      index * STAGGER_MS,
      withTiming(circumference * (1 - fraction), {
        duration: SWEEP_MS,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [circumference, fraction, index, offset]);

  const animated = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));

  const label = ring.label.toUpperCase();
  /*
    Drop the name rather than let it run into itself.

    An inner ring can be too short to hold its own word, and text that wraps
    round past its own start is unreadable in a way that no styling fixes.
    Half the circumference is the budget: a label is a label, not a caption.
  */
  const fitsAround = label.length * LABEL_SIZE * LABEL_CHAR_W < circumference * 0.5;
  /*
    And it has to fit *across* the band, not only around it.

    A word written along a stroke thinner than the type spills out on both
    sides, which is worse than no label: it reads as a rendering fault rather
    than as a name. The bar view one swipe away carries every name at full
    size, so dropping one here loses nothing.
  */
  const fits = fitsAround && stroke >= LABEL_SIZE + 1;

  /*
    A full circle starting at three o'clock, running clockwise. Two arcs
    because SVG cannot describe a whole circle in one — an arc whose start and
    end are the same point is degenerate and renders nothing.
  */
  const pathId = `ring-label-${ring.id}`;
  const labelPath = [
    `M ${centre + radius} ${centre}`,
    `A ${radius} ${radius} 0 1 1 ${centre - radius} ${centre}`,
    `A ${radius} ${radius} 0 1 1 ${centre + radius} ${centre}`,
  ].join(' ');

  return (
    <View style={styles.ring}>
      <Svg width={outer} height={outer}>
        <Defs>
          <Path id={pathId} d={labelPath} fill="none" />
        </Defs>

        {/* The track: the whole distance, so an arc reads as a fraction of it. */}
        <Circle
          cx={centre}
          cy={centre}
          r={radius}
          fill="none"
          stroke={colors.inset}
          strokeWidth={stroke}
        />
        <AnimatedCircle
          cx={centre}
          cy={centre}
          r={radius}
          fill="none"
          stroke={ring.color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animated}
          // Twelve o'clock, not three.
          originX={centre}
          originY={centre}
          rotation={-90}
        />

        {fits ? (
          <SvgText
            fill={colors.text}
            fontSize={LABEL_SIZE}
            fontWeight="700"
            // Nudges the baseline so the word sits centred in the band rather
            // than balanced on the line the band is drawn around.
            dy={LABEL_SIZE / 3}
            letterSpacing={0.8}
          >
            <TextPath href={`#${pathId}`} startOffset="1%">
              {label}
            </TextPath>
          </SvgText>
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  /* Centred, and the whole width — there is no legend competing for it now. */
  wrap: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  plot: { alignItems: 'center', justifyContent: 'center' },
  /* Every ring occupies the same box and is centred in it. */
  ring: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  hub: {
    position: 'absolute',
    width: HUB,
    height: HUB,
    borderRadius: HUB / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldMuted,
  },
});
