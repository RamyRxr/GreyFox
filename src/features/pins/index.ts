import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/pins';
import type { PinKind } from '@/types';

export function useTogglePin() {
  return guard(repo.togglePin);
}

/** The pinned ids for one kind, in pin order. */
export function usePinnedIds(kind: PinKind): string[] {
  const rows = useRows(repo.pinsQuery());
  return useMemo(() => repo.groupPins(rows)[kind], [rows, kind]);
}

/**
 * Splits a list into what is pinned and what is not.
 *
 * Pinned items keep the order they were pinned in; the rest keep whatever
 * order they arrived in. Neither list is re-sorted, because a list that
 * rearranges itself is a list you have to re-read every time you open it —
 * which is the opposite of what pinning is for.
 *
 * Returning two arrays rather than one sorted array is deliberate: the caller
 * needs to know where the boundary is so it can label the sections. A single
 * array would force every screen to recompute the split it already did here.
 */
export function usePinPartition<T extends { id: string }>(
  kind: PinKind,
  items: T[],
): { pinned: T[]; rest: T[]; hasPins: boolean } {
  const pinnedIds = usePinnedIds(kind);

  return useMemo(() => {
    if (pinnedIds.length === 0) {
      return { pinned: [], rest: items, hasPins: false };
    }

    const byId = new Map(items.map((item) => [item.id, item]));
    // Walk the pinned ids rather than filtering the items, so pin order wins
    // over list order. An id whose item has since been deleted is skipped.
    const pinned = pinnedIds
      .map((id) => byId.get(id))
      .filter((item): item is T => item !== undefined);

    const pinnedSet = new Set(pinned.map((item) => item.id));
    const rest = items.filter((item) => !pinnedSet.has(item.id));

    return { pinned, rest, hasPins: pinned.length > 0 };
  }, [pinnedIds, items]);
}

/**
 * The same list, pinned items first.
 *
 * For places that show one flat run of things and have no room for section
 * headings — the chip rows in the meals sheet, the quick-start buttons on
 * Today. Pinning is worth almost nothing on a settings screen you visit once;
 * it earns its keep here, where the thing you reach for daily ends up under
 * your thumb instead of four chips along.
 */
export function usePinFirst<T extends { id: string }>(kind: PinKind, items: T[]): T[] {
  const { pinned, rest } = usePinPartition(kind, items);
  return useMemo(() => [...pinned, ...rest], [pinned, rest]);
}
