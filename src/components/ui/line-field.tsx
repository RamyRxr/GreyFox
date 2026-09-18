import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type TextInputProps } from 'react-native';

import { TextField } from './text-field';
import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  /** Sits above the field, small and set in capitals. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  /** The field that names the thing gets the bigger type. */
  size?: 'title' | 'body';
  multiline?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  selectTextOnFocus?: boolean;
  /** An adornment inside the field, after the text — a unit, usually. */
  right?: ReactNode;
  accessibilityLabel?: string;
}

/**
 * A text field that looks like one.
 *
 * The meal window had its name and note set as bare text on the background —
 * no border, no label, nothing but a placeholder — on the reasoning that a box
 * around a heading tells you to enter data into something the placeholder has
 * already explained. That was wrong in use: with nothing to distinguish it
 * from a caption, people read the placeholder as a label for something else
 * and never tapped it. A field that is not recognisable as a field is not a
 * field.
 *
 * So: a name above it, a surface under it, and a rule along the bottom that
 * turns accent while it has focus. That is three separate signals that this
 * takes typing, and it still weighs far less than a fully boxed input — the
 * rule is the only hard edge, and it is the edge that moves when you tap.
 *
 * Focus is tracked here rather than passed in because it is nobody else's
 * business: no caller has ever needed to know, and threading it through props
 * is how a form ends up with a piece of state per field.
 */
export function LineField({
  label, value, onChangeText, placeholder, size = 'body', multiline,
  keyboardType, selectTextOnFocus, right, accessibilityLabel,
}: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, focused && styles.labelOn]}>
        {label.toUpperCase()}
      </Text>
      <View
        style={[
          styles.line,
          multiline && styles.lineTall,
          focused && styles.lineOn,
        ]}
      >
        <TextField
          style={[
            styles.input,
            size === 'title' && styles.inputTitle,
            multiline && styles.inputMultiline,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          multiline={multiline}
          keyboardType={keyboardType}
          selectTextOnFocus={selectTextOnFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={accessibilityLabel ?? label}
        />
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.textMuted,
    paddingLeft: 2,
  },
  /* The label answers the rule: both go accent while the field has focus. */
  labelOn: { color: colors.accent },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.inset,
    /*
      Square along the bottom, so the rule reads as an edge of the field rather
      than as a line drawn under a rounded box.
    */
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.divider,
  },
  lineOn: { borderBottomColor: colors.accent },
  lineTall: { alignItems: 'flex-start', paddingVertical: spacing.sm },
  input: {
    flex: 1,
    ...typography.row,
    fontSize: 15,
    color: colors.text,
    height: 44,
  },
  inputTitle: { fontSize: 17, fontWeight: '600', height: 48 },
  inputMultiline: { height: undefined, minHeight: 40, textAlignVertical: 'top' },
});
