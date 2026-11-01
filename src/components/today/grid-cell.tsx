import { ReactNode, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from 'react-native-reanimated';
import { EyeIcon, EyeSlashIcon, PlusIcon } from 'phosphor-react-native';

import { PressableScale } from '../ui/pressable-scale';
import { useGridStyles } from './grid-styles';
import { TargetEditor } from './grid-target-editor';
import { useStrings } from '@/i18n';
import { unsignedText } from '@/lib';
import { colors } from '@/theme';

interface Props {
  label: string;
  /** The raw number as text. Empty string means nothing logged. */
  value: string;
  onChangeValue?: (text: string) => void;
  /**
   * The typed value was refused — the day would hold more than 24 hours.
   *
   * Drawn warm while the refused number is still in the field. When the field
   * loses focus it goes back to the saved value and calls `onValueRevert`, so
   * a cell you are not typing in never shows a number that was not kept.
   */
  valueRejected?: boolean;
  onValueRevert?: () => void;
  /** Rendered inside the field after the number — "h", "g", "kcal". */
  unit?: string;
  /**
   * The category's or field's own colour.
   *
   * Drawn as the cell's border rather than as a dot beside the label. A 7pt
   * dot is the smallest possible carrier for the one piece of information that
   * identifies a cell at a glance, and it cost a slot at the start of the
   * label row — which is what stopped the name from ever being centred over
   * the number it labels. The border says the same thing at the size of the
   * whole cell and takes no room at all.
   */
  color?: string;
  editing?: boolean;
  onRemove?: () => void;
  /**
   * Drawn faded: this cell is switched off and will not be here once edit mode
   * closes. Only meaningful alongside `onToggleHidden`.
   */
  hidden?: boolean;
  /**
   * Shows or hides this cell, from the badge on its corner.
   *
   * Nutrition uses this where hours uses `onRemove`. The two are not the same
   * act: archiving a value retires it from every screen in the app, and
   * offering that as an × on the corner of a cell made "I do not want to look
   * at this every day" and "I am done recording this" the same gesture. A grid
   * deciding what it shows is not a change to the data at all.
   */
  onToggleHidden?: () => void;
  /**
   * Render the value as a tappable summary rather than an input.
   *
   * Nutrition uses this: its totals are the sum of the day's meals, so the
   * cell opens the meal list instead of accepting a number that would have
   * nothing behind it.
   */
  readOnly?: boolean;
  onPress?: () => void;
  /**
   * The daily target for this category, if it has one.
   *
   * Shown beside the logged value as `3.5 / 8`, so the number you typed and
   * the number you were aiming at are read together. A target parked on
   * another screen is a target nobody checks.
   */
  target?: number | null;
  /**
   * Edits the target from here, in edit mode.
   *
   * Given as text, like `value`, because a half-typed number is not a number
   * — "1." has to survive a render on its way to "1.5".
   */
  targetText?: string;
  onChangeTarget?: (text: string) => void;
  /**
   * The typed target was refused — it does not fit the day's 24 hours.
   *
   * The box turns warm rather than snapping the number back. Snapping back
   * loses what you were halfway through typing; a number shown in warning
   * colours says "this is what you typed, and it was not saved".
   */
  targetRejected?: boolean;
  /**
   * The goal is shown in edit mode but cannot be changed.
   *
   * A past day keeps the goal it had — see `canChangeTargetOn`. The box stays
   * where it always is, holding that day's goal, so edit mode on a past day
   * still answers "what was I aiming at". It is greyed and carries a lock,
   * because an input that silently ignores your typing is worse than one that
   * plainly will not take any.
   */
  targetLocked?: boolean;
  /** Edits the category name in edit mode. */
  onChangeLabel?: (text: string) => void;
  /**
   * Opens the unit picker, in edit mode, when the unit chip is tapped.
   *
   * Only nutrition passes this. Given it, the edit row splits into a wide
   * target box and a narrow unit chip; without it the cell keeps the single
   * box hours has always used.
   *
   * The chip asks; it does not decide. It used to *cycle* the unit on each
   * tap, which made every choice a guess about how many taps away it was, with
   * no way back if you overshot — and each tap wrote, so getting from kcal to
   * L stored two units you never wanted on the way. See `UnitPicker`.
   */
  onPickUnit?: () => void;
  /**
   * Widens the cell and lets the value box fill it.
   *
   * Nutrition only. An hours reading is "3.5 / 8" and looks right in a box
   * that hugs it; a nutrition reading is "1200 / 2400 " and overflowed that
   * same box entirely. Rather than widen every cell in the app — hours was
   * already right — the roomier layout is opt-in per panel.
   */
  wide?: boolean;
}

/**
 * One cell of the two-column grid on `today` — a labelled number the user
 * types directly into.
 *
 * This is the app's primary write surface, so the value is a real `TextInput`.
 * The first version rendered a `<Text>` inside a `Pressable`, which looked
 * identical and accepted nothing; the screen appeared to work and silently
 * discarded every tap.
 */
export function GridCell({
  label, value, onChangeValue, valueRejected, onValueRevert, unit, color, editing, onRemove,
  hidden, onToggleHidden,
  readOnly, onPress,
  target, targetText, onChangeTarget, targetRejected, targetLocked, onChangeLabel, onPickUnit,
  wide,
}: Props) {
  const styles = useGridStyles();
  const t = useStrings();
  const words = t.today.grid;

  const [inputValue, setInputValue] = useState(value);

  /*
    A new value from outside — another day, an undo — replaces what the field
    shows. Adjusted while rendering when the prop changes, not in an effect,
    which would draw the stale number for a frame first.
  */
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    setInputValue(value);
  }

  /*
    Both layouts are three across, so the tight paddings apply to both. The
    flag is still needed for the parts that genuinely differ: reading shows the
    logged hours with its target beside it, editing shows the target alone.
  */
  const reading = !editing;
  const body = (
    <>
      <Animated.View
        style={[styles.labelRow, reading && styles.labelRowReading, editing && styles.labelRowEditing]}
        layout={LinearTransition.springify()}
      >
        {editing && onChangeLabel ? (
          <TextInput
            style={[styles.label, styles.labelEditInput]}
            value={label}
            onChangeText={onChangeLabel}
            placeholder={words.name}
            placeholderTextColor={colors.textFaint}
            returnKeyType="done"
            numberOfLines={1}
          />
        ) : (
          <>
            <Text
              style={[
                styles.label,
                reading && styles.labelReading,
                editing && styles.labelEditing,
                reading && wide && !!target && styles.labelWithTarget,
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
            {/*
              The target rides with the name, not with the value.

              It is read once -- "protein, aiming at 126" -- and then never
              changes, while the number below it changes all day. Keeping them
              in one box made a reading of "29 / 126 g" that had to be parsed
              every time to find the half that had moved. Up here it is a fact
              about the cell; down there is the fact about today.

              Separate `Text`, not one string: the name flexes and truncates,
              the target never does. "Carbohydrates" may lose its tail; the
              number it is aiming at may not.
            */}
            {reading && wide && target ? (
              <Text style={styles.labelTarget} numberOfLines={1}>
                · {t.today.figure(target)}{unit}
              </Text>
            ) : null}
          </>
        )}
      </Animated.View>

      {editing && onChangeTarget ? (
        <TargetEditor
          label={label}
          unit={unit}
          targetText={targetText}
          onChangeTarget={onChangeTarget}
          targetRejected={targetRejected}
          targetLocked={targetLocked}
          onPickUnit={onPickUnit}
        />
      ) : reading && wide && unit ? (
        /*
          Two boxes, two thirds and one third — the same split the edit row
          uses, so a cell keeps its shape when edit mode opens and closes.

          The unit is a box here rather than a word tucked after the number,
          because it is what the number is *in* and belongs beside it at the
          same weight. It is deliberately not pressable: the unit is chosen
          while editing, and a box that looks tappable and is not is worse
          than one that plainly is not — hence the muted label rather than the
          accent one its editable twin wears.

          Only when there *is* a unit. Kcal deliberately passes none — the
          field's own name already says what the number is in — and an empty
          box would spend a third of the cell saying nothing. Those fall
          through to the single-box layout below.
        */
        <View style={styles.editRow}>
          <View style={[styles.valueBox, styles.targetBoxWide]}>
            {readOnly ? (
              <Text
                style={[
                  styles.value,
                  styles.valueWide,
                  value === '' && { color: colors.textFaint },
                ]}
                numberOfLines={1}
              >
                {value === '' ? '—' : value}
              </Text>
            ) : (
              <TextInput
                style={[styles.value, styles.valueWide]}
                value={inputValue}
                onChangeText={(typed) => {
                  const text = unsignedText(typed);
                  setInputValue(text);
                  onChangeValue?.(text);
                }}
                placeholder="—"
                placeholderTextColor={colors.textFaint}
                keyboardType="decimal-pad"
                returnKeyType="done"
                accessibilityLabel={label}
              />
            )}
          </View>

          <View style={[styles.valueBox, styles.unitChip, styles.unitStatic]}>
            <Text style={styles.unitStaticLabel} numberOfLines={1}>{unit}</Text>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.valueBox,
            reading && styles.valueBoxReading,
            reading && wide && styles.valueBoxWide,
            valueRejected && styles.boxRejected,
          ]}
        >
          {readOnly ? (
            <Text
              style={[
                styles.value,
                reading && styles.valueReading,
                reading && wide && styles.valueWide,
                value === '' && { color: colors.textFaint },
              ]}
              numberOfLines={1}
            >
              {value === '' ? '—' : value}
            </Text>
          ) : (
            <TextInput
              style={[
                styles.value,
                reading && styles.valueReading,
                valueRejected && styles.textRejected,
              ]}
              value={inputValue}
              onChangeText={(typed) => {
                // No amount can be negative — see `unsignedText`.
                const text = unsignedText(typed);
                setInputValue(text);
                onChangeValue?.(text);
              }}
              onBlur={() => {
                if (!valueRejected) return;
                setInputValue(value);
                onValueRevert?.();
              }}
              placeholder="—"
              placeholderTextColor={colors.textFaint}
              keyboardType="decimal-pad"
              returnKeyType="done"
              accessibilityLabel={label}
            />
          )}
          {/*
            The target rides inside the same box as the value: they are one
            reading — "three and a half of eight" — and splitting them across
            two rows turns one glance into two.
          */}
          {/*
            Hours only. A nutrition cell carries its target beside the name
            now, and a unitless one — kcal — reaches this layout too, where
            printing it again would state the same number twice in one cell.
          */}
          {target && !(reading && wide) ? (
            /*
              Scrolls sideways, inside the box, like the value beside it.

              A typed number can always be swiped through because it is an
              input; the target was plain text, so a long one — "1.25" — had
              nowhere to go and pushed its unit out past the edge of the box.
              Here it keeps the room the value leaves, clips at the box's edge,
              and the rest is a swipe away. The unit rides with it, so "h" is
              never stranded on its own.
            */
            <ScrollView
              horizontal
              style={styles.targetScroll}
              contentContainerStyle={styles.targetScrollContent}
              showsHorizontalScrollIndicator={false}
              bounces={false}
              overScrollMode="never"
              keyboardShouldPersistTaps="handled"
            >
              <Text style={[styles.target, wide && styles.targetWide]} numberOfLines={1}>
                / {t.today.figure(target)}
              </Text>
              {unit ? (
                <Text style={[styles.unit, wide && styles.targetWide]} numberOfLines={1}>
                  {unit}
                </Text>
              ) : null}
            </ScrollView>
          ) : unit ? (
            <Text style={[styles.unit, wide && styles.targetWide]} numberOfLines={1}>
              {unit}
            </Text>
          ) : null}
        </View>
      )}
    </>
  );

  /*
    A read-only cell is a button that opens something else — until edit mode,
    where its name becomes an input and the whole cell has to stop swallowing
    taps meant for that field. So "read-only" only means "pressable" while the
    panel is being read; editing collapses both kinds of cell onto one layout.
  */
  // `layout` on the cell itself is what makes archiving one smooth: the cells
  // after it slide into the gap instead of snapping.
  if (readOnly && !editing) {
    return (
      <Animated.View
        layout={LinearTransition.springify()}
        style={[styles.cellWrap, wide && styles.cellWrapWide]}
      >
        <PressableScale
          style={[styles.cell, styles.cellReading, color ? { borderColor: color } : null]}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={words.cellA11y(label, value)}
        >
          {body}
        </PressableScale>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      layout={LinearTransition.springify()}
      style={[
        styles.cellWrap,
        editing && styles.cellWrapEditing,
        wide && styles.cellWrapWide,
      ]}
    >
      <View
        style={[
          styles.cell,
          styles.cellReading,
          color ? { borderColor: color } : null,
          hidden && styles.cellHidden,
        ]}
      >
        {body}
      </View>
      {editing && onRemove ? (
        <Pressable
          style={styles.removeButtonEdit}
          onPress={onRemove}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={words.remove(label)}
        >
          <View style={styles.removeButtonCircle}>
            <Text style={styles.removeButtonEditText}>×</Text>
          </View>
        </Pressable>
      ) : null}
      {editing && onToggleHidden ? (
        <Pressable
          style={styles.removeButtonEdit}
          onPress={onToggleHidden}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityState={{ selected: !hidden }}
          accessibilityLabel={hidden ? words.show(label) : words.hide(label)}
        >
          <View style={[styles.eyeCircle, hidden && styles.eyeCircleOff]}>
            {hidden ? (
              <EyeSlashIcon size={10} color={colors.textMuted} weight="bold" />
            ) : (
              <EyeIcon size={10} color={colors.onAccent} weight="bold" />
            )}
          </View>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

/** The dashed "Add …" cell that closes the grid. */
export function AddCell({ label, onPress }: { label: string; onPress?: () => void }) {
  const styles = useGridStyles();

  return (
    <Animated.View
      // Springs in as part of the same movement that opens edit mode, and
      // leaves faster than it arrived.
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(120)}
      layout={LinearTransition.springify()}
      // Always the editing width: this cell only exists while editing.
      style={[styles.cellWrap, styles.cellWrapEditing]}
    >
      <PressableScale
        style={[styles.cell, styles.addCell]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <PlusIcon size={14} color={colors.textMuted} />
        <Text style={styles.addLabel}>{label}</Text>
      </PressableScale>
    </Animated.View>
  );
}

/**
 * The grid the cells sit in.
 *
 * Three across while reading, two while editing. Editing adds a target field
 * to every cell, and three columns cannot carry two numbers each without the
 * inputs becoming unusable — so the roomier two-up layout stays for the job
 * that needs the room.
 *
 * Reading centres its rows. Cells are a fixed third of the width and do not
 * grow, so a final row of one or two would otherwise hug the left edge and
 * leave a lopsided gap; centred, the margins match whatever the count is.
 */
export function Grid({
  children, editing, wide,
}: {
  children: ReactNode;
  editing?: boolean;
  /** See `GridCell`'s `wide` — nutrition only, hours keeps the tighter grid. */
  wide?: boolean;
}) {
  const styles = useGridStyles();

  return (
    <Animated.View
      style={[
        styles.grid,
        editing ? styles.gridEditing : styles.gridReading,
        wide && styles.gridWide,
      ]}
      layout={LinearTransition.springify()}
    >
      {children}
    </Animated.View>
  );
}
