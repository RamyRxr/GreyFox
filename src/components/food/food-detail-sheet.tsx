import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ForkKnifeIcon, PencilSimpleIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { DetailHero } from '../layout/detail-hero';
import { EmptyState } from '../ui/empty-state';
import { SectionDivider } from '../layout/section-divider';
import { SheetFrame } from '../layout/sheet-frame';
import { colors, radius, spacing, typography } from '@/theme';
import type { Food, NutritionField } from '@/types';

interface Props {
  /**
   * Separate from `food` on purpose.
   *
   * Closing used to mean setting the subject to null, which emptied the sheet
   * in the same render that started its slide-out — so the animation played
   * over a blank screen with a blank title. The subject now outlives the
   * dismissal and only changes on the next open.
   */
  visible: boolean;
  food: Food | null;
  fields: NutritionField[];
  onClose: () => void;
  /** Opens the food form. Reading and changing are different intentions. */
  onEdit: () => void;
}

/**
 * Everything one food carries, per 100 g.
 *
 * The card on the screen behind shows four values because four is what fits on
 * a card. This shows all of them — whatever the user has defined, in the order
 * the fields themselves are in — because "what is actually in this" is the
 * question a card can only ever half-answer.
 *
 * A field the food has no figure for is left out rather than shown as zero.
 * "No data" and "none of it" are different facts, and printing 0 g of fat
 * against a food nobody measured is the app inventing a number.
 */
export function FoodDetailSheet({ visible, food, fields, onClose, onEdit }: Props) {
  const carried = food
    ? fields.filter((field) => food.per100g[field.id] !== undefined)
    : [];

  return (
    <SheetFrame
      visible={visible}
      // The name is a hero in the body, not chrome. See `DetailHero`.
      title="Food"
      subtitle="per 100 g"
      onClose={onClose}
      action={
        <Pressable
          onPress={onEdit}
          style={styles.headAction}
          accessibilityRole="button"
          accessibilityLabel={food ? `Edit ${food.name}` : 'Edit food'}
        >
          <PencilSimpleIcon size={17} color={colors.accent} />
        </Pressable>
      }
    >
      {food ? (
        <>
          <View style={styles.heroRow}>
            {food.imageUri ? (
              <Image source={{ uri: food.imageUri }} style={styles.image} />
            ) : (
              <View style={[styles.image, styles.imageEmpty]}>
                <ForkKnifeIcon size={26} color={colors.textFaint} />
              </View>
            )}
            <View style={styles.heroText}>
              <DetailHero name={food.name} meta={food.note ?? 'Values per 100 g'} />
            </View>
          </View>

          <SectionDivider
            label="Per 100 g"
            icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
            value={carried.length > 0 ? String(carried.length) : undefined}
          />

          {carried.length === 0 ? (
            <Card>
              <EmptyState
                icon={<ForkKnifeIcon size={26} color={colors.textFaint} />}
                title="No values yet"
                hint="Tap the pencil above to add what is on the label."
              />
            </Card>
          ) : (
            <View style={styles.card}>
              {carried.map((field, index) => (
                <View
                  key={field.id}
                  style={[styles.row, index > 0 && styles.rowDivided]}
                >
                  <View style={[styles.dot, { backgroundColor: field.color }]} />
                  <Text style={styles.name}>{field.name}</Text>
                  <Text style={styles.value}>
                    {food.per100g[field.id].toLocaleString()}
                  </Text>
                  <Text style={styles.unit}>{field.unit}</Text>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.note}>
            Stored per 100 g, the way a label is written. Logging a portion needs
            only its weight — the arithmetic happens on read.
          </Text>
        </>
      ) : null}
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  headAction: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  /* Thumbnail beside the name, not a portrait above it — the name leads. */
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  heroText: { flex: 1 },
  image: { width: 72, height: 72, borderRadius: radius.lg },
  imageEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowDivided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  dot: { width: 9, height: 9, borderRadius: 5 },
  name: { flex: 1, ...typography.row, color: colors.text },
  value: {
    ...typography.value,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: { ...typography.caption, color: colors.textMuted, minWidth: 26 },
  empty: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  note: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingTop: spacing.sm,
  },
});
