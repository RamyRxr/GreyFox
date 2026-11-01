import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, Extrapolation, FadeIn, FadeOut, LinearTransition, interpolate,
  interpolateColor, runOnJS, useAnimatedStyle, useSharedValue, withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  CaretDownIcon, CaretUpIcon, CheckIcon, PlusIcon, TrashIcon, TrayIcon,
} from 'phosphor-react-native';

import { AutoHeight } from '../layout/auto-height';
import { Card } from '../layout/card';
import { useStrings } from '@/i18n';
import { colors, makeStyles, quadrantColors, springs, typography } from '@/theme';
import type { TodoItem, TodoQuadrant } from '@/types';

/**
 * How tall one task card is, including the gap under it.
 *
 * Dragging needs a number here because it decides when a card has travelled
 * far enough to have swapped with its neighbour. Measuring every row would be
 * more correct and is not worth it: these cards are a single line of text by
 * construction, so they are all this tall.
 */
const ROW_STRIDE = 44;

interface Props {
  todos: TodoItem[];
  mode: 'simple' | 'matrix';
  onModeChange: (mode: 'simple' | 'matrix') => void;
  onAdd: (text: string, quadrant: TodoQuadrant | null) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  /**
   * Opens a task at full length.
   *
   * A row is one line and has to be — four controls share it. A long task is
   * therefore unreadable in the list, which is where the reader comes in;
   * see `TaskReader`. The window is rendered by the screen rather than here,
   * because `Screen`'s scroll view detaches offscreen children and a Modal
   * that has been detached is open with nothing to show.
   */
  onOpenTask: (todo: TodoItem) => void;
}

/**
 * The four boxes, in reading order. Each one's title and hint are in the
 * dictionary (`today.todo.quadrants`), under the same id.
 *
 * What an empty list says is there too, as `nothingYet` — the same words
 * wherever it is empty. A quadrant used to say "Empty list", which is a label
 * for a state rather than an instruction, and it was the one place on this
 * card that did not tell you what to do next. There is no reason for the four
 * boxes to speak differently from the flat list; it is the same list with a
 * filing system.
 */
const QUADRANTS: TodoQuadrant[] = ['urgent-important', 'urgent-only', 'important-only', 'neither'];

/**
 * The day's task list, in one of two shapes.
 *
 * It sits above the hours and nutrition grids because it answers a different
 * question from the rest of the screen: those record what *happened*, this one
 * says what is *meant to*.
 *
 * **Two modes, because two people use a task list differently on different
 * days.** The simple list is a flat sequence — write it down, tick it off. The
 * matrix is Eisenhower's four boxes, for a day with more on it than can be
 * done, where the real work is deciding what not to do. Neither is a better
 * version of the other, so this is a switch rather than a setting buried in
 * Settings, and the choice is remembered.
 *
 * **The two lists are separate, not two views of one list.** A task written in
 * the simple list has no quadrant and stays there; a task filed into a box
 * belongs to that box. Showing everything in both meant the same task appeared
 * twice in two different orders, and switching mode silently reordered work
 * you had arranged. Two lists that each keep their own order is the honest
 * shape, and it is what the mode switch already implies.
 */
