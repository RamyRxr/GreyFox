import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import Svg, {
  Circle, ClipPath, Defs, G, Path, TextPath, Text as SvgText,
} from 'react-native-svg';
import { FireIcon } from 'phosphor-react-native';

import type { Ring } from './progress-bars';
import { colors, makeStyles } from '@/theme';

/**
 * Parked, not deleted.
 *
 * Today draws one chart now — `ProgressBars` — because concentric arcs have
 * different circumferences, so two rings at the same fraction look nothing
 * alike and cannot be compared by eye. That is a decision about one panel, not
 * a judgement on the chart: this is still the better answer to "how is *this*
 * one going", and it is here for whatever asks that question next.
 *
 * `Ring` moved to `progress-bars.tsx` with the chart that is actually
 * rendered, and is re-exported here so this file still reads as its own.
 */
export type { Ring };

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * The diameter this chart wants, and gets unless the card is narrower.
 *
 * Fixed rather than grown from the ring count. Eight categories is the
 * practical ceiling for a day, and this size holds eight bands wide enough for
 * a full-size label — so the common case is one consistent chart rather than
 * one that changes size as categories are added. Past eight the bands thin and
 * the label thins with them, which is the honest trade: the alternative is a
 * circle that keeps growing off the side of the card.
 */
const PREFERRED_OUTER = 300;

/**
 * Diameter kept clear in the middle, for the flame.
 *
 * Tighter than it was: every point taken out of the hub is two points of band
 * shared between the rings, which is what lets eight of them still hold a
 * full-size label inside a smaller circle.
 */
const HUB = 44;
/** Air between neighbouring bands, so two arcs never read as one. */
const GAP = 3;
/** How long one ring takes to sweep round, and the stagger between them. */
const SWEEP_MS = 1100;
const STAGGER_MS = 130;
/**
 * The label's type size at full width, and the least it may shrink to.
 *
 * 12 is the app's floor for readable text and what eight or fewer categories
 * get. Past that the bands are genuinely too thin to write 12pt along, and a
 * word spilling out of its own stroke is less readable than a smaller word
 * inside it — so this is the one place the floor gives way, and it gives way
 * to a number rather than to nothing.
 */
const LABEL_SIZE = 12;
const MIN_LABEL_SIZE = 8;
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
  const styles = useStyles();

  /** How much room the card is actually giving this chart. */
  const [available, setAvailable] = useState(0);

  /*
    One size for the common case, and thinner type when there are too many.

    Growing the circle with the ring count meant the chart was a different size
    on every screen and eventually ran off the card. A fixed diameter that
    holds eight full-size labels covers a realistic day; past eight, the bands
    thin and the label thins to stay inside them.
  */
  const outer = Math.min(PREFERRED_OUTER, available > 0 ? available : PREFERRED_OUTER);
  const band = (outer - HUB) / 2 / Math.max(rings.length, 1);
  const stroke = Math.max(5, band - GAP);
  /* The type follows the band: as wide as it may be, never wider than it fits. */
  const labelSize = Math.min(LABEL_SIZE, Math.max(MIN_LABEL_SIZE, stroke - 1));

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
            labelSize={labelSize}
          />
        ))}

        {/*
          The hub. Gold, not the accent: reaching a target is an achievement,
          and the app keeps those two colours apart everywhere else.
        */}
        <View style={styles.hub} pointerEvents="none">
          <FireIcon size={20} color={colors.gold} weight="fill" />
        </View>
      </View>
      )}
    </View>
  );
}

/** The name, written along a ring, in one colour. */
function Label({
  text, size, pathId, fill,
}: {
  text: string;
  size: number;
  pathId: string;
  fill: string;
}) {
  return (
    <SvgText
      fill={fill}
      fontSize={size}
      fontWeight="700"
      // Nudges the baseline so the word sits centred in the band rather than
      // balanced on the line the band is drawn around.
      dy={size / 3}
      letterSpacing={0.8}
    >
      <TextPath href={`#${pathId}`} startOffset="1%">{text}</TextPath>
    </SvgText>
  );
}

/**
 * A wedge from the centre, measured clockwise from twelve o'clock.
 *
 * Used to cut the label into its over-colour and over-track halves. The radius
 * is deliberately generous — it only has to reach past the band being clipped,
 * and a wedge that stops short would trim the text as well as divide it.
 */
