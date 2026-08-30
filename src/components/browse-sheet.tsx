import type { ReactNode } from 'react';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { MagnifyingGlassIcon } from 'phosphor-react-native';

import { SheetFrame } from './sheet-frame';
import { colors, radius, spacing, typography } from '@/theme';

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
  /** The text searched against — usually the name, sometimes more. */
  searchText: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  placeholder?: string;
  emptyHint?: string;
}

/**
 * The whole list of something, with a search bar over it.
 *
 * The screen behind this shows five. Five is the right number for a screen you
 * are passing through, and the wrong one the moment you are actually looking
 * for something — so looking for something is a different surface, and this is
 * it.
 *
 * Search is a plain case-insensitive substring match. Nothing here is a
 * catalogue of thousands; it is one person's foods, and fuzzy matching on a
 * list that size mostly produces surprises.
 */
export function BrowseSheet<T>({
  visible, title, onClose, items, keyOf, searchText, renderItem,
  placeholder = 'Search', emptyHint = 'Nothing matches that.',
}: Props<T>) {
  const [query, setQuery] = useState('');

  const needle = query.trim().toLowerCase();
  const shown = needle.length === 0
    ? items
    : items.filter((item) => searchText(item).toLowerCase().includes(needle));

  return (
    <SheetFrame
      visible={visible}
      title={title}
      subtitle={`${items.length} in total`}
      onClose={() => { setQuery(''); onClose(); }}
      header={
        <View style={styles.searchWrap}>
          <View style={styles.search}>
            <MagnifyingGlassIcon size={15} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={placeholder}
              placeholderTextColor={colors.textFaint}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel={placeholder}
            />
          </View>
        </View>
      }
    >
      {shown.length === 0 ? (
        <Text style={styles.empty}>{emptyHint}</Text>
      ) : (
        shown.map((item) => <View key={keyOf(item)}>{renderItem(item)}</View>)
      )}
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  searchWrap: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  searchInput: {
    flex: 1,
    ...typography.row,
    color: colors.text,
    paddingVertical: 10,
  },
  empty: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    paddingVertical: spacing.xxl,
  },
});
