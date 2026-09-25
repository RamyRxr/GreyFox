import { ReactNode, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from 'react-native-reanimated';
import { EyeIcon, EyeSlashIcon, LockSimpleIcon, PlusIcon } from 'phosphor-react-native';

import { PressableScale } from '../ui/pressable-scale';
import { unsignedText } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  label: string;
  /** The raw number as text. Empty string means nothing logged. */
  value: string;
  onChangeValue?: (text: string) => void;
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

/** What a screen reader says about a goal box that will not take typing. */
const LOCKED_HINT = 'Past days keep the goal they had. Goals can be changed from today on.';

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
  label, value, onChangeValue, unit, color, editing, onRemove, hidden, onToggleHidden,
  readOnly, onPress,
  target, targetText, onChangeTarget, targetRejected, targetLocked, onChangeLabel, onPickUnit,
  wide,
}: Props) {
  const styles = useStyles();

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

  const editingTarget = !!editing && onChangeTarget !== undefined;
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
            placeholder="Name"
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
                · {target}{unit}
              </Text>
            ) : null}
          </>
        )}
      </Animated.View>

      {/*
        One box, not two. While editing, the only thing a cell offers is its
        target — the logged hours are already typed straight into the same
        cell in normal mode, so repeating that field here would be two inputs
        for one number and a cell too tall for three columns.
      */}
      {editingTarget && onPickUnit ? (
        /*
          Nutrition's edit row: two thirds target, one third unit. The target
          is the number being typed and needs the room; the unit is three
          characters at most and is chosen by tapping, not typing.
        */
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(110)}
          style={styles.editRow}
        >
          <View
            style={[
              styles.valueBox,
              styles.targetBox,
              styles.targetBoxWide,
              targetLocked && styles.targetBoxLocked,
            ]}
          >
            {targetLocked ? <LockSimpleIcon size={11} color={colors.textFaint} /> : null}
            <TextInput
              style={[
                styles.value,
                styles.valueEditingSmall,
                targetLocked && styles.targetLockedText,
              ]}
              value={targetText}
              onChangeText={(typed) => onChangeTarget?.(unsignedText(typed))}
              editable={!targetLocked}
              placeholder="—"
              placeholderTextColor={colors.textFaint}
              keyboardType="decimal-pad"
              returnKeyType="done"
              accessibilityLabel={`${label} daily target${unit ? ` in ${unit}` : ''}`}
              accessibilityHint={targetLocked ? LOCKED_HINT : undefined}
            />
          </View>

          <Pressable
            style={[styles.valueBox, styles.targetBox, styles.unitChip]}
            onPress={onPickUnit}
            accessibilityRole="button"
            accessibilityLabel={`${label} unit, currently ${unit ?? 'kcal'}. Tap to choose another.`}
          >
            <Text style={styles.unitChipLabel} numberOfLines={1}>{unit ?? 'kcal'}</Text>
          </Pressable>
        </Animated.View>
      ) : editingTarget ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(110)}
          style={[
            styles.valueBox,
            styles.valueBoxEditing,
            styles.targetBox,
            targetRejected && styles.targetBoxRejected,
            targetLocked && styles.targetBoxLocked,
          ]}
        >
          {targetLocked ? <LockSimpleIcon size={11} color={colors.textFaint} /> : null}
          <TextInput
            style={[
              styles.value,
              styles.valueReading,
              styles.valueEditingSmall,
              targetRejected && styles.targetRejected,
              targetLocked && styles.targetLockedText,
            ]}
            value={targetText}
            onChangeText={(typed) => onChangeTarget?.(unsignedText(typed))}
            editable={!targetLocked}
            placeholder="—"
            placeholderTextColor={colors.textFaint}
            keyboardType="decimal-pad"
            returnKeyType="done"
            accessibilityLabel={`${label} daily target in hours`}
            accessibilityHint={targetLocked ? LOCKED_HINT : undefined}
          />
          <Text style={[styles.targetUnit, targetLocked && styles.targetLockedText]}>h</Text>
        </Animated.View>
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
              style={[styles.value, reading && styles.valueReading]}
              value={inputValue}
              onChangeText={(typed) => {
                // No amount can be negative — see `unsignedText`.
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
            <Text style={[styles.target, wide && styles.targetWide]} numberOfLines={1}>
              / {target}
            </Text>
          ) : null}
          {unit ? (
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
          accessibilityLabel={`${label}, ${value || 'nothing logged'}`}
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
          accessibilityLabel={`Remove ${label}`}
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
          accessibilityLabel={
            hidden ? `Show ${label} on Today` : `Hide ${label} from Today`
          }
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
  const styles = useStyles();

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
  const styles = useStyles();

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

const useStyles = makeStyles((t) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.md,
    paddingHorizontal: 11,
    paddingBottom: 11,
  },
  /* Reading centres its rows, so short rows sit under the middle of the grid. */
  gridReading: { justifyContent: 'center' },
  /*
    Editing runs them from the left instead. A short row simply stops early and
    leaves its unused columns empty on the right, next to the Add cell — the
    two layouts do not have to agree, and this one reads as a list being worked
    through rather than a composition.
  */
  gridEditing: { justifyContent: 'flex-start' },
  /*
    Nutrition's grid, and only nutrition's. A tighter gap and less side padding
    buy the cells the width a "1200 / 2400" reading needs. Hours does not need
    it and does not get it.
  */
  gridWide: { gap: t.spacing.sm, paddingHorizontal: 8 },
  /** Carries the grid sizing so the inner pressable can scale freely. */
  cellWrap: {
    // Three per row, every cell the same width whatever the row holds. No
    // `flexGrow`: growing would make the last row's cells wider than the
    // first's, which is exactly the raggedness this avoids.
    width: '30%',
    position: 'relative',
  },
  /**
   * Three per row while editing too.
   *
   * It fits because an editing cell carries one box, not two: the hours field
   * is not repeated here, so the cell is no taller than a reading one.
   */
  cellWrapEditing: { width: '30%' },
  /** Wider cells, paid for by `gridWide`'s tighter gap. Nutrition only. */
  cellWrapWide: { width: '31.5%' },
  cell: {
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.md,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  /* At a third of the width every point of padding is one the number cannot use. */
  cellReading: { paddingHorizontal: 7 },
  addCell: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
    // Stacked: this cell is a third of the width like every other now, and the
    // icon and the words do not share a line at that size.
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 58,
  },
  addLabel: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    textAlign: 'center',
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  labelRowReading: { gap: 5, justifyContent: 'center' },
  labelRowEditing: { justifyContent: 'center' },
  /*
    Centred, so the name sits squarely over the number it labels.

    It was left-aligned and sharing its row with a dot, which put the name off
    to one side of a centred value box — two things that describe each other,
    on two different axes.
  */
  label: {
    ...typography.label,
    color: t.colors.textSecondary,
    flex: 1,
    textAlign: 'center',
  },
  labelReading: { ...typography.caption },
  /* Gives the target beside it room: the name takes what is left, not all. */
  labelWithTarget: { flex: 0, flexShrink: 1 },
  /*
    The target, beside the name.

    Never shrinks — a truncated name is still recognisable, a truncated number
    is a different number.
  */
  labelTarget: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  labelEditing: { flex: 0 },
  /*
    Fills the cell's width so the box lines up with the target field beneath it,
    but centres its text: at a third of the screen the name is usually shorter
    than the box, and left-aligned it sat off to one side of a centred column.
  */
  labelEditInput: {
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.sm,
    paddingHorizontal: 4,
    paddingVertical: 2,
    color: t.colors.text,
    flex: 1,
    textAlign: 'center',
  },
  valueBox: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.sm,
  },
  value: {
    flex: 1,
    paddingVertical: 4,
    ...typography.value,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  /*
    Reading hugs the number instead of filling the cell. An hours figure is
    three characters, and a full-width box left most of itself empty — which
    read as a field waiting for more rather than one already answered.
  */
  /*
    Hugs its contents, and is capped at the cell.

    `alignSelf: 'flex-start'` sized the box to whatever it held and let it grow
    straight past the cell's edge — which is what happened the first time a
    target went from "5" to "5.5": two more characters, and the box hung out of
    the card. Centred with a 100% cap it still shrinks to fit a short reading
    but can never be wider than the cell it lives in.
  */
  valueBoxReading: {
    marginTop: 3,
    alignSelf: 'center',
    maxWidth: '100%',
    paddingHorizontal: 4,
    gap: 2,
  },
  valueBoxEditing: { alignSelf: 'center' },
  /*
    Four characters wide — "12.5" — and no wider.

    A TextInput cannot size itself to its text, so this is the one measurement
    that has to be picked by hand. 34pt held three characters and pushed the
    target out of the cell at the fourth.
  */
  valueReading: { flex: 0, width: 28, paddingHorizontal: 0 },
  /*
    Nutrition's reading box fills its cell instead of hugging the number.

    Hugging is right for hours — three characters in a box that fits them. It
    is wrong for "1200 / 2400", which simply did not fit in 34pt and spilled
    out of the cell. A box the width of its cell cannot overflow it, and the
    number lands centred in the cell either way.
  */
  valueBoxWide: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 4, gap: 3 },
  /*
    Takes the space the target leaves, and centres itself inside it.

    Three arrangements were tried. `flex: 1` with `textAlign: 'right'` pushed
    the number up against the target — `---29/ 70 g`. Sizing it to its own
    digits pulled the whole reading into the middle as one lump. Filling the
    space and centring *within* it gives the number its own room on both
    sides while the target keeps the right edge: `--29--/ 70 g`.
  */
  valueWide: {
    flex: 1,
    width: undefined,
    minWidth: 20,
    fontSize: 14,
    textAlign: 'center',
  },
  /*
    Only a shade under the value.

    It was 10pt against a 13.5pt value, which made the target read as a
    footnote rather than as the other half of "twenty-nine of seventy". Hours
    sets its target in the same caption size it uses everywhere; this is the
    same idea at the smaller scale a three-across nutrition cell allows.
  */
  targetWide: { fontSize: 12 },
  unit: { ...typography.caption, color: t.colors.textMuted },
  /* The same box as the value, marked out as the thing being aimed at. */
  targetBox: { borderColor: t.colors.accent + '55' },
  /* Refused: over the day's 24 hours, and therefore not saved. */
  targetBoxRejected: { borderColor: t.colors.warm },
  targetRejected: { color: t.colors.warm },
  /*
    Locked: a past day's goal. Recessed rather than outlined in accent — the
    accent border is what says "type here", and this box does not want it.
  */
  targetBoxLocked: { borderColor: t.colors.divider, backgroundColor: t.colors.inset },
  targetLockedText: { color: t.colors.textMuted },
  /** Nutrition's edit row: target takes two thirds, unit the last third. */
  editRow: { flexDirection: 'row', alignItems: 'stretch', gap: 4, marginTop: 4 },
  targetBoxWide: { flex: 2, marginTop: 0, paddingHorizontal: 4 },
  unitChip: {
    flex: 1,
    marginTop: 0,
    paddingHorizontal: 2,
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  /* The same box as the editable unit chip, without the invitation to tap it. */
  unitStatic: { backgroundColor: t.colors.bg },
  unitStaticLabel: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    textAlign: 'center',
  },
  unitChipLabel: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.accent,
    textAlign: 'center',
  },
  targetUnit: { ...typography.caption, fontSize: 12, color: t.colors.accent },
  /* Dimmer than the value: it is the reference, not the reading. */
  /*
    The same size as the value it sits beside.

    They are one reading — "five and a half of five and a half" — and setting
    the second half four points smaller made it look like a footnote about the
    first rather than the other half of it. Colour and weight carry the
    difference instead: this is the reference, not the number you typed.
  */
  target: {
    ...typography.value,
    color: t.colors.textFaint,
    opacity: 0.9,
    fontVariant: ['tabular-nums'],
  },
  /* Switched off: still legible, plainly not part of the reading. */
  cellHidden: { opacity: 0.35 },
  removeButtonEdit: { position: 'absolute', top: -4, right: -4, zIndex: 10 },
  /*
    The same corner as the remove badge, saying the opposite thing.

    Filled while the cell is on and hollow while it is off, so the badge itself
    reads as the switch rather than as a second × in a different colour.
  */
  eyeCircle: {
    width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  eyeCircleOff: {
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  removeButtonCircle: { width: 18, height: 18, borderRadius: 9, backgroundColor: t.colors.warm, alignItems: 'center', justifyContent: 'center' },
  removeButtonEditText: { fontSize: 14, color: 'white', fontWeight: '600', marginTop: -1 },
  valueEditingSmall: { paddingVertical: 2 },
}));
