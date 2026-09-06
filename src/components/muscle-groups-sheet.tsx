import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { CaretDownIcon, CaretRightIcon, CaretUpIcon } from 'phosphor-react-native';

import { SheetFrame } from './sheet-frame';
import { CARD_MOTION } from './card-motion';
import { categoryColors, colors, radius, spacing, typography } from '@/theme';
import type { MuscleGroup } from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
  groups: MuscleGroup[];
  /** Exercise count per group id. */
  counts: Record<string, number>;
  onSelect: (groupId: string) => void;
  onMove: (groupId: string, direction: -1 | 1) => void;
}

/**
 * All seven muscle groups, as a grid you can reorder.
 *
 * **Two columns, and the odd one out fills the row.** That falls out of
 * `flexBasis: 47%` plus `flexGrow: 1` rather than being computed from the
 * index — a lone card on the last row simply grows into the space its missing
 * neighbour would have taken. Index arithmetic would have to be redone every
 * time a group was added, and the app ships with an odd seven.
 *
 * **The order set here is the order the Gym tab shows.** Which one you reach
 * first is the thing worth configuring about a list you already know by heart;
 * new groups are added while creating the exercise that needs one, not here.
 */
export function MuscleGroupsSheet({
  visible, onClose, groups, counts, onSelect, onMove,
}: Props) {
  const total = groups.reduce((sum, group) => sum + (counts[group.id] ?? 0), 0);

  return (
    <SheetFrame
      visible={visible}
      title="Muscle groups"
      subtitle={`${groups.length} groups · ${total} exercises`}
      onClose={onClose}
    >
      <View style={styles.grid}>
        {groups.map((group, index) => (
          <GroupCard
            key={group.id}
            group={group}
            count={counts[group.id] ?? 0}
            colour={categoryColors[index % categoryColors.length]}
            isFirst={index === 0}
            isLast={index === groups.length - 1}
            onPress={() => onSelect(group.id)}
            onMoveUp={() => onMove(group.id, -1)}
            onMoveDown={() => onMove(group.id, 1)}
          />
        ))}
      </View>

      <Text style={styles.note}>
        The order here is the order the Gym tab shows them in. To add a group,
        create an exercise and add it from the group picker there.
      </Text>
    </SheetFrame>
  );
}

function GroupCard({
  group, count, colour, isFirst, isLast, onPress, onMoveUp, onMoveDown,
}: {
  group: MuscleGroup;
  count: number;
  colour: string;
  isFirst: boolean;
  isLast: boolean;
  onPress: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  return (
    <Animated.View style={styles.cell} layout={CARD_MOTION.layout}>
      <Pressable
        style={styles.card}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${group.name}, ${count} exercises`}
      >
        {/*
          An identity tile rather than a photo. There is no image on a muscle
          group and inventing a stock one for each would be seven assets that
          say nothing; the initial in the group's own colour is derived from
          real data and tells the seven apart at a glance.
        */}
        <View style={[styles.tile, { backgroundColor: colour + '22' }]}>
          <Text style={[styles.initial, { color: colour }]}>
            {group.name.charAt(0).toUpperCase()}
          </Text>
        </View>

        <View style={styles.foot}>
          <View style={styles.names}>
            <Text style={styles.name} numberOfLines={1}>{group.name}</Text>
            <Text style={styles.count}>
              {count} exercise{count === 1 ? '' : 's'}
            </Text>
          </View>
          <CaretRightIcon size={13} color={colors.textFaint} />
        </View>
      </Pressable>

      {/*
        Outside the card's Pressable, not inside it. Nested pressables on
        Android let the outer one win often enough that reordering would
        occasionally open the group instead.
      */}
      <View style={styles.arrows}>
        <Arrow
          direction={-1}
          disabled={isFirst}
          onPress={onMoveUp}
          label={`Move ${group.name} up`}
        />
        <Arrow
          direction={1}
          disabled={isLast}
          onPress={onMoveDown}
          label={`Move ${group.name} down`}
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
  const Icon = direction === -1 ? CaretUpIcon : CaretDownIcon;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.arrow, disabled && styles.arrowDisabled]}
    >
      <Icon size={12} color={colors.textSecondary} weight="bold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  /*
    `flexGrow` is what makes the last card span the row when the count is odd.
    `flexBasis` under half leaves room for the gap between two on a full row.
  */
  cell: { flexGrow: 1, flexBasis: '47%' },
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.edgeHighlight,
  },
  tile: { height: 76, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 30, fontWeight: '700', letterSpacing: -1 },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  names: { flex: 1, gap: 1 },
  name: { ...typography.row, fontWeight: '500', color: colors.text },
  count: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  arrows: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  arrowDisabled: { opacity: 0.3 },
  note: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
    paddingTop: spacing.md,
  },
});
