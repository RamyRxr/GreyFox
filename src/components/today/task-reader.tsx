import { Text, View } from 'react-native';
import { CheckCircleIcon, CircleIcon } from 'phosphor-react-native';

import { WindowFrame } from '../layout/window-frame';
import { colors, makeStyles, typography } from '@/theme';
import { useStrings } from '@/i18n';
import type { TodoItem } from '@/types';

interface Props {
  /** The task being read, or null when nothing is open. */
  task: TodoItem | null;
  onClose: () => void;
}

/**
 * One task, at full length.
 *
 * A row in the list is one line and has to be: four controls share it, and a
 * list that reflows to three lines per task stops being scannable. But a
 * task you cannot finish reading is a task you cannot act on, and "buy the
 * thing for the…" is exactly the kind of note that gets written in a hurry
 * and truncated.
 *
 * So the row stays one line and tapping it opens the whole thing here. A
 * window rather than expanding in place: expanding would move every task
 * under it, which is the layout jump the matrix card was rebuilt to avoid.
 *
 * Read-only on purpose. This answers "what did I write"; changing it is what
 * the list's own controls are for, and putting an editor here would mean two
 * places that can rename a task.
 */
export function TaskReader({ task, onClose }: Props) {
  const styles = useStyles();
  /*
    What each box of the matrix is called, for the line under the title —
    the reader's own four words, not the card's title-and-hint pairs.
  */
  const words = useStrings().today.task;

  return (
    <WindowFrame
      visible={task !== null}
      title={words.title}
      subtitle={task?.quadrant ? words.quadrants[task.quadrant] : words.fromList}
      onClose={onClose}
    >
      <View style={styles.body}>
        <View style={styles.state}>
          {task?.done ? (
            <CheckCircleIcon size={17} color={colors.accent} weight="fill" />
          ) : (
            <CircleIcon size={17} color={colors.textMuted} />
          )}
          <Text style={styles.stateLabel}>{task?.done ? words.done : words.stillToDo}</Text>
        </View>

        {/* No `numberOfLines`. Being able to read all of it is the whole point. */}
        <Text style={[styles.text, task?.done && styles.textDone]} selectable>
          {task?.text}
        </Text>
      </View>
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.lg, paddingBottom: t.spacing.sm },
  state: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  stateLabel: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  text: {
    fontSize: 17,
    lineHeight: 25,
    color: t.colors.text,
  },
  textDone: { color: t.colors.textMuted, textDecorationLine: 'line-through' },
}));