export function TodoCard({
  todos, mode, onModeChange, onAdd, onToggle, onRemove, onMove, onOpenTask,
}: Props) {
  const styles = useStyles();
  const words = useStrings().today.todo;

  /*
    Each mode holds its own tasks, and they do not mix.

    A task written in the simple list has no quadrant; one written in the
    matrix has exactly one. Showing both lists everything meant the same task
    appeared twice in two different orders, and it broke the up and down
    arrows outright: `moveTodo` swaps a task with the neighbour it is *shown*
    beside, which it works out from the quadrant — so in a simple list of
    tasks that each carried a different quadrant, every task's only sibling
    was itself and nothing ever moved.
  */
  const shown = todos.filter((todo) =>
    mode === 'simple' ? todo.quadrant === null : todo.quadrant !== null,
  );
  const done = shown.filter((todo) => todo.done).length;

  return (
    <Card>
      <Heading done={done} total={shown.length} />

      <ModeTabs mode={mode} onModeChange={onModeChange} />

      {/*
        The card grows and shrinks into the other list rather than jumping.

        The two lists are very different heights — four boxes against a flat
        sequence — so switching mode used to resize the card in one frame and
        shunt half the screen with it. `AutoHeight` animates the height as a
        real layout value, so everything below slides instead of snapping.

        `key={mode}` is what makes the entering animations run: React tears the
        old list down and builds the new one, rather than reconciling one into
        the other and animating nothing.
      */}
      <AutoHeight>
        <View key={mode}>
          {mode === 'simple' ? (
            <Animated.View style={styles.simple} entering={FadeIn.duration(260)}>
              <TaskList
                todos={shown}
                onToggle={onToggle}
                onRemove={onRemove}
                onMove={onMove}
                onOpenTask={onOpenTask}
                emptyText={words.nothingYet}
              />
              <AddRow
                placeholder={shown.length === 0 ? words.firstPlaceholder : words.addPlaceholder}
                onAdd={(text) => onAdd(text, null)}
              />
            </Animated.View>
          ) : (
            <View style={styles.matrix}>
              {QUADRANTS.map((quadrant, at) => (
                <QuadrantBox
                  key={quadrant}
                  title={words.quadrants[quadrant].title}
                  hint={words.quadrants[quadrant].hint}
                  color={quadrantColors[quadrant]}
                  /*
                    Staggered, so the four boxes arrive as a sequence rather
                    than as one block appearing. Fast enough that it reads as
                    the matrix being dealt out, not as four separate events.
                  */
                  delay={at * 55}
                  todos={todos.filter((todo) => todo.quadrant === quadrant)}
                  onAdd={(text) => onAdd(text, quadrant)}
                  onToggle={onToggle}
                  onRemove={onRemove}
                  onMove={onMove}
                  onOpenTask={onOpenTask}
                />
              ))}
            </View>
          )}
        </View>
      </AutoHeight>
    </Card>
  );
}

/**
 * `———— TO DO · 1/3 done ————`
 *
 * The same centred rule the screen's section breaks use, brought inside the
 * card. The label used to sit at the top left with the count pushed to the far
 * right, which read as two separate facts at opposite ends of a line rather
 * than as one heading.
 */
function Heading({ done, total }: { done: number; total: number }) {
  const styles = useStyles();
  const words = useStrings().today.todo;

  return (
    <View style={styles.heading}>
      <View style={styles.rule} />
      <Text style={styles.headingLabel}>
        {words.heading}
        {total > 0 ? (
          <Text style={styles.headingCount}>{'  ·  '}{words.headingCount(done, total)}</Text>
        ) : null}
      </Text>
      <View style={styles.rule} />
    </View>
  );
}

/** How long the underline takes to cross. Half of it is each side's turn. */
const TAB_TRAVEL_MS = 420;

/**
 * Two words and a line under the live one.
 *
 * Every boxed version of this was wrong in the same way: a border or a fill
 * around each word makes them two independent controls, when they are one
 * control with two positions. A label and a rule under it is what a tab is,
 * and it puts no chrome on the screen at all.
 *
 * **The line does not jump across.** It retreats into the dot between the two
 * rails, and comes back out of it on the other side — the colour is drawn in
 * and let out again. One value drives both halves: the first half of the
 * travel empties the side being left, the second fills the side being
 * arrived at, so the two can never be lit at once and the dot is the only
 * thing on screen at the moment of handover.
 *
 * The dot brightens and swells as it passes, which is what makes it read as
 * the thing carrying the colour rather than as a full stop that happens to
 * sit there.
 */