function wedge(centre: number, radius: number, fromDeg: number, toDeg: number): string {
  const point = (deg: number) => {
    // -90 so zero degrees is twelve o'clock rather than three.
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${centre + radius * Math.cos(rad)} ${centre + radius * Math.sin(rad)}`;
  };
  const large = toDeg - fromDeg > 180 ? 1 : 0;
  return `M ${centre} ${centre} L ${point(fromDeg)} A ${radius} ${radius} 0 ${large} 1 ${point(toDeg)} Z`;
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
  ring, index, outer, band, stroke, labelSize,
}: {
  ring: Ring;
  index: number;
  outer: number;
  band: number;
  stroke: number;
  labelSize: number;
}) {
  const styles = useStyles();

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
  const fitsAround = label.length * labelSize * LABEL_CHAR_W < circumference * 0.5;
  /*
    And it has to fit *across* the band, not only around it.

    A word written along a stroke thinner than the type spills out on both
    sides, which is worse than no label: it reads as a rendering fault rather
    than as a name. The bar view one swipe away carries every name at full
    size, so dropping one here loses nothing.
  */
  const fits = fitsAround && stroke >= MIN_LABEL_SIZE + 1;

  /*
    A full circle starting at **twelve o'clock**, running clockwise. Two arcs
    because SVG cannot describe a whole circle in one — an arc whose start and
    end are the same point is degenerate and renders nothing.

    It used to start at three, on the reasoning that twelve is where the arc
    begins and a word there would sit under the moving end of the stroke. That
    was the wrong call: starting at three puts the name down the side of the
    chart where it is read at ninety degrees, and the overlap it avoided is
    exactly the thing worth showing — how far the fill has got along its own
    label.
  */
  const pathId = `ring-label-${ring.id}`;
  const labelPath = [
    `M ${centre} ${centre - radius}`,
    `A ${radius} ${radius} 0 1 1 ${centre} ${centre + radius}`,
    `A ${radius} ${radius} 0 1 1 ${centre} ${centre - radius}`,
  ].join(' ');

  /*
    Two copies of the word, clipped against the fill.

    The part of the name lying over the coloured arc is dark; the part over the
    empty track is light. One colour cannot work for both — light text vanishes
    on a pale category colour and dark text vanishes on the dark track — and a
    halo or a shadow to cover both is a smudge at 12pt.

    Each copy is drawn in full and then cut to its half by a wedge, which is
    cheaper and more exact than trying to split the string at the right
    character: the boundary lands wherever the fill actually is, mid-letter
    included.
  */
  const filledId = `ring-filled-${ring.id}`;
  const emptyId = `ring-empty-${ring.id}`;
  const sweep = fraction * 360;

  return (
    <View style={styles.ring}>
      <Svg width={outer} height={outer}>
        <Defs>
          <Path id={pathId} d={labelPath} fill="none" />
          <ClipPath id={filledId}>
            <Path d={wedge(centre, outer, 0, Math.min(sweep, 359.9))} />
          </ClipPath>
          <ClipPath id={emptyId}>
            <Path d={wedge(centre, outer, Math.min(sweep, 359.9), 360)} />
          </ClipPath>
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

        {/*
          One copy, or two clipped ones.

          Splitting only makes sense when there is something on both sides of
          the boundary. A ring with nothing logged has no coloured part, and a
          wedge from 0° to 360° is degenerate — its start and end are the same
          point, so SVG draws no arc and the clip region comes out empty, which
          clipped the light copy away entirely and left an untouched ring with
          no name on it at all. A full ring has the opposite problem.

          So the two ends are drawn unclipped in the colour that is actually
          under them, and only the genuinely mixed case pays for clipping.
        */}
        {fits && sweep <= 0.5 ? (
          <Label text={label} size={labelSize} pathId={pathId} fill={colors.text} />
        ) : null}

        {fits && sweep >= 359.5 ? (
          <Label text={label} size={labelSize} pathId={pathId} fill={colors.onAccent} />
        ) : null}

        {fits && sweep > 0.5 && sweep < 359.5 ? (
          <>
            {/* Over the fill: dark, because every category colour is pale. */}
            <G clipPath={`url(#${filledId})`}>
              <Label text={label} size={labelSize} pathId={pathId} fill={colors.onAccent} />
            </G>
            {/* Over the empty track: light, against a dark inset. */}
            <G clipPath={`url(#${emptyId})`}>
              <Label text={label} size={labelSize} pathId={pathId} fill={colors.text} />
            </G>
          </>
        ) : null}
      </Svg>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  /* Centred, and the whole width — there is no legend competing for it now. */
  wrap: {
    alignItems: 'center',
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.lg,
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
    backgroundColor: t.colors.goldMuted,
  },
}));
