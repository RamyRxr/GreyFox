import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import { ActivityRings, type Ring } from './activity-rings';
import { HoursPie } from './hours-pie';
import { ProgressBars } from './progress-bars';
import { SwipeDeck } from '../ui/swipe-deck';
import type { Segment } from './stacked-bar';
import { colors, makeStyles, typography } from '@/theme';

/**
 * **Parked, not deleted.** Today renders `ProgressBars` directly now — one
 * chart rather than three swiped between. Nothing imports this file; it is
 * kept whole, with `ActivityRings` and `HoursPie`, so bringing the deck back
 * is a decision rather than a rewrite.
 */

/**
 * The views, in the order they are paged through.
 *
 * The pie is only in the deck when the caller hands over slices — see below
 * for why that is Hours and nothing else.
 */
const BASE_VIEWS = ['rings', 'bars'] as const;
type DeckView = (typeof BASE_VIEWS)[number] | 'pie';

/**
 * The same targets, two ways, swiped between.
 *
 * They answer different questions about one set of numbers, which is why both
 * earn a place rather than one replacing the other. The rings are several
 * independent races, each to its own finish — good for "how is *this* one
 * going". The bars are one length shared by every category — good for "which
 * am I furthest behind on", which the rings genuinely cannot show, because
 * concentric arcs have different circumferences and two at the same fraction
 * look nothing alike.
 *
 * Hours gets a third: the day as one divided circle, which is the only view
 * that treats these numbers as parts of a whole rather than as goals.
 *
 * **It wraps.** A loop means either arrow always does something, and there is
 * no dead edge to discover. With a fixed list the last page would have to grey
 * one arrow out, which is a control explaining its own limitations.
 *
 * Arrows *and* a swipe, deliberately. The swipe is the better gesture and is
 * invisible; the arrows are what say the second chart exists at all.
 */
export function ProgressDeck({
  rings, title, slices, sliceTotal,
}: {
  rings: Ring[];
  title: string;
  /**
   * The day divided into parts, if this domain has a whole to divide.
   *
   * Hours does: a day is exactly 24 of them, so the parts sum to something
   * real and the unclaimed remainder is worth drawing. Nutrition does not —
   * grams of protein are not a slice of anything — so it passes nothing and
   * the deck simply has one page fewer.
   */
  slices?: Segment[];
  sliceTotal?: number;
}) {
  const styles = useStyles();

  const [index, setIndex] = useState(0);

  if (rings.length === 0) return null;

  const views: DeckView[] = slices ? [...BASE_VIEWS, 'pie'] : [...BASE_VIEWS];

  const step = (direction: -1 | 1) =>
    // `+ views.length` before the modulo: JavaScript's `%` keeps the sign of
    // the left operand, so -1 % 2 is -1 rather than 1 and stepping back off
    // the first page would land nowhere.
    setIndex((current) => (current + direction + views.length) % views.length);

  const viewAt = (offset: -1 | 0 | 1) =>
    views[(index + offset + views.length) % views.length];

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>

      <View style={styles.stage}>
        <SwipeDeck
          page={index}
          onStep={step}
          renderPage={(offset) => {
            const view = viewAt(offset);
            if (view === 'rings') return <ActivityRings rings={rings} />;
            if (view === 'bars') return <ProgressBars rings={rings} />;
            return <HoursPie slices={slices ?? []} total={sliceTotal ?? 24} />;
          }}
        />

        {/*
          Over the charts, not under them. Put below, the arrows would push the
          chart up and read as belonging to whatever came next; at the middle
          of each edge they read as "there is more this way", which is what
          they mean.
        */}
        <Arrow side="left" onPress={() => step(-1)} />
        <Arrow side="right" onPress={() => step(1)} />
      </View>

      <View style={styles.dots}>
        {views.map((view, at) => (
          <View key={view} style={[styles.dot, at === index && styles.dotOn]} />
        ))}
      </View>
    </View>
  );
}

function Arrow({ side, onPress }: { side: 'left' | 'right'; onPress: () => void }) {
  const styles = useStyles();

  const Icon = side === 'left' ? CaretLeftIcon : CaretRightIcon;
  return (
    <Pressable
      style={[styles.arrow, side === 'left' ? styles.arrowLeft : styles.arrowRight]}
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={side === 'left' ? 'Previous chart' : 'Next chart'}
    >
      <Icon size={14} color={colors.textSecondary} weight="bold" />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: 4 },
  title: {
    ...typography.caption,
    fontSize: 14,
    color: t.colors.textMuted,
    textAlign: 'center',
    paddingTop: t.spacing.sm,
  },
  stage: { justifyContent: 'center' },
  arrow: {
    position: 'absolute',
    // Centred on the t.chart's own height, whatever that turns out to be.
    top: '50%',
    marginTop: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  arrowLeft: { left: 6 },
  arrowRight: { right: 6 },
  /*
    Air above as well as below.

    The dots had padding underneath and none above, so they sat hard against
    the bottom of the t.chart and read as part of it rather than as a control
    describing it.
  */
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    paddingTop: t.spacing.md,
    paddingBottom: t.spacing.md,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: t.colors.divider,
  },
  dotOn: { backgroundColor: t.colors.accent, width: 14 },
}));
