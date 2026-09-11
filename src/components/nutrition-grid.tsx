import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';
import type { NutritionField } from '@/types';

interface Props {
  fields: NutritionField[];
  /** Field id -> the number to show. A field with no entry is not drawn. */
  values: Record<string, number>;
  /** Rounds before printing. Food values are per 100 g and can be fractional. */
  round?: boolean;
}

/**
 * A food's or a meal's values, as a grid of tiles.
 *
 * This replaced a flat list of rows — `dot · name · value · unit` — that both
 * detail sheets carried their own identical copy of. It had two problems, and
 * they were the same problem twice: **nothing had any weight.** The name, the
 * number and the unit were all 14pt regular, so a panel answering "how much
 * protein" gave equal billing to the word "Protein" and to the number beside
 * it. And the unit sat in its own `minWidth: 26` column, which left a ragged
 * gap after every short unit and pushed the number away from the thing that
 * gives it meaning.
 *
 * A value is a number, so the number leads: it is the largest thing in the
 * tile, the name sits above it as a quiet label, and the unit tucks against
 * the number where it belongs. Two per row, because these are read by
 * comparison — you scan a nutrition panel, you do not read it top to bottom.
 *
 * Deliberately unit-agnostic. Nothing here knows what kcal is or that protein
 * is special; the fields are user-defined and any assumption about which exist
 * would break the first time one is renamed.
 */
export function NutritionGrid({ fields, values, round = false }: Props) {
  const present = fields.filter((field) => values[field.id] !== undefined);
  if (present.length === 0) return null;

  return (
    <View style={styles.grid}>
      {present.map((field) => {
        const raw = values[field.id];
        const shown = round ? Math.round(raw) : raw;
        return (
          <View key={field.id} style={styles.tile}>
            <View style={styles.head}>
              <View style={[styles.dot, { backgroundColor: field.color }]} />
              <Text style={styles.name} numberOfLines={1}>{field.name}</Text>
            </View>
            {/*
              Baseline-aligned, not centred: the unit should sit on the
              number's feet the way it does in print, rather than floating
              beside its middle.
            */}
            <View style={styles.figure}>
              <Text style={styles.value} numberOfLines={1}>
                {shown.toLocaleString()}
              </Text>
              <Text style={styles.unit}>{field.unit}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  /*
    Two to a row, and a lone odd one stretches to fill rather than sitting at
    half width with a hole beside it.
  */
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
    borderTopColor: colors.edgeHighlight,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  name: { flex: 1, ...typography.caption, fontSize: 11, color: colors.textMuted },
  figure: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  value: {
    ...typography.statValue,
    fontSize: 20,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: { ...typography.caption, fontSize: 11, color: colors.textMuted },
});
