import { useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SquaresFourIcon } from 'phosphor-react-native';

import { KindIcon } from './kind-icon';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioKind } from '@/types';

export interface FilterOption {
  /** Null is "All". */
  id: string | null;
  name: string;
  /** Which icon the chip wears — the same one as the activity's card. Omitted for "All". */
  kind?: CardioKind;
}

interface Props {
  options: readonly FilterOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  /**
   * The page's side padding. The row bleeds out to the screen's edges by this
   * much and pads its first and last chip back in, so chips scroll off the
   * edge of the phone rather than being cut at an invisible margin.
   */
  bleed: number;
}

/** How far from the left edge a chosen chip is brought, so the one before it still shows. */
const REVEAL = 24;

/**
 * The Cardio tab's activity filter: All, then a chip per activity, in one
 * row that scrolls.
 *
 * **Chips, not segments.** It was a segmented control — five equal cells in a
 * framed track — and that shape is for a handful of fixed options of similar
 * length. Activities are neither: they are user-defined, there can be more of
 * them than fit, and "Trail running" had to be cut to "Trail" to fit a cell
 * the same width as "All". A chip is as wide as its own name, so nothing is
 * shortened, and a row of them scrolls naturally when there are more.
 *
 * Each chip wears its activity's icon, the one on that activity's card below,
 * so the filter and the list it filters read as the same set of things.
 * The chosen chip is a solid accent pill, the same "chosen" as the app's
 * segmented control, and it scrolls itself into view.
 */
export function ActivityFilter({ options, value, onChange, bleed }: Props) {
  const styles = useStyles();
  const t = useStrings();

  /* The instance, not the component: since React Native 0.88 `ScrollView` is a function component. */
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  /** Where each chip starts along the row, measured by layout. */
  const starts = useRef<Record<string, number>>({});

  const choose = (option: FilterOption) => {
    onChange(option.id);
    const x = starts.current[option.id ?? 'all'];
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - REVEAL), animated: true });
  };

  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -bleed }}
      contentContainerStyle={[styles.row, { paddingHorizontal: bleed }]}
      accessibilityRole="tablist"
    >
      {options.map((option) => {
        const key = option.id ?? 'all';
        const selected = option.id === value;
        const tint = selected ? colors.onAccent : colors.textMuted;
        return (
          <Pressable
            key={key}
            onPress={() => choose(option)}
            onLayout={(event) => { starts.current[key] = event.nativeEvent.layout.x; }}
            style={({ pressed }) => [
              styles.chip,
              selected && styles.chipSelected,
              pressed && !selected && styles.chipPressed,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.id === null ? t.cardio.tab.allActivities : option.name}
          >
            <View style={styles.icon}>
              {option.kind ? (
                <KindIcon kind={option.kind} size={16} color={tint} weight={selected ? 'fill' : 'regular'} />
              ) : (
                <SquaresFourIcon size={16} color={tint} weight={selected ? 'fill' : 'regular'} />
              )}
            </View>
            <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
              {option.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', gap: t.spacing.sm, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    // 40pt tall with the border, which is the smallest target that is not mistapped.
    minHeight: 40,
    paddingLeft: 12,
    paddingRight: 15,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.divider,
    backgroundColor: t.colors.surface,
  },
  chipSelected: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  chipPressed: { backgroundColor: t.colors.inset },
  /* A fixed box, so a filled and an outlined glyph take the same room. */
  icon: { width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  label: { ...typography.label, fontSize: 14, fontWeight: '500', color: t.colors.textSecondary },
  labelSelected: { color: t.colors.onAccent, fontWeight: '700' },
}));
