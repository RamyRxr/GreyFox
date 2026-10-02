import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon, PlusIcon } from 'phosphor-react-native';

import { NameDialog } from '../ui/name-dialog';
import { WindowFrame } from '../layout/window-frame';
import { plural } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { MuscleGroup } from '@/types';

interface Props {
  visible: boolean;
  groups: MuscleGroup[];
  /** Exercise counts, so a group can say how full it is. */
  counts: Record<string, number>;
  onCancel: () => void;
  onPick: (groupId: string) => void;
  onAddGroup: (name: string) => void;
}

/**
 * "Which category?" — asked before creating an exercise.
 *
 * The new-exercise form used to default to whichever group happened to be
 * first and bury the real choice among five other fields. Asking up front
 * makes the answer deliberate, and it is the natural place to offer a new
 * category, since "none of these fit" is exactly the thought you have while
 * looking at the list.
 *
 * **A window, like everything else that asks you something.** This was a bare
 * `Modal` with a hand-rolled header: its own close button, its own title
 * sizes, its own padding, and an empty box on the right to keep the title
 * centred. Every one of those is a decision `WindowFrame` has already made,
 * and making them twice is how two surfaces that do the same job stop looking
 * like they do. `full`, because the answer is a list that can be any length
 * and this is a step you are *in*, not a glance.
 */
export function CategoryPicker({
  visible, groups, counts, onCancel, onPick, onAddGroup,
}: Props) {
  const styles = useStyles();

  const [adding, setAdding] = useState(false);

  return (
    <>
      <WindowFrame
        visible={visible && !adding}
        size="full"
        title="Which category?"
        subtitle="Where the new exercise is filed"
        onClose={onCancel}
      >
        {groups.map((group) => {
          const count = counts[group.id] ?? 0;
          return (
            <Pressable
              key={group.id}
              style={styles.row}
              onPress={() => onPick(group.id)}
              accessibilityRole="button"
              accessibilityLabel={`${group.name}, ${count} ${plural(count, 'exercise')}`}
            >
              <View style={styles.rowText}>
                <Text style={styles.rowName}>{group.name}</Text>
                <Text style={styles.rowCount}>
                  {count === 0
                    ? 'No exercises yet'
                    : `${count} ${plural(count, 'exercise')}`}
                </Text>
              </View>
              <CaretRightIcon size={15} color={colors.textFaint} />
            </Pressable>
          );
        })}

        <Pressable
          style={styles.add}
          onPress={() => setAdding(true)}
          accessibilityRole="button"
        >
          <PlusIcon size={14} color={colors.accent} />
          <Text style={styles.addLabel}>New category</Text>
        </Pressable>
      </WindowFrame>

      {/* One window at a time: this one hides while the name is being typed. */}
      <NameDialog
        visible={adding}
        title="New category"
        label="Name"
        placeholder="Calves"
        onCancel={() => setAdding(false)}
        onSubmit={(name) => {
          onAddGroup(name);
          setAdding(false);
        }}
      />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  rowText: { flex: 1, gap: 2 },
  rowName: { ...typography.row, fontWeight: '500', color: t.colors.text },
  rowCount: { ...typography.caption, color: t.colors.textMuted },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.lg,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: t.colors.accent + '55',
  },
  addLabel: { ...typography.row, color: t.colors.accent },
}));
