import { ReactNode } from 'react';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { PinSectionLabel } from '../ui/pin-button';
import { usePinPartition } from '@/features/pins';
import type { PinKind } from '@/types';

interface Props<T extends { id: string }> {
  kind: PinKind;
  items: T[];
  /** `pinned` is passed through so the row can render its own pin control. */
  renderItem: (item: T, pinned: boolean) => ReactNode;
  pinnedLabel?: string;
  restLabel?: string;
}

/**
 * A list split into a pinned group and the rest.
 *
 * The value is entirely in the movement. Every row carries a layout
 * transition, so pinning something makes it *travel* from where it was to the
 * top of the list, and everything it passes slides down to make room. Without
 * that, the row vanishes from one place and appears in another, and you have
 * to find it again to confirm anything happened.
 *
 * This is the same idea as `layoutId` in the web original: React unmounts the
 * row from one branch and mounts it in another, but because the key is
 * unchanged and both positions are measured, Reanimated animates between them
 * as one object.
 *
 * The headings only appear once something is pinned. "All items" as the sole
 * heading on a screen labels nothing.
 */
export function PinnedGroups<T extends { id: string }>({
  kind, items, renderItem, pinnedLabel = 'Pinned', restLabel = 'All',
}: Props<T>) {
  const { pinned, rest, hasPins } = usePinPartition(kind, items);

  return (
    <>
      {hasPins ? <PinSectionLabel>{pinnedLabel}</PinSectionLabel> : null}

      {pinned.map((item) => (
        <Animated.View key={item.id} layout={LinearTransition.springify()}>
          {renderItem(item, true)}
        </Animated.View>
      ))}

      {hasPins && rest.length > 0 ? <PinSectionLabel>{restLabel}</PinSectionLabel> : null}

      {rest.map((item) => (
        <Animated.View key={item.id} layout={LinearTransition.springify()}>
          {renderItem(item, false)}
        </Animated.View>
      ))}
    </>
  );
}
