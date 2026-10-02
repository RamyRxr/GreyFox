import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckIcon, PencilSimpleIcon } from 'phosphor-react-native';

import { formatCount } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { NutritionField } from '@/types';

/**
 * Four to a row.
 *
 * At eight values a single row gives each column about a dozen points, which
 * is narrower than the word "Protein". Four is the most that stays readable on
 * a phone, and it is why the card has the shape it does below.
 */
const PER_ROW = 4;

/** Dashes in one divider. Spread down whatever height the row turns out to be. */
const DASHES = 6;

interface Props {
  /** The columns, in the order the fields are defined. */
  fields: NutritionField[];
  /** The sums. A field with nothing in it reads as a dash, not as zero. */
  values: Record<string, number>;
  /**
   * Fields drawn faded — defined, but contributing nothing here.
   *
   * Only while the table is being edited: a value you *could* show, offered at
   * the weight of something that is not on yet.
   */
  faded?: string[];
  /** Makes each column a button. Given, the table is in edit mode. */
  onToggle?: (fieldId: string) => void;
  /** Puts the pencil on the card's corner. */
  onEdit?: () => void;
  editing?: boolean;
}

/**
 * A day, a meal or a portion, read as a table.
 *
 * The names across the top, each sum underneath its own name, separated by a
 * rule in that value's colour. Boxed chips put a border around every figure,
 * which made eight values read as eight separate things rather than as one
 * reading. A shared surface is what says "these are columns of the same
 * table" — and putting the colour in the rule keeps the tie back to the same
 * value's cell on Today without spending a border on it.
 *
 * **The card takes the shape of what is in it.** A rectangle holds four. A
 * fifth used to open a second full-width row with three columns of nothing in
 * it — a card two thirds empty, and the emptiness read as data missing rather
 * than as a value having been added. Instead the last row is only as wide as
 * it is full, centred under the one above: five values make a T, six a wider
 * one, and eight square the card off again.
 *
 * **One component, because they are one kind of number.** This shape was
 * written three times — the day total, what a meal comes to, what a portion
 * comes to — and had already drifted: two of them put the value above the name
 * and left the columns ragged against the left edge, so the same figure read
 * differently depending on which window you were in.
 */