function ModeTabs({
  mode, onModeChange,
}: {
  mode: 'simple' | 'matrix';
  onModeChange: (mode: 'simple' | 'matrix') => void;
}) {
  const styles = useStyles();
  const words = useStrings().today.todo;

  // 0 is the left tab, 1 the right. Not React state: this drives an animation
  // and nothing re-renders when it moves.
  /*
    Pulled out of the worklet rather than read inside it.

    A worklet captures what it closes over and Reanimated serialises that to
    the UI thread — closing over `colors` sends the whole palette across and
    ties the animation to a module binding it cannot see change. Two plain
    strings are the actual dependency, and naming them is what makes the
    re-capture on a theme change obvious instead of incidental.
  */
  const { neutral700, accent } = colors;

  const travel = useSharedValue(mode === 'simple' ? 0 : 1);

  useEffect(() => {
    travel.value = withTiming(mode === 'simple' ? 0 : 1, {
      duration: TAB_TRAVEL_MS,
      // Slow at both ends, quick through the middle: the line gathers speed
      // into the dot and slows as it settles, rather than sliding evenly.
      easing: Easing.inOut(Easing.cubic),
    });
  }, [mode, travel]);

  /*
    Each side is lit from the dot outwards, and only for its own half of the
    travel — `[0, 0.5, 1]` against `[100, 0, 0]` means the left rail is empty
    from the halfway point onward, which is exactly when the right one starts
    to fill.
  */
  const leftLine = useAnimatedStyle(() => ({
    width: `${interpolate(travel.value, [0, 0.5, 1], [100, 0, 0], Extrapolation.CLAMP)}%`,
  }));
  const rightLine = useAnimatedStyle(() => ({
    width: `${interpolate(travel.value, [0, 0.5, 1], [0, 0, 100], Extrapolation.CLAMP)}%`,
  }));
  const dot = useAnimatedStyle(() => {
    // 1 while the colour is inside it, 0 once it has left.
    const holding = 1 - Math.abs(travel.value - 0.5) * 2;
    return {
      backgroundColor: interpolateColor(
        holding, [0, 1], [neutral700, accent],
      ),
      transform: [{ scale: 1 + holding * 0.7 }],
    };
  });

  return (
    <View style={styles.modes}>
      <View style={styles.tabs}>
        <Tab
          label={words.simple}
          active={mode === 'simple'}
          onPress={() => onModeChange('simple')}
        />
        <Tab
          label={words.matrix}
          active={mode === 'matrix'}
          onPress={() => onModeChange('matrix')}
        />
      </View>

      <View style={styles.rails}>
        <View style={styles.railSide}>
          <View style={styles.rail} />
          <Animated.View style={[styles.railLit, styles.railLitLeft, leftLine]} />
        </View>

        <Animated.View style={[styles.dot, dot]} />

        <View style={styles.railSide}>
          <View style={styles.rail} />
          <Animated.View style={[styles.railLit, styles.railLitRight, rightLine]} />
        </View>
      </View>
    </View>
  );
}

