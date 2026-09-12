import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';

import { ActivityRings, type Ring } from './activity-rings';
import { ProgressBars } from './progress-bars';
import { SwipeDeck } from './swipe-deck';
import { colors, spacing, typography } from '@/theme';

/** The views, in the order they are paged through. */
const VIEWS = ['rings', 'bars'] as const;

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
 * **It wraps.** Two views and a loop means either arrow always does something,
 * and there is no dead edge to discover. With a fixed list the last page would
 * have to grey one arrow out, which is a control explaining its own
 * limitations.
 *
 * Arrows *and* a swipe, deliberately. The swipe is the better gesture and is
 * invisible; the arrows are what say the second chart exists at all.
 */
export function ProgressDeck({ rings, title }: { rings: Ring[]; title: string }) {
  const [index, setIndex] = useState(0);

  if (rings.length === 0) return null;

  const step = (direction: -1 | 1) =>
    // `+ VIEWS.length` before the modulo: JavaScript's `%` keeps the sign of
    // the left operand, so -1 % 2 is -1 rather than 1 and stepping back off
    // the first page would land nowhere.
    setIndex((current) => (current + direction + VIEWS.length) % VIEWS.length);

  const viewAt = (offset: -1 | 0 | 1) =>
    VIEWS[(index + offset + VIEWS.length) % VIEWS.length];

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>

      <View style={styles.stage}>
        <SwipeDeck
          page={index}
          onStep={step}
          renderPage={(offset) =>
            viewAt(offset) === 'rings'
              ? <ActivityRings rings={rings} />
              : <ProgressBars rings={rings} />
          }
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
        {VIEWS.map((view, at) => (
          <View key={view} style={[styles.dot, at === index && styles.dotOn]} />
        ))}
      </View>
    </View>
  );
}

function Arrow({ side, onPress }: { side: 'left' | 'right'; onPress: () => void }) {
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

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  title: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    paddingTop: spacing.sm,
  },
  stage: { justifyContent: 'center' },
  arrow: {
    position: 'absolute',
    // Centred on the chart's own height, whatever that turns out to be.
    top: '50%',
    marginTop: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  arrowLeft: { left: 6 },
  arrowRight: { right: 6 },
  /*
    Air above as well as below.

    The dots had padding underneath and none above, so they sat hard against
    the bottom of the chart and read as part of it rather than as a control
    describing it.
  */
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.divider,
  },
  dotOn: { backgroundColor: colors.accent, width: 14 },
});