export function ValueTable({
  fields, values, faded, onToggle, onEdit, editing,
}: Props) {
  const styles = useStyles();

  const rows: NutritionField[][] = [];
  for (let at = 0; at < fields.length; at += PER_ROW) {
    rows.push(fields.slice(at, at + PER_ROW));
  }

  const column = (field: NutritionField) => {
    const value = values[field.id];
    const dim = faded?.includes(field.id) ?? false;
    const body = (
      <>
        <Text style={styles.name} numberOfLines={1}>{field.name}</Text>
        <View style={[styles.rule, { backgroundColor: field.color }]} />
        <Text style={styles.value} numberOfLines={1}>
          {value === undefined ? '—' : formatCount(value, 0)}
          <Text style={styles.unit}> {field.unit}</Text>
        </Text>
      </>
    );

    if (!onToggle) return <View style={styles.column}>{body}</View>;

    return (
      <Pressable
        style={[styles.column, dim && styles.columnFaded]}
        onPress={() => onToggle(field.id)}
        accessibilityRole="button"
        accessibilityState={{ selected: !dim }}
        accessibilityLabel={`${field.name}, ${dim ? 'hidden' : 'shown'}. Tap to change.`}
      >
        {body}
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        {rows.map((row, index) => (
          <View
            key={row.map((field) => field.id).join()}
            style={[
              styles.row,
              index === 0 ? styles.rowFirst : styles.rowJoined,
              index === rows.length - 1 && styles.rowLast,
              row.length < PER_ROW && styles.rowPartial,
              row.length < PER_ROW && {
                width: `${(row.length / PER_ROW) * 100}%` as `${number}%`,
              },
            ]}
          >
            {row.map((field, at) => (
              <Fragment key={field.id}>
                {at > 0 ? <Dashes /> : null}
                {column(field)}
              </Fragment>
            ))}
          </View>
        ))}

        {/*
          On the corner rather than inside the card.

          A control laid in among the columns would take a column's worth of
          the row and read as one of the values. Sitting on the border it
          belongs to the card as a whole, which is what it acts on.
        */}
        {onEdit ? (
          <Pressable
            onPress={onEdit}
            hitSlop={10}
            style={[styles.corner, editing && styles.cornerOn]}
            accessibilityRole="button"
            accessibilityState={{ expanded: editing }}
            accessibilityLabel={
              editing ? 'Done choosing values' : 'Choose which values to show'
            }
          >
            {editing ? (
              <CheckIcon size={12} color={colors.onAccent} weight="bold" />
            ) : (
              <PencilSimpleIcon size={12} color={colors.accent} />
            )}
          </Pressable>
        ) : null}
      </View>

      {editing ? (
        <Text style={styles.hint}>
          Tap a value to show or hide it here. This changes the reading, not
          what was eaten.
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The divider between two columns.
 *
 * Drawn as a stack of small marks rather than as a dashed border: React Native
 * renders `borderStyle: 'dashed'` on a single edge as a solid line on Android,
 * which is exactly the platform this is built for.
 */
function Dashes() {
  const styles = useStyles();

  return (
    <View style={styles.dashes}>
      {Array.from({ length: DASHES }, (unused, at) => (
        <View key={at} style={styles.dash} />
      ))}
    </View>
  );
}

/**
 * Which values a table is showing, and whether that is being decided.
 *
 * Two lists rather than one, because the default is not a fixed set: a value
 * shows when there is actually something in it. `hidden` are the ones that
 * qualify and were switched off; `extra` are the ones that do not and were
 * switched on anyway — sodium on a meal of oats, so you can watch it stay at
 * zero. Storing the *exceptions* means the default keeps working as the
 * numbers change underneath it.
 *
 * Window state, not a column on the meal: this is a way of looking at
 * something, not a fact about it, and it starts from the default each time
 * precisely because the default is right nearly always.
 *
 * Returns the props for the table alongside the fields, so a caller spreads
 * one object instead of wiring five.
 */
export function useVisibleValues(
  fields: NutritionField[],
  values: Record<string, number>,
) {
  const [editing, setEditing] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [extra, setExtra] = useState<string[]>([]);

  const carries = (fieldId: string) => (values[fieldId] ?? 0) > 0;
  const shows = (fieldId: string) =>
    extra.includes(fieldId) || (carries(fieldId) && !hidden.includes(fieldId));

  const toggle = (fieldId: string) => {
    const on = shows(fieldId);
    if (carries(fieldId)) {
      setHidden((current) =>
        on ? [...current, fieldId] : current.filter((id) => id !== fieldId),
      );
    } else {
      setExtra((current) =>
        on ? current.filter((id) => id !== fieldId) : [...current, fieldId],
      );
    }
  };

  /*
    Everything while choosing, and everything before there is anything.

    An empty day or an empty meal shows the whole table reading dashes rather
    than nothing at all: it says what this will be measured in before it
    measures it, and a card that appears out of nowhere on the first food is a
    worse surprise than one that was always there.
  */
  const anything = fields.some((field) => shows(field.id));
  const shown = editing || !anything
    ? fields
    : fields.filter((field) => shows(field.id));

  return {
    shown,
    props: {
      faded: editing
        ? fields.filter((field) => !shows(field.id)).map((field) => field.id)
        : undefined,
      onToggle: editing ? toggle : undefined,
      onEdit: () => setEditing((current) => !current),
      editing,
    },
  };
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  /* Centred, so a short last row sits under the middle of the row above it. */
  card: { alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    paddingVertical: t.spacing.md,
    backgroundColor: t.colors.surface,
  },
  rowFirst: {
    borderTopLeftRadius: t.radius.lg,
    borderTopRightRadius: t.radius.lg,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  /* A hairline where one row meets the next, so the T reads as two steps. */
  rowJoined: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  /*
    Only a row that is not full is centred and narrowed.

    A full second row keeps `alignSelf: 'stretch'` from `row`: centring one
    with no width of its own would collapse it to the width of its contents,
    which is how eight values would have failed to square the card off again.
  */
  rowPartial: { alignSelf: 'center' },
  rowLast: {
    borderBottomLeftRadius: t.radius.lg,
    borderBottomRightRadius: t.radius.lg,
  },
  /*
    The padding lives on the column, not on the row.

    A row with side padding would make its columns narrower than the row above
    it by a fixed amount, so a half-width bottom row's columns would no longer
    line up under the top row's. On the column, every column is a true quarter
    of its row whatever the row's width.
  */
  column: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  /* Offered, not on: dim enough to read as absent, legible enough to choose. */
  columnFaded: { opacity: 0.35 },
  dashes: { width: 1, alignSelf: 'stretch', justifyContent: 'space-between' },
  dash: { width: 1, height: 3, backgroundColor: t.colors.divider },
  name: { ...typography.caption, fontSize: 13.5, color: t.colors.textSecondary },
  rule: { width: 22, height: 2, borderRadius: 1 },
  value: {
    fontSize: 17,
    fontWeight: '600',
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '400',
    color: t.colors.textSecondary,
  },
  /*
    Sits on the card's corner, over the border. Filled with the page background
    rather than the card's, so it reads as something resting on the edge rather
    than as a hole cut in it.
  */
  corner: {
    position: 'absolute',
    top: -9,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.accent + '66',
  },
  cornerOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  hint: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    lineHeight: 16,
    paddingHorizontal: t.spacing.xs,
  },
}));
