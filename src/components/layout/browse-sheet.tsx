import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlusIcon } from 'phosphor-react-native';

import { SearchField } from '../ui/search-field';
import { useKeyboardHeight } from './keyboard-lift';
import { SheetFrame } from './sheet-frame';
import { WindowFrame } from './window-frame';
import { matchesQuery, rankMatches } from '@/lib';
import { useStrings } from '@/i18n';
import { colors, makeStyles, spacing, typography } from '@/theme';

interface Props<T> {
  visible: boolean;
  title: string;
  onClose: () => void;
  /**
   * Every item, already in the order they should appear — favourites first.
   *
   * Ordering is the caller's job because pinning is: `usePinFirst` is a hook
   * and this component should not have to know which kind of thing it is
   * showing in order to call it.
   */
  items: T[];
  keyOf: (item: T) => string;
  /**
   * What the thing is *called*. Matched first and on its own.
   *
   * Omit and every match is treated as a name match, which is the right
   * behaviour for a list with nothing else to search.
   */
  nameText?: (item: T) => string;
  /**
   * Everything else worth finding it by — a description, its ingredients, the
   * exercises inside it. Only reached when the name matches nothing.
   */
  searchText: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** Pinned below the list — a confirm bar for a picker. */
  footer?: ReactNode;
  placeholder?: string;
  emptyHint?: string;
  /**
   * Drawn above the empty line, when there is nothing at all to show.
   *
   * An empty list with one grey sentence in it reads as a failure; the same
   * sentence under a mark reads as a state the screen knows it is in.
   */
  emptyIcon?: ReactNode;
  /**
   * The line under the title. Defaults to "N in total".
   *
   * Worth overriding whenever the list is *of* something — "8 exercises"
   * says what you are looking at, where "8 in total" only says how many of
   * whatever-this-is there are.
   */
  subtitle?: string;
  /** A control beside the search field, for anything `onNew` does not cover. */
  action?: ReactNode;
  /**
   * A control centred under the search row — narrowing the list to one kind
   * of thing, such as the exercise picker's muscle groups.
   *
   * Under the search rather than beside it: the row beside the field is
   * already the field and the "+", and a third control there would squeeze
   * the one you type into. The filtering itself is the caller's — it hands
   * over `items` already narrowed — because only the caller knows what the
   * kinds are.
   */
  filter?: ReactNode;
  /**
   * Changing it puts the list back at the top — pass the filter's value.
   *
   * A list given new items keeps its scroll offset, so narrowing to Chest
   * after scrolling deep into the whole library landed partway down Chest
   * rather than on its first exercise. Only the virtualised list honours it;
   * it is the only kind a filter is used with.
   */
  resetKey?: string;
  /**
   * Makes the "+" beside the search: create a new one of whatever this is
   * browsing.
   *
   * It lives here rather than at the call sites because the button has to sit
   * exactly level with the search field, and the search field is this
   * component's. Three screens had written it out identically — same dashed
   * square, same icon, same label — and when the field's height changed, two
   * of them had to be found and edited and a third was added afterwards
   * carrying a copy of the old number.
   *
   * The moment you find out the thing you want is missing is while looking
   * for it, which is why this belongs beside the search rather than under
   * the list.
   */
  onNew?: () => void;
  /** What that button announces. Say what gets created — "New exercise". */
  newLabel?: string;
  /**
   * Opens as a window laid over what you were doing rather than as a
   * full-screen push.
   *
   * Which is right depends on what the list is *for*. Browsing the library
   * from Settings is somewhere you go and come back from — a push, with a back
   * caret. Picking things to add to what is already open is a step inside that
   * job, and leaving the screen to do it loses the thread.
   */
  window?: boolean;
  /** Only in `window` mode. See `WindowFrame`. */
  size?: 'fit' | 'tall' | 'full';
  /**
   * Controls in the window's head, before the close button.
   *
   * Only in `window` mode — `WindowFrame` has the slot and `SheetFrame` does
   * not. For things done to *the thing being browsed* rather than to one row
   * in it: renaming the group this list belongs to, deleting it. `action` is
   * the other one and is not the same slot — that sits beside the search
   * field and belongs to the list.
   */
  headActions?: ReactNode;
  /** Floats over the list — the Undo after deleting a row. See `WindowFrame`. */
  overlay?: ReactNode;
  /**
   * Draw only the rows on screen.
   *
   * For a list that can run to a thousand rows — the food library. Without it
   * every row is laid out the moment the list opens, and a thousand cards is a
   * window that freezes before it appears. With it the list is a `FlatList`
   * that lays out what is visible and a screen or two around it.
   *
   * Off for the short lists: an exercise library of fifty is cheap to draw
   * whole, and drawing it whole is what lets a pinned card *travel* to the top
   * on its spring — a virtualised row cannot.
   */
  virtualized?: boolean;
  /**
   * Anything the rows depend on besides the items themselves — which ones are
   * ticked, which are pinned. A virtualised list only redraws a row when its
   * data changes, so a tick that lives outside the item has to be named here
   * or it never appears.
   */
  extraData?: unknown;
}

