import { Image, Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { CheckCircleIcon, CircleIcon, ForkKnifeIcon } from 'phosphor-react-native';

import { Card } from '../layout/card';
import { CARD_MOTION } from '../layout/card-motion';
import { CardActions } from '../ui/card-actions';
import { PinButton } from '../ui/pin-button';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';
import type { Food, NutritionField } from '@/types';

/** How many values a card shows. The rest are one tap away in the food's own window. */
const VALUES_PER_CARD = 4;

/**
 * A food's photo, name and its first values per 100 g — what every food card
 * leads with.
 *
 * Shared by the library card in Settings and the card in the food picker, so
 * a food looks like itself wherever it is listed. Values are taken in the
 * order the fields are defined — usually kcal, protein, carbs, fat — and only
 * the ones the food carries: a missing value is no data, not a zero.
 */
export function FoodSummary({
  food, fields, nameLines = 1,
}: {
  food: Food;
  fields: NutritionField[];
  /** How many lines the name may take. Two in the picker, where names run long. */
  nameLines?: number;
}) {
  const styles = useStyles();
  const words = useStrings().food;
  const shown = fields
    .filter((field) => food.per100g[field.id] !== undefined)
    .slice(0, VALUES_PER_CARD);

  return (
    <View style={styles.summary}>
      <View style={styles.head}>
        {food.imageUri ? (
          <Image source={{ uri: food.imageUri }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}>
            <ForkKnifeIcon size={16} color={colors.textFaint} />
          </View>
        )}
        <View style={styles.names}>
          <Text style={styles.name} numberOfLines={nameLines}>{food.name}</Text>
          <Text style={styles.per}>{words.perHundred}</Text>
        </View>
      </View>

      {/*
        Pills sized to their own contents, wrapping as they need to. A pill is
        a label, not a column: it should be as wide as what it says. The dot is
        the field's own colour, the same one its box wears on Today.
      */}
      {shown.length > 0 ? (
        <View style={styles.pillGrid}>
          {shown.map((field) => (
            <View key={field.id} style={styles.pill}>
              <View style={[styles.pillDot, { backgroundColor: field.color }]} />
              <Text style={styles.pillText} numberOfLines={1}>
                {words.fieldValue(field, food.per100g[field.id])}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.noValues}>{words.noValuesOnFood}</Text>
      )}
    </View>
  );
}

/**
 * A food in the library on Settings: its summary, and pin, edit and delete.
 *
 * **Content left, controls right, one row.** The whole summary opens the food;
 * the controls beside it do not, so a mistap on the row never deletes
 * anything.
 *
 * `animated` springs the card when it is pinned, unpinned or deleted. Off in
 * the full library, which only draws the rows on screen: a row fading in
 * every time it scrolls into view reads as the list loading, not moving.
 */
export function FoodCard({
  food, fields, pinned, onOpen, onTogglePin, onEdit, onDelete, animated = true,
}: {
  food: Food;
  fields: NutritionField[];
  pinned: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  onEdit: () => void;
  onDelete: () => void;
  animated?: boolean;
}) {
  const styles = useStyles();
  const words = useStrings().food.card;

  const card = (
    <Card>
      <View style={styles.card}>
        <Pressable
          style={styles.cardBody}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={words.details(food.name)}
        >
          <FoodSummary food={food} fields={fields} />
        </Pressable>

        <CardActions
          name={food.name}
          pinned={pinned}
          onTogglePin={onTogglePin}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </View>
    </Card>
  );

  return animated ? <Animated.View {...CARD_MOTION}>{card}</Animated.View> : card;
}

/**
 * A food in the picker: its summary, a pin, and — when choosing several — a
 * mark saying whether it is in.
 *
 * The whole card chooses the food; the pin beside it does not, so pinning
 * something on the way past never picks it by accident. A chosen card wears
 * the accent edge, which is what "this one" looks like everywhere else.
 */
export function FoodPickCard({
  food, fields, selected, pinned, multiple, onPress, onTogglePin,
}: {
  food: Food;
  fields: NutritionField[];
  selected: boolean;
  pinned: boolean;
  /** Choosing several: the card carries a tick that fills when it is in. */
  multiple: boolean;
  onPress: () => void;
  onTogglePin: () => void;
}) {
  const styles = useStyles();
  const words = useStrings().food.card;

  return (
    <View style={[styles.pick, selected && styles.pickSelected]}>
      <Pressable
        style={styles.pickBody}
        onPress={onPress}
        accessibilityRole={multiple ? 'checkbox' : 'button'}
        accessibilityState={multiple ? { checked: selected } : { selected }}
        accessibilityLabel={multiple ? food.name : words.choose(food.name)}
      >
        {multiple ? (
          <View style={styles.mark}>
            {selected ? (
              <CheckCircleIcon size={22} color={colors.accent} weight="fill" />
            ) : (
              <CircleIcon size={22} color={colors.textFaint} />
            )}
          </View>
        ) : null}
        <View style={styles.pickSummary}>
          <FoodSummary food={food} fields={fields} nameLines={2} />
        </View>
      </Pressable>

      <PinButton pinned={pinned} label={food.name} onPress={onTogglePin} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  summary: { gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  names: { flex: 1, gap: 1 },
  thumb: { width: 34, height: 34, borderRadius: t.radius.sm },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  name: { ...typography.row, fontWeight: '500', color: t.colors.text },
  per: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
  },
  pillDot: { width: 5, height: 5, borderRadius: 3 },
  pillText: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  noValues: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },

  /* --- library card --- */
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
  },
  cardBody: { flex: 1 },

  /* --- picker card --- */
  /*
    The same surface and edge as a library card, with the border always drawn
    so choosing a food changes its colour rather than its size — a card that
    grew a pixel when chosen would nudge every card below it.
  */
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingVertical: t.spacing.md,
    paddingLeft: t.spacing.md,
    paddingRight: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  pickSelected: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  pickBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  pickSummary: { flex: 1 },
  mark: { width: 26, alignItems: 'center' },
}));