function Tab({
  label, active, onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const words = useStrings().today.todo;

  return (
    <Pressable
      style={styles.mode}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={words.tabA11y(label)}
    >
      <Text style={[styles.modeLabel, active && styles.modeLabelOn]}>{label}</Text>
    </Pressable>
  );
}

/** One of the four boxes: a coloured name, a coloured edge, and its tasks. */
function QuadrantBox({
  title, hint, color, delay, todos, onAdd, onToggle, onRemove, onMove, onOpenTask,
}: {
  title: string;
  hint: string;
  color: string;
  /** How long this box waits before arriving. See the call site. */
  delay: number;
  todos: TodoItem[];
  onAdd?: (text: string) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  /**
   * Opens a task at full length.
   *
   * A row is one line and has to be — four controls share it. A long task is
   * therefore unreadable in the list, which is where the reader comes in;
   * see `TaskReader`. The window is rendered by the screen rather than here,
   * because `Screen`'s scroll view detaches offscreen children and a Modal
   * that has been detached is open with nothing to show.
   */
  onOpenTask: (todo: TodoItem) => void;
}) {
  const styles = useStyles();
  const words = useStrings().today.todo;

  return (
    <Animated.View
      style={[styles.quadrant, { borderColor: color }]}
      entering={FadeIn.duration(220).delay(delay)}
    >
      {/*
        The box says what it is *for*, in the middle, above a rule.

        The name used to sit off to the left and the advice — "do these first"
        — was used as the empty-list message, so it vanished the moment the box
        had anything in it. That is backwards: the advice is what the box means
        and is worth reading every time; an empty list needs one short line and
        nothing else. An empty quadrant was also most of a card of blank space,
        which this fills with the only thing worth putting there.
      */}
      <View style={styles.quadrantHead}>
        <Text style={[styles.quadrantTitle, { color }]}>{title}</Text>
        <Text style={styles.quadrantHint}>{hint}</Text>
      </View>

      <View style={styles.quadrantRule} />

      <TaskList
        todos={todos}
        onToggle={onToggle}
        onRemove={onRemove}
        onMove={onMove}
        onOpenTask={onOpenTask}
        emptyText={words.nothingYet}
      />

      {onAdd ? <AddRow placeholder={words.addPlaceholder} onAdd={onAdd} compact /> : null}
    </Animated.View>
  );
}

function TaskList({
  todos, onToggle, onRemove, onMove, onOpenTask, emptyText,
}: {
  todos: TodoItem[];
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onOpenTask: (todo: TodoItem) => void;
  emptyText: string;
}) {
  const styles = useStyles();

  if (todos.length === 0) {
    return (
      <View style={styles.empty}>
        <TrayIcon size={13} color={colors.textFaint} />
        <Text style={styles.emptyText}>{emptyText}</Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {todos.map((todo, index) => (
        <TaskRow
          key={todo.id}
          todo={todo}
          first={index === 0}
          last={index === todos.length - 1}
          onToggle={() => onToggle(todo.id)}
          onRemove={() => onRemove(todo.id)}
          onMove={(direction) => onMove(todo.id, direction)}
          onOpen={() => onOpenTask(todo)}
        />
      ))}
    </View>
  );
}

/**
 * One task, as a card you can drag.
 *
 * **Hold, then drag.** A plain pan would fight the screen's vertical scroll —
 * every attempt to scroll past the list would pick a task up instead. A long
 * press first makes the intent unambiguous, which is the same bargain every
 * reorderable list on a phone makes.
 *
 * The drag does not compute a final position and animate everything into it.
 * It watches how far the card has travelled and, each time that passes one
 * row, asks for a single swap and resets its own baseline. The list reorders
 * underneath the finger a row at a time, which is both simpler and what it
 * looks like it is doing.
 *
 * The arrows do the same job for anyone who would rather tap than hold — and
 * they are the only version of it a screen reader can reach.
 */
function TaskRow({
  todo, first, last, onToggle, onRemove, onMove, onOpen,
}: {
  todo: TodoItem;
  first: boolean;
  last: boolean;
  onToggle: () => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  onOpen: () => void;
}) {
  const styles = useStyles();
  const words = useStrings().today.todo;

  const offsetY = useSharedValue(0);
  const dragging = useSharedValue(false);
  /** How many rows this drag has already committed, so it never double-counts. */
  const steps = useSharedValue(0);

  const drag = Gesture.Pan()
    .activateAfterLongPress(220)
    .onStart(() => {
      dragging.value = true;
      steps.value = 0;
    })
    .onUpdate((event) => {
      offsetY.value = event.translationY - steps.value * ROW_STRIDE;

      // Crossed a whole row: hand over one swap and rebase, so the card sits
      // back under the finger rather than drifting further with every step.
      if (offsetY.value > ROW_STRIDE / 2) {
        steps.value += 1;
        offsetY.value -= ROW_STRIDE;
        runOnJS(onMove)(1);
      } else if (offsetY.value < -ROW_STRIDE / 2) {
        steps.value -= 1;
        offsetY.value += ROW_STRIDE;
        runOnJS(onMove)(-1);
      }
    })
    .onFinalize(() => {
      dragging.value = false;
      offsetY.value = withSpring(0, springs.snap);
    });

  const lifted = useAnimatedStyle(() => ({
    transform: [
      { translateY: offsetY.value },
      { scale: withSpring(dragging.value ? 1.03 : 1, springs.snap) },
    ],
    zIndex: dragging.value ? 20 : 0,
  }));

  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        entering={FadeIn.duration(180)}
        exiting={FadeOut.duration(110)}
        /*
          `snap`, the same spring the tab-bar indicator uses — the quickest one
          in the set. Moving a task is a correction, not an arrival: the old
          spring took long enough that tapping the arrow twice felt like the
          second tap had been dropped.
        */
        layout={LinearTransition.springify()
          .damping(springs.snap.damping)
          .stiffness(springs.snap.stiffness)
          .mass(springs.snap.mass)}
        style={[styles.task, lifted]}
      >
        <Pressable
          onPress={onToggle}
          hitSlop={6}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: todo.done }}
          accessibilityLabel={todo.text}
        >
          <View style={[styles.check, todo.done && styles.checkOn]}>
            {todo.done ? <CheckIcon size={11} color={colors.onAccent} weight="bold" /> : null}
          </View>
        </Pressable>

        {/*
          The text is the tap target for reading; the box beside it is the one
          for finishing. Two intentions that were sharing a row and one of
          them had nowhere to go.
        */}
        <Pressable
          style={styles.textTarget}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={words.read(todo.text)}
        >
          <Text style={[styles.text, todo.done && styles.textDone]} numberOfLines={1}>
            {todo.text}
          </Text>
        </Pressable>

        <Pressable
          onPress={first ? undefined : () => onMove(-1)}
          hitSlop={8}
          style={first && styles.arrowOff}
          accessibilityRole="button"
          accessibilityLabel={words.up(todo.text)}
          accessibilityState={{ disabled: first }}
        >
          <CaretUpIcon size={13} color={colors.textMuted} weight="bold" />
        </Pressable>

        <Pressable
          onPress={last ? undefined : () => onMove(1)}
          hitSlop={8}
          style={last && styles.arrowOff}
          accessibilityRole="button"
          accessibilityLabel={words.down(todo.text)}
          accessibilityState={{ disabled: last }}
        >
          <CaretDownIcon size={13} color={colors.textMuted} weight="bold" />
        </Pressable>

        <Pressable
          onPress={onRemove}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={words.remove(todo.text)}
        >
          <TrashIcon size={13} color={colors.textFaint} />
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * The always-present entry field.
 *
 * A field rather than an "add" button that reveals one: a task list you cannot
 * type into immediately is a task list you stop using.
 */
function AddRow({
  placeholder, onAdd, compact,
}: {
  placeholder: string;
  onAdd: (text: string) => void;
  compact?: boolean;
}) {
  const styles = useStyles();
  const t = useStrings();

  const [draft, setDraft] = useState('');

  const submit = () => {
    const text = draft.trim();
    if (text.length === 0) return;
    onAdd(text);
    setDraft('');
  };

  return (
    <View style={[styles.addRow, compact && styles.addRowCompact]}>
      <PlusIcon size={13} color={colors.textFaint} />
      <TextInput
        style={styles.input}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={submit}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        returnKeyType="done"
        blurOnSubmit={false}
        accessibilityLabel={placeholder}
      />
      {draft.trim().length > 0 ? (
        <Pressable onPress={submit} hitSlop={10} accessibilityRole="button">
          <Text style={styles.add}>{t.common.add}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.sm,
  },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: t.colors.divider },
  headingLabel: {
    ...typography.cardLabel,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: t.colors.textSecondary,
  },
  /* The interpunct sits at mid-height on its own — no baseline nudging needed. */
  headingCount: {
    ...typography.cardLabel,
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.6,
    color: t.colors.accent,
    fontVariant: ['tabular-nums'],
  },

  /*
    No box, no fill, no border. See `ModeTabs`.

    Every boxed version of this read as two independent controls; a word with
    a rule under it reads as a tab, which is what it is.
  */
  modes: { marginHorizontal: t.spacing.lg, gap: 5 },
  tabs: { flexDirection: 'row' },
  mode: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  modeLabel: { ...typography.caption, fontSize: 13.5, color: t.colors.textMuted },
  modeLabelOn: { color: t.colors.accent, fontWeight: '600' },
  /* A gap either side of the dot, so the line arrives at it rather than in it. */
  rails: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  railSide: { flex: 1, height: 2, justifyContent: 'center' },
  rail: { height: 2, borderRadius: 1, backgroundColor: t.colors.divider },
  /*
    Absolute, and anchored at the end nearest the dot — which is what makes the
    line shrink *towards* the dot rather than towards the edge of the card.
  */
  railLit: { position: 'absolute', top: 0, height: 2, borderRadius: 1, backgroundColor: t.colors.accent },
  railLitLeft: { right: 0 },
  railLitRight: { left: 0 },
  dot: { width: 4, height: 4, borderRadius: 2 },

  /*
    Side padding, so a task card sits inside the card rather than on its edge.

    The matrix boxes had padding and the simple list did not, so its cards ran
    the full width of the panel and their borders met the panel's own rounded
    corners — which reads as a card escaping the section it belongs to.
  */
  simple: { paddingTop: t.spacing.md, paddingHorizontal: t.spacing.md },
  matrix: { gap: t.spacing.sm, padding: t.spacing.md, paddingTop: t.spacing.md },

  quadrant: {
    gap: 5,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.md,
    borderWidth: 1,
  },
  quadrantHead: { alignItems: 'center', gap: 1, paddingTop: 2 },
  quadrantTitle: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  /* What the box is for. Read every time, not only while it is empty. */
  quadrantHint: {
    ...typography.caption,
    fontSize: 11.5,
    color: t.colors.textFaint,
    textAlign: 'center',
  },
  quadrantRule: { height: StyleSheet.hairlineWidth, backgroundColor: t.colors.divider },

  list: { gap: 4 },
  /*
    One line, and only as tall as one line needs.

    The old row was 42pt of checkbox target with the text beside it, which made
    a three-task list taller than the hours grid under it. The tap targets are
    kept honest with `hitSlop` instead, which costs no height at all.
  */
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: 7,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  check: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: t.colors.neutral700,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  /* 14.5, not 13: this is the sentence the screen exists to show. */
  textTarget: { flex: 1, minWidth: 0, justifyContent: 'center' },
  text: { ...typography.row, fontSize: 14.5, color: t.colors.text },
  textDone: { color: t.colors.textFaint, textDecorationLine: 'line-through' },
  arrowOff: { opacity: 0.25 },

  /* One line, icon and words together, centred. */
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.sm,
  },
  emptyText: {
    /* Shrinks so the simple list's longer line wraps beside the icon. */
    flexShrink: 1,
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 17,
  },

  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    marginTop: t.spacing.sm,
    paddingHorizontal: t.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  /*
    Narrower, but it keeps the rule above it.

    The rule was dropped here on the grounds that a box this small does not
    need dividing. It does: without it the input sits directly under the last
    task and reads as another one, half-written.
  */
  addRowCompact: {
    marginTop: 2,
    paddingHorizontal: t.spacing.sm,
  },
  input: { flex: 1, paddingVertical: 9, ...typography.row, fontSize: 14.5, color: t.colors.text },
  add: { ...typography.label, fontSize: 14, color: t.colors.accent, fontWeight: '600' },
}));