/**
 * The whole list of something, with a search bar over it.
 *
 * The screen behind this shows five. Five is the right number for a screen you
 * are passing through, and the wrong one the moment you are actually looking
 * for something — so looking for something is a different surface, and this is
 * it.
 *
 * Search matches words, in any order, ignoring case and accents — "cheddar
 * cheese" finds "Cheese, cheddar" — and puts the best matches first. Not
 * fuzzy: a typo finds nothing rather than something surprising. See
 * `lib/search.ts`.
 *
 * **Names first, contents only as a fallback.** Searching the name and the
 * contents together looks reasonable and is quietly wrong: typing "arms"
 * returned the "Arms & Forearms" template *and* "Pull Day", because Pull Day's
 * description happens to read "back thickness first, arms after". The content
 * match is genuinely useful — you remember the meal with the chicken in it
 * long before you remember its name — so it is kept, but it only runs when no
 * name matched. Type a name and you get that name; type something no name
 * contains and the search widens rather than giving up.
 */
export function BrowseSheet<T>({
  visible, title, onClose, items, keyOf, nameText, searchText, renderItem, footer,
  placeholder: placeholderProp, emptyHint: emptyHintProp, emptyIcon, action, filter,
  resetKey, onNew, newLabel: newLabelProp, window: asWindow, size = 'fit', subtitle,
  headActions, overlay, virtualized, extraData,
}: Props<T>) {
  const styles = useStyles();
  const t = useStrings();
  const placeholder = placeholderProp ?? t.common.search;
  const emptyHint = emptyHintProp ?? t.ui.browse.nothingMatches;
  const newLabel = newLabelProp ?? t.ui.browse.createNew;
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();

  const [query, setQuery] = useState('');

  const listRef = useRef<FlatList<T>>(null);
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [resetKey]);

  const searching = query.trim().length > 0;

  /* Best name matches first, keeping the list's own order — pinned first — among equals. */
  const byName = rankMatches(items, nameText ?? searchText, query);

  /*
    Widen only when the narrow search found nothing at all. Merging the two
    would put content matches among name matches, which is the behaviour this
    replaced.
  */
  const shown = !searching || byName.length > 0
    ? byName
    : items.filter((item) => matchesQuery(searchText(item), query));

  /** True when the results are only there because the name search failed. */
  const widened = searching && byName.length === 0 && shown.length > 0;

  const header = (
    <View style={styles.searchWrap}>
      <View style={styles.searchRow}>
        <View style={styles.searchGrow}>
          <SearchField value={query} onChangeText={setQuery} placeholder={placeholder} />
        </View>
        {action}
        {onNew ? (
          <Pressable
            style={styles.add}
            onPress={onNew}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={newLabel}
          >
            <PlusIcon size={16} color={colors.accent} weight="bold" />
          </Pressable>
        ) : null}
      </View>
      {filter ? <View style={styles.filter}>{filter}</View> : null}
    </View>
  );

  const widenedNote = widened ? (
    <Text style={styles.widened}>{t.ui.browse.widened(query.trim())}</Text>
  ) : null;

  const emptyNote = (
    <View style={styles.emptyWrap}>
      {emptyIcon ? <View style={styles.emptyIcon}>{emptyIcon}</View> : null}
      <Text style={styles.empty}>{emptyHint}</Text>
    </View>
  );

  /*
    The virtualised list pads itself the way the frame's own scroll view
    would have: evenly inside a window, and clear of the gesture bar and the
    keyboard on a full-screen sheet.
  */
  const list = (
    <FlatList
      ref={listRef}
      data={shown}
      extraData={extraData}
      keyExtractor={keyOf}
      renderItem={({ item }) => <>{renderItem(item)}</>}
      ListHeaderComponent={widenedNote ?? undefined}
      ListEmptyComponent={emptyNote}
      ItemSeparatorComponent={Separator}
      contentContainerStyle={[
        asWindow ? styles.listWindow : styles.listSheet,
        !asWindow && { paddingBottom: spacing.xxl + insets.bottom + keyboard },
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      initialNumToRender={10}
      maxToRenderPerBatch={10}
      windowSize={9}
      removeClippedSubviews
    />
  );

  const body = virtualized ? list : (
    <>
      {/*
        Say so when the search widened. A result whose name does not contain
        what you typed looks like a bug unless the screen explains itself.
      */}
      {widenedNote}

      {shown.length === 0
        ? emptyNote
        : shown.map((item) => <View key={keyOf(item)}>{renderItem(item)}</View>)}
    </>
  );

  const close = () => { setQuery(''); onClose(); };

  if (asWindow) {
    return (
      <WindowFrame
        visible={visible}
        title={title}
        subtitle={subtitle ?? `${items.length} in total`}
        size={size}
        onClose={close}
        actions={headActions}
        header={header}
        footer={footer}
        overlay={overlay}
        scroll={!virtualized}
      >
        {body}
      </WindowFrame>
    );
  }

  return (
    <SheetFrame
      visible={visible}
      title={title}
      subtitle={subtitle ?? `${items.length} in total`}
      footer={footer}
      onClose={close}
      header={header}
      overlay={overlay}
      scroll={!virtualized}
    >
      {body}
    </SheetFrame>
  );
}

/** The gap between two rows of a virtualised list, as the frames space their contents. */
function Separator() {
  return <View style={{ height: spacing.md }} />;
}

const useStyles = makeStyles((t) => ({
  searchWrap: { paddingBottom: t.spacing.md },
  /* What `WindowFrame` and `SheetFrame` give their scroll views, for a list that is its own. */
  listWindow: { padding: t.spacing.lg },
  listSheet: { paddingHorizontal: t.spacing.xl, paddingTop: t.spacing.lg },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  searchGrow: { flex: 1 },
  filter: { paddingTop: t.spacing.sm },
  /* Square, and exactly as tall as the search field it stands beside. */
  add: {
    width: t.layout.searchOuter,
    height: t.layout.searchOuter,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.accent + '66',
  },
  /* Centred in whatever room the list would have had, not pinned to its top. */
  emptyWrap: { alignItems: 'center', justifyContent: 'center', gap: t.spacing.md, paddingVertical: t.spacing.xxl },
  emptyIcon: {
    width: 54, height: 54, borderRadius: 27,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  widened: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    textAlign: 'center',
    lineHeight: 15,
    paddingBottom: t.spacing.xs,
  },
  empty: {
    /* Capped, so a hint lands on two or three lines instead of one long one. */
    maxWidth: 280,
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingVertical: t.spacing.xxl,
  },
}));
