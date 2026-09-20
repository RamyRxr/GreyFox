import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { TextField } from './text-field';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  label: string;
  value?: string;
  placeholder?: string;
  onChangeText?: (text: string) => void;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  multiline?: boolean;
  /** Unit suffix rendered inside the field, e.g. "kg". */
  suffix?: string;
  /** The field that names the thing gets the bigger type. */
  size?: 'body' | 'title';
  /** Sits inside the field, after the text — a photo picker, a button. */
  right?: ReactNode;
  /**
   * A mark inside the field, before the text — almost always an icon.
   *
   * A row of identical grey boxes is legible and characterless, and the label
   * above each one is the only thing telling them apart. A mark inside gives
   * the field an identity you can find without reading, which matters most on
   * the forms that stack three or four of them.
   */
  leading?: ReactNode;
  accessibilityLabel?: string;
}

/**
 * A labelled text input. The label sits above the box rather than inside it.
 *
 * **Why it is boxed on all four sides.** The nutrition windows briefly had a
 * variant of this with only a rule along the bottom, on the argument that a
 * full border is heavy around a heading. It was worse: an underline reads as a
 * divider between two pieces of text as readily as it reads as a field, so the
 * name and the note still looked like a title and a caption. A closed box is
 * the shape people have been taught means "type here", and there is no clever
 * version of that worth the ambiguity.
 *
 * The border and the label go accent together while the field has focus, which
 * is the only moving part: one signal, on the thing being used.
 *
 * Focus is tracked here rather than passed in because it is nobody else's
 * business — no caller has ever needed to know, and threading it through props
 * is how a form ends up with a piece of state per field.
 */
export function Field({
  label, value, placeholder, onChangeText, keyboardType = 'default', multiline,
  suffix, size = 'body', right, leading, accessibilityLabel,
}: Props) {
  const styles = useStyles();

  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, focused && styles.labelOn]}>{label.toUpperCase()}</Text>
      <View
        style={[
          styles.box,
          multiline && styles.multilineBox,
          focused && styles.boxOn,
        ]}
      >
        {leading ? (
          <View style={[styles.leading, multiline && styles.leadingTop]}>{leading}</View>
        ) : null}
        <TextField
          style={[
            styles.input,
            size === 'title' && styles.inputTitle,
            multiline && styles.multiline,
          ]}
          value={value ?? ''}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          onChangeText={onChangeText ?? (() => {})}
          keyboardType={keyboardType}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={accessibilityLabel ?? label}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
        {right}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: 5 },
  label: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: t.colors.textMuted,
    paddingLeft: 2,
  },
  /* The label answers the border: both go accent while the field has focus. */
  labelOn: { color: t.colors.accent },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.sm,
    paddingHorizontal: t.spacing.md,
  },
  boxOn: { borderColor: t.colors.accent },
  /*
    Nudged down by a hair rather than centred.

    Optical centring, not geometric: the icons used here sit high in their own
    box, so a mathematically centred one reads as floating above the text
    baseline beside it.
  */
  leading: { paddingTop: 1 },
  /* On a multiline field the box aligns to the top, so the mark meets line one. */
  leadingTop: { paddingTop: 13 },
  multilineBox: { alignItems: 'flex-start', paddingVertical: t.spacing.sm },
  /*
    44, not the 32 this used to be.

    A field is the thing on a form most likely to be tapped at arm's length on
    a phone, and 32 is under every minimum target there is.
  */
  input: { flex: 1, ...typography.row, fontSize: 15, color: t.colors.text, height: 44 },
  inputTitle: { fontSize: 16.5, fontWeight: '600', height: 46 },
  multiline: { height: undefined, minHeight: 56, textAlignVertical: 'top' },
  suffix: { ...typography.label, fontSize: 13, color: t.colors.textMuted },
}));
