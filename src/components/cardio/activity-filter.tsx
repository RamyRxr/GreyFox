import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { shortName } from '@/lib';
import { makeStyles, typography } from '@/theme';

export interface FilterOption {
  /** Null is "All". */
  id: string | null;
  name: string;
}

interface Props {
  options: readonly FilterOption[];
  value: string | null;
  onChange: (id: string | null) => void;
}

/**
 * Narrower than this, a segment's label stops being readable — so below it
 * the row scrolls rather than squeezing, and never wraps onto a second line.
 */
const MIN_SEGMENT = 62;

/**
 * The Cardio tab's activity filter: All, then one segment per activity, **on
 * one line, always**.
 *
 * With the four default activities the five segments share the width
 * equally. More than fit — custom activities added — and the row scrolls
 * sideways instead; it never wraps, because a filter on two lines reads as two
 * filters. The look is the app's segmented control: a framed inset track with
 * the chosen segment in the accent.
 */
export function ActivityFilter({ options, value, onChange }: Props) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);

  const fits = width === 0 || options.length * MIN_SEGMENT <= width;

  const segments = options.map((option) => {
    const selected = option.id === value;
    return (
      <Pressable
        key={option.id ?? 'all'}
        onPress={() => onChange(option.id)}
        style={[styles.segment, fits ? styles.segmentEqual : styles.segmentScroll, selected && styles.selected]}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={option.id === null ? 'All activities' : option.name}
      >
        <Text style={[styles.label, selected && styles.selectedLabel]} numberOfLines={1}>
          {shortName(option.name)}
        </Text>
      </Pressable>
    );
  });

  return (
    <View
      style={styles.frame}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {fits ? (
        <View style={styles.track}>{segments}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.track}
        >
          {segments}
        </ScrollView>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  /* The outline, on a frame around the track — as the app's Segmented draws it. */
  frame: {
    borderRadius: t.radius.sm,
    borderWidth: 1,
    borderColor: t.colors.divider,
    backgroundColor: t.colors.inset,
    overflow: 'hidden',
  },
  track: { flexDirection: 'row', gap: 2, padding: 2 },
  segment: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentEqual: { flex: 1, paddingHorizontal: 4 },
  segmentScroll: { paddingHorizontal: 14 },
  selected: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  label: { ...typography.label, fontSize: 13, color: t.colors.textMuted },
  selectedLabel: { color: t.colors.accent, fontWeight: '600' },
}));
