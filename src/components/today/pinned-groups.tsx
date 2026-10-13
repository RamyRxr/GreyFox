import { Fragment, ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig } from 'react-native-reanimated';
import { PushPinIcon } from 'phosphor-react-native';

import { CARD_MOTION } from '../layout/card-motion';
import { SectionDivider } from '../layout/section-divider';
import { usePinPartition } from '@/features/pins';
import { colors, makeStyles, typography } from '@/theme';
import type { PinKind } from '@/types';

interface Props<T extends { id: string }> {
  kind: PinKind;
  items: T[];
  /**
   * `pinned` is passed through so the card can render its own pin control.
   *
   * The card should carry `CARD_MOTION` itself — see the note on the list
   * below for why nothing here wraps it.
   */
  renderItem: (item: T, pinned: boolean) => ReactNode;
  pinnedLabel: string;
  restLabel: string;
  /** The mark beside the second rule's label. The first always carries the pin. */
  restIcon?: ReactNode;
  /** What the pinned half says while nothing is in it — how to put something there. */
  pinnedEmpty: string;
  /** What the second half says when everything has been pinned out of it. */
  restEmpty: string;
}

/**
 * A list split into what is pinned and everything else, with a rule between.
 *
 * **Both halves always show.** The headings used to appear only once
 * something was pinned, on the reasoning that "All" as the sole heading labels
 * nothing. But a pinned section that does not exist until you have found the
 * pin is a feature you can only discover by accident; an empty one, saying how
 * to fill it, teaches it.
 *
 * **The value is in the movement.** Pinning makes a card *travel* from where
 * it was into the pinned half, and everything it passes slides to make room —
 * the same spring as the pick-exercises window, because it is the same card.
 */
export function PinnedGroups<T extends { id: string }>({
  kind, items, renderItem, pinnedLabel, restLabel, restIcon, pinnedEmpty, restEmpty,
}: Props<T>) {
  const styles = useStyles();
  const { pinned, rest } = usePinPartition(kind, items);

  /*
    One flat keyed list — rules and hints included — not two lists side by side.

    This used to render the pinned cards and the rest as two separate arrays.
    React matches keys *within* an array, so a card that moved from one to the
    other was a different element: unmounted from the second list, mounted
    fresh in the first, and the layout spring had nothing to animate between.
    In one array the key is matched, the native view is moved, and the spring
    sees a view change position — which is the travel.

    Fragments rather than wrapper views for the same reason: the card's own
    animated view has to be the thing that moves.
  */
  const rows: ReactNode[] = [
    <Animated.View key="pinned-rule" layout={CARD_MOTION.layout} style={styles.rule}>
      <SectionDivider
        label={pinnedLabel}
        icon={<PushPinIcon size={13} color={colors.gold} weight="fill" />}
        value={pinned.length > 0 ? String(pinned.length) : undefined}
      />
    </Animated.View>,

    ...(pinned.length === 0
      ? [<Hint key="pinned-empty" text={pinnedEmpty} />]
      : []),

    ...pinned.map((item) => <Fragment key={item.id}>{renderItem(item, true)}</Fragment>),

    /*
      The split. Extra air above it, so the break between the two halves is
      wider than the gap between any two cards — the space says "new section"
      before the rule is even read.
    */
    <Animated.View key="rest-rule" layout={CARD_MOTION.layout} style={[styles.rule, styles.split]}>
      <SectionDivider
        label={restLabel}
        icon={restIcon}
        value={rest.length > 0 ? String(rest.length) : undefined}
      />
    </Animated.View>,

    ...rest.map((item) => <Fragment key={item.id}>{renderItem(item, false)}</Fragment>),

    ...(rest.length === 0
      ? [<Hint key="rest-empty" text={restEmpty} />]
      : []),
  ];

  /*
    The cards already on the list when the page opens arrive with the page,
    not one by one. Each card fades in as it mounts, which is right for a card
    that joins a list you are looking at — and fatal for the whole list at once.
    A group of 142 exercises started 142 fades together; every frame of them
    is a commit from the UI thread, and React's own commit of a tree that size
    kept losing the race to them until React Native gave up after 1,024 tries
    and aborted the app. `skipEntering` applies only to what is here when the
    list first mounts, so a card added later still fades in.
  */
  return (
    <LayoutAnimationConfig skipEntering>
      <View style={styles.list}>{rows}</View>
    </LayoutAnimationConfig>
  );
}

/** The line standing in for an empty half. */
function Hint({ text }: { text: string }) {
  const styles = useStyles();

  return (
    <Animated.Text
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(110)}
      layout={CARD_MOTION.layout}
      style={styles.hint}
    >
      {text}
    </Animated.Text>
  );
}

const useStyles = makeStyles((t) => ({
  list: { paddingBottom: t.spacing.xs },
  /* In line with the cards' own inset, so the rule spans exactly what it heads. */
  rule: { paddingHorizontal: t.spacing.md, marginBottom: t.spacing.sm },
  split: { marginTop: t.spacing.lg },
  hint: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: t.spacing.xl,
    paddingBottom: t.spacing.sm,
  },
}));
