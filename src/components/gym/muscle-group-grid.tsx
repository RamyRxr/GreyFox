import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  ArrowDownIcon, ArrowUpIcon, BarbellIcon, CaretRightIcon, PlusIcon,
} from 'phosphor-react-native';

import { CARD_MOTION } from '../layout/card-motion';
import { useStrings } from '@/i18n';
import { categoryColors, colors, innerEdge, makeStyles, typography } from '@/theme';
import type { MuscleGroup } from '@/types';

interface Props {
  groups: MuscleGroup[];
  /** Exercise count per group id. */
  counts: Record<string, number>;
  onSelect: (groupId: string) => void;
  onMove: (groupId: string, direction: -1 | 1) => void;
  /**
   * Adds a group, from a cell at the end of the grid.
   *
   * Optional: the Gym tab draws this same grid to navigate by, and a "new
   * group" tile there would be a settings control on a browsing screen.
   */
  onAdd?: () => void;
}

/**
 * Every muscle group, two to a row, in the order the Gym tab shows them.
 *
 * **All of them, with no "see all".** A preview plus a link is the right shape
 * for a list that grows without limit — templates, exercises, foods. Muscle
 * groups are not that list: there are seven of them, they are the same seven
 * next month, and the whole point of the section is the *order*. Showing three
 * and hiding the rest behind a tap meant the one thing you came to do could
 * not be done without opening a second screen, and the second screen was a
 * copy of the first.
 *
 * **Two columns, and the odd one out fills the row.** That falls out of
 * `flexBasis: 47%` plus `flexGrow: 1` rather than any index arithmetic — a
 * lone card on the last row simply grows into the space its missing neighbour
 * would have taken, and adding an eighth group needs no code change.
 *
 * **The arrows sit on the card, not under it.** They used to be a separate row
 * of buttons below each card, which doubled the height of the grid and left
 * every cell with a pair of controls floating beneath it, attached to nothing.
 * Overlaid on the tile they read as belonging to the group they move.
 */
