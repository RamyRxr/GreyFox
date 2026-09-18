import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';
import type { NutritionField } from '@/types';

interface Props {
  /** The columns, in the order the fields are defined. */
  fields: NutritionField[];
  /** The sums. A field with nothing in it reads as a dash, not as zero. */
  values: Record<string, number>;
  /**
   * Fields drawn faded — defined, but contributing nothing here.
   *
   * Only used while the table is being edited: a value you *could* show,
   * offered at the weight of something that is not on yet.
   */
  faded?: string[];
  /** Makes each column a button. Given, the table is in edit mode. */
  onToggle?: (fieldId: string) => void;
  /** A control sitting on the card's top-right corner. */
  action?: ReactNode;
}

/**
 * A day, a meal or a portion, read as a table.
 *
 * The names across the top, each sum underneath its own name, separated by a
 * rule in that value's colour. Boxed chips put a border around every figure,
 * which made eight values read as eight separate things rather than as one
 * reading. A shared header line is what says "these are columns of the same
 * table" — and putting the colour in the rule keeps the tie back to the same
 * value's cell on Today without spending a border on it.
 *
 * **One component, because they are one kind of number.** This shape was
 * written three times — the day total, what a meal comes to, what a portion
 * comes to — and had already drifted: two of them put the value above the name
 * and left the columns ragged against the left edge, so the same figure read
 * differently depending on which window you were in.
 *
 * Four to a row rather than one long line: at eight values a single row gives
 * each column about a dozen points, which is narrower than the word "Protein".
 */
export function ValueTable({ fields, values, faded, onToggle, action }: Props) {
  return (
    <View style={styles.card}>
      {fields.map((field) => {
        const value = values[field.id];
        const dim = faded?.includes(field.id) ?? false;

        const body = (
          <>
            <Text style={styles.name} numberOfLines={1}>{field.name}</Text>
            <View style={[styles.rule, { backgroundColor: field.color }]} />
            <Text style={styles.value} numberOfLines={1}>
              {value === undefined ? '—' : Math.round(value).toLocaleString()}
              <Text style={styles.unit}> {field.unit}</Text>
            </Text>
          </>
        );

        if (!onToggle) {
          return (
            <View key={field.id} style={styles.column}>{body}</View>
          );
        }

        return (
          <Pressable
            key={field.id}
            style={[styles.column, dim && styles.columnFaded]}
            onPress={() => onToggle(field.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: !dim }}
            accessibilityLabel={`${field.name}, ${dim ? 'hidden' : 'shown'}. Tap to change.`}
          >
            {body}
          </Pressable>
        );
      })}

      {/*
        On the corner rather than inside the card.

        A control laid in among the columns would take a column's worth of the
        row and read as one of the values. Sitting on the border it belongs to
        the card as a whole, which is what it acts on.
      */}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    // No `overflow: hidden` — the corner control hangs over the edge.
  },
  /* Four to a row. `flexBasis` decides the count; `flexGrow` fills a short row. */
  column: { flexGrow: 1, flexBasis: '25%', alignItems: 'center', gap: 4 },
  /* Offered, not on: dim enough to read as absent, legible enough to choose. */
  columnFaded: { opacity: 0.35 },
  name: { ...typography.caption, fontSize: 13.5, color: colors.textSecondary },
  rule: { width: 22, height: 2, borderRadius: 1 },
  value: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  action: { position: 'absolute', top: -9, right: -4 },
});
