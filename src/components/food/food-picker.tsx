import { useMemo, useState } from 'react';
import { ForkKnifeIcon } from 'phosphor-react-native';

import { BrowseSheet } from '../layout/browse-sheet';
import { Button } from '../ui/button';
import { FoodPickCard } from './food-card';
import { useRecentFoodIds } from '@/features/nutrition';
import { usePinnedIds, useTogglePin } from '@/features/pins';
import { useStrings } from '@/i18n';
import { pickingOrder } from '@/lib';
import { colors, makeStyles } from '@/theme';
import type { Food, NutritionField } from '@/types';

interface Props {
  visible: boolean;
  /**
   * The whole library, in the library's own order — `useFoods` as it comes.
   *
   * Not pre-sorted pinned-first: the picker does that itself, and holds the
   * order still once something is pinned in it. A list sorted by pins before
   * it arrived would move under the pin anyway.
   */
  foods: Food[];
  fields: NutritionField[];
  /**
   * Choose several (a meal) rather than one (a single food).
   *
   * One: tapping a card chooses it and closes the window. Several: each tap
   * ticks a card, and Done hands back everything ticked.
   */
  multiple?: boolean;
  /** What is chosen already: the food on the form, or the foods in the meal. */
  selectedIds: readonly string[];
  /** Hands back the chosen ids — one id, or every one ticked, in library order. */
  onPick: (ids: string[]) => void;
  onClose: () => void;
  /** The "+" beside the search: a food that is not in the library yet. */
  onAddFood?: () => void;
}

/**
 * Every food in the library, searchable — how a food is chosen anywhere food
 * is logged.
 *
 * It replaces a row of chips, one per food, that sat inside the windows for
 * logging a food and composing a meal. That was right for twenty foods and a
 * wall at a thousand: no search, and every chip laid out at once.
 *
 * **Pinned first, then what you ate recently, then the library.** With a
 * thousand foods the one you want is rarely found by scrolling — it is one you
 * pinned or one you had yesterday.
 *
 * **The order holds still from the first pin.** Pinning a food on the way past
 * changes its pin, not its place — a list that reshuffled under your thumb
 * would lose the spot you were reading. Until then the order follows the
 * data as it arrives: the window is often mounted at the moment it opens, when
 * its pin and meal queries have not answered yet, and an order frozen then
 * would be the library's plain order with nothing pinned or recent in it.
 *
 * Each card shows the food's first values per 100 g, so two foods with the
 * same name and different labels can be told apart before choosing. Only the
 * cards on screen are drawn — see `BrowseSheet`'s `virtualized`.
 */
export function FoodPicker({
  visible, foods, fields, multiple = false, selectedIds, onPick, onClose, onAddFood,
}: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.food.picker;
  const count = t.format.count(foods.length, 0);

  const pinnedIds = usePinnedIds('food');
  const recentIds = useRecentFoodIds();
  const togglePin = useTogglePin();

  /*
    The order, once something has been pinned in this window — null until then,
    so the list follows the live pins and meals. And, when choosing several,
    the ticks being drafted. Both reset when the window opens, while rendering
    rather than in an effect, which would draw a frame of the old state first.
  */
  const [wasVisible, setWasVisible] = useState(false);
  const [frozen, setFrozen] = useState<{ pinned: string[]; recent: string[] } | null>(null);
  const [draft, setDraft] = useState<string[]>([]);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setFrozen(null);
      setDraft([...selectedIds]);
    }
  }

  const order = frozen ?? { pinned: pinnedIds, recent: recentIds };
  /* Memoised: the picker stays mounted, hidden, under every food window, and re-sorting a thousand foods on each of their renders is waste. */
  const items = useMemo(
    () => pickingOrder(foods, order.pinned, order.recent),
    [foods, order.pinned, order.recent],
  );

  /* The first pin in this window fixes the order as it stands, before the pin moves anything. */
  const pin = (id: string) => {
    if (frozen === null) setFrozen({ pinned: pinnedIds, recent: recentIds });
    togglePin('food', id);
  };

  const toggle = (id: string) =>
    setDraft((current) => (current.includes(id)
      ? current.filter((chosen) => chosen !== id)
      : [...current, id]));

  /* In library order, so a meal's foods are listed the way the library lists them. */
  const finish = () => onPick(foods.filter((food) => draft.includes(food.id)).map((food) => food.id));

  return (
    <BrowseSheet
      window
      size="full"
      virtualized
      visible={visible}
      title={multiple ? words.chooseFoods : words.chooseFood}
      subtitle={words.subtitle(count, foods.length)}
      onClose={onClose}
      items={items}
      keyOf={(food) => food.id}
      searchText={(food) => food.name}
      placeholder={words.search(count)}
      emptyHint={onAddFood ? words.noMatchAdd : words.noMatch}
      emptyIcon={<ForkKnifeIcon size={24} color={colors.textFaint} />}
      onNew={onAddFood}
      newLabel={words.newFood}
      extraData={{ draft, pinnedIds }}
      renderItem={(food) => (
        <FoodPickCard
          food={food}
          fields={fields}
          multiple={multiple}
          selected={multiple ? draft.includes(food.id) : selectedIds.includes(food.id)}
          pinned={pinnedIds.includes(food.id)}
          onPress={() => (multiple ? toggle(food.id) : onPick([food.id]))}
          onTogglePin={() => pin(food.id)}
        />
      )}
      footer={
        multiple ? (
          <>
            <Button
              variant="secondary"
              label={t.common.cancel}
              onPress={onClose}
              style={styles.action}
            />
            <Button
              label={draft.length === 0 ? t.common.done : words.doneCount(draft.length)}
              onPress={finish}
              style={styles.action}
            />
          </>
        ) : undefined
      }
    />
  );
}

const useStyles = makeStyles(() => ({
  action: { flex: 1 },
}));
