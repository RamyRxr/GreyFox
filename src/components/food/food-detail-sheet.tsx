import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ForkKnifeIcon, PencilSimpleIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { DetailHero } from '../layout/detail-hero';
import { EmptyState } from '../ui/empty-state';
import { SectionDivider } from '../layout/section-divider';
import { SheetFrame } from '../layout/sheet-frame';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';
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
  const styles = useStyles();
  const t = useStrings();
  const words = t.food.detail;

  const carried = food
    ? fields.filter((field) => food.per100g[field.id] !== undefined)
    : [];

  return (
    <SheetFrame
      visible={visible}
      // The name is a hero in the body, not chrome. See `DetailHero`.
      title={words.title}
      subtitle={t.food.perHundred}
      onClose={onClose}
      action={
        <Pressable
          onPress={onEdit}
          style={styles.headAction}
          accessibilityRole="button"
          accessibilityLabel={food ? t.food.edit(food.name) : words.editFood}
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
              <DetailHero name={food.name} meta={food.note ?? words.valuesPerHundred} />
            </View>
          </View>

          <SectionDivider
            label={t.food.perHundredTitle}
            icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
            value={carried.length > 0 ? String(carried.length) : undefined}
          />

          {carried.length === 0 ? (
            <Card>
              <EmptyState
                icon={<ForkKnifeIcon size={26} color={colors.textFaint} />}
                title={words.noValues}
                hint={words.noValuesHint}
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
                    {t.format.count(food.per100g[field.id])}
                  </Text>
                  <Text style={styles.unit}>{field.unit}</Text>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.note}>{words.note}</Text>
        </>
      ) : null}
    </SheetFrame>
  );
}

const useStyles = makeStyles((t) => ({
  headAction: {
    width: 40,
    height: 40,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  /* Thumbnail beside the name, not a portrait above it — the name leads. */
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg },
  heroText: { flex: 1 },
  image: { width: 72, height: 72, borderRadius: t.radius.lg },
  imageEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  card: {
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
  },
  rowDivided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.divider },
  dot: { width: 9, height: 9, borderRadius: 5 },
  name: { flex: 1, ...typography.row, color: t.colors.text },
  value: {
    ...typography.value,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: { ...typography.caption, color: t.colors.textMuted, minWidth: 26 },
  empty: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingVertical: t.spacing.xl,
  },
  note: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingTop: t.spacing.sm,
  },
}));
