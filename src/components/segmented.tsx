import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, typography } from '@/theme';

interface Props<T extends string> {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  /**
   * Stretch to fill the row.
   *
   * The stats screens use this: the control moved out of the cramped header
   * into its own row below the title, which gives each option a real tap
   * target instead of a 30px sliver.
   */
  full?: boolean;
}

/** Week / Month / Year style switch. Generic so it works for any string union. */
export function Segmented<T extends string>({ options, value, onChange, full }: Props<T>) {
  return (
    <View style={[styles.wrap, full && styles.wrapFull]}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            style={[styles.segment, full && styles.segmentFull, selected && styles.selected]}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>
              {option[0].toUpperCase() + option.slice(1)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    gap: 2,
    padding: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
    alignSelf: 'flex-start',
  },
  segment: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: 6 },
  wrapFull: { alignSelf: 'stretch' },
  segmentFull: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  selected: { borderWidth: 1, borderColor: colors.accent },
  label: { ...typography.label, color: colors.textMuted },
  selectedLabel: { color: colors.accent },
});
