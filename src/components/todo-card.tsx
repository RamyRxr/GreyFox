import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { CheckIcon, ListChecksIcon, PlusIcon, TrashIcon } from 'phosphor-react-native';

import { Card, CardLabel } from './card';
import { colors, radius, spacing, typography } from '@/theme';
import type { TodoItem } from '@/types';

interface Props {
  todos: TodoItem[];
  onAdd: (text: string) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
}

/**
 * The day's task list.
 *
 * It sits above the hours and nutrition grids because it answers a different
 * question from the rest of the screen: those record what *happened*, this one
 * says what is *meant to*. Reading it first and logging against it afterwards
 * is the order the day actually runs in.
 *
 * Entry is a single always-present field rather than an "add" button that
 * reveals one — a task list you cannot type into immediately is a task list
 * you stop using.
 */
export function TodoCard({ todos, onAdd, onToggle, onRemove }: Props) {
  const [draft, setDraft] = useState('');

  const submit = () => {
    const text = draft.trim();
    if (text.length === 0) return;
    onAdd(text);
    setDraft('');
  };

  const done = todos.filter((todo) => todo.done).length;

  return (
    <Card>
      <CardLabel
        icon={<ListChecksIcon size={14} color={colors.textMuted} />}
        action={
          todos.length > 0 ? (
            <Text style={styles.count}>{done}/{todos.length}</Text>
          ) : undefined
        }
      >
        To do
      </CardLabel>

      {todos.map((todo) => (
        // A task added or ticked off should read as one thing arriving or
        // leaving, with the rest of the list closing the gap. Without the
        // layout transition, removing the second of five makes the last three
        // teleport up a row.
        <Animated.View
          key={todo.id}
          entering={FadeIn.duration(200)}
          exiting={FadeOut.duration(120)}
          layout={LinearTransition.springify()}
          style={styles.row}
        >
          <Pressable
            onPress={() => onToggle(todo.id)}
            style={styles.checkTarget}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: todo.done }}
            accessibilityLabel={todo.text}
          >
            <View style={[styles.check, todo.done && styles.checkOn]}>
              {todo.done ? <CheckIcon size={12} color={colors.onAccent} weight="bold" /> : null}
            </View>
          </Pressable>

          <Text style={[styles.text, todo.done && styles.textDone]} numberOfLines={2}>
            {todo.text}
          </Text>

          <Pressable
            onPress={() => onRemove(todo.id)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${todo.text}`}
          >
            <TrashIcon size={14} color={colors.textFaint} />
          </Pressable>
        </Animated.View>
      ))}

      <View style={styles.addRow}>
        <PlusIcon size={14} color={colors.textFaint} />
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={submit}
          placeholder={todos.length === 0 ? 'What needs doing today?' : 'Add a task'}
          placeholderTextColor={colors.textFaint}
          returnKeyType="done"
          blurOnSubmit={false}
          accessibilityLabel="New task"
        />
        {draft.trim().length > 0 ? (
          <Pressable onPress={submit} hitSlop={10} accessibilityRole="button">
            <Text style={styles.add}>Add</Text>
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  count: { ...typography.caption, color: colors.accent, fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingRight: spacing.lg,
    paddingVertical: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  checkTarget: {
    width: 44,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.neutral700,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  text: { flex: 1, ...typography.row, color: colors.text },
  textDone: { color: colors.textFaint, textDecorationLine: 'line-through' },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    ...typography.row,
    color: colors.text,
  },
  add: { ...typography.label, color: colors.accent, fontWeight: '600' },
});