export function MuscleGroupGrid({ groups, counts, onSelect, onMove, onAdd }: Props) {
  const styles = useStyles();
  const words = useStrings().gym.grid;

  return (
    <View style={styles.grid}>
      {groups.map((group, index) => (
        <GroupCard
          key={group.id}
          group={group}
          count={counts[group.id] ?? 0}
          position={index + 1}
          colour={categoryColors[index % categoryColors.length]}
          isFirst={index === 0}
          isLast={index === groups.length - 1}
          onPress={() => onSelect(group.id)}
          onMoveUp={() => onMove(group.id, -1)}
          onMoveDown={() => onMove(group.id, 1)}
        />
      ))}

      {/*
        The last cell, shaped like the others and drawn as an outline.

        A full-width "Add group" button under the grid would have been the
        easy version and the wrong one: it reads as an action on the section,
        where this reads as the empty slot at the end of a set of tiles —
        which is what adding a group actually is. Dashed and unfilled so it
        is plainly a place for one rather than a group called "+".
      */}
      {onAdd ? (
        <Animated.View style={styles.cell} layout={CARD_MOTION.layout}>
          <Pressable
            style={styles.add}
            onPress={onAdd}
            accessibilityRole="button"
            accessibilityLabel={words.addGroupLabel}
          >
            <View style={styles.addMark}>
              <PlusIcon size={18} color={colors.accent} weight="bold" />
            </View>
            <Text style={styles.addLabel}>{words.addGroup}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

function GroupCard({
  group, count, position, colour, isFirst, isLast, onPress, onMoveUp, onMoveDown,
}: {
  group: MuscleGroup;
  count: number;
  position: number;
  colour: string;
  isFirst: boolean;
  isLast: boolean;
  onPress: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const styles = useStyles();
  const t = useStrings();

  return (
    <Animated.View style={styles.cell} layout={CARD_MOTION.layout}>
      <Pressable
        style={styles.card}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t.gym.grid.tileLabel(group.name, count, position)}
      >
        {/*
          An identity tile rather than a photo. A muscle group has no image and
          inventing a stock one for each would be seven assets that say
          nothing; the initial in the group's own colour is derived from real
          data and tells them apart at a glance.
        */}
        <View style={[styles.tile, { backgroundColor: colour + '1f' }]}>
          <Text style={[styles.initial, { color: colour }]}>
            {group.name.charAt(0).toUpperCase()}
          </Text>

          {/* The position, because the order is what this grid is for. */}
          <View style={styles.rank}>
            <Text style={styles.rankText}>{position}</Text>
          </View>
        </View>

        <View style={styles.foot}>
          <View style={styles.names}>
            <Text style={styles.name} numberOfLines={1}>{group.name}</Text>
            <View style={styles.countRow}>
              <BarbellIcon size={11} color={colors.textFaint} />
              <Text style={styles.count}>
                {t.gym.exerciseCount(count)}
              </Text>
            </View>
          </View>
          <CaretRightIcon size={13} color={colors.textFaint} />
        </View>
      </Pressable>

      {/*
        Outside the card's Pressable, not inside it. Nested pressables on
        Android let the outer one win often enough that reordering would
        occasionally open the group instead.
      */}
      <View style={styles.arrows} pointerEvents="box-none">
        <Arrow
          direction={-1}
          disabled={isFirst}
          onPress={onMoveUp}
          label={t.gym.grid.moveUp(group.name)}
        />
        <Arrow
          direction={1}
          disabled={isLast}
          onPress={onMoveDown}
          label={t.gym.grid.moveDown(group.name)}
        />
      </View>
    </Animated.View>
  );
}

/**
 * Up/down buttons instead of drag-and-drop.
 *
 * Dragging needs a gesture library and a reorderable list; two buttons move
 * the same data with no new dependency, and they are far easier to hit
 * accurately on a card this size.
 */
function Arrow({
  direction, disabled, onPress, label,
}: {
  direction: -1 | 1;
  disabled: boolean;
  onPress: () => void;
  label: string;
}) {
  const styles = useStyles();

  const Icon = direction === -1 ? ArrowUpIcon : ArrowDownIcon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.arrow, disabled && styles.arrowDisabled]}
    >
      <Icon size={12} color={disabled ? colors.textFaint : colors.text} weight="bold" />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  /*
    `flexGrow` is what makes the last card span the row when the count is odd.
    `flexBasis` under half leaves room for the gap between two on a full row.
  */
  cell: { flexGrow: 1, flexBasis: '47%' },
  card: {
    borderRadius: t.radius.lg,
    overflow: 'hidden',
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
    boxShadow: innerEdge(t.colors),
  },
  tile: { height: 64, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 26, fontWeight: '700', letterSpacing: -1 },
  rank: {
    position: 'absolute',
    top: 6,
    left: 8,
    minWidth: 16,
    paddingHorizontal: 4,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.bg + 'cc',
  },
  rankText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: t.colors.textMuted,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.md,
  },
  names: { flex: 1, gap: 2 },
  name: { ...typography.row, fontWeight: '500', color: t.colors.text },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  /* Top-right of the tile, over the colour rather than under the card. */
  arrows: {
    position: 'absolute',
    top: 6,
    right: 6,
    flexDirection: 'row',
    gap: 4,
  },
  arrow: {
    width: 26,
    height: 26,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.bg + 'cc',
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  arrowDisabled: { opacity: 0.35 },

  /*
    Same footprint as a group card, so the grid stays a grid.

    No background: a filled tile would read as an eighth group. The dashed
    edge is the app's existing "this makes a new one" mark — the same one the
    "+" beside every search field wears.
  */
  add: {
    minHeight: 64 + 2 * 10 + 38,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.accent + '66',
  },
  addMark: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
  },
  addLabel: { ...typography.caption, fontSize: 12, fontWeight: '600', color: t.colors.accent },
}));
