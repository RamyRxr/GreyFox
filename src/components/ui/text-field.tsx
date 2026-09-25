import { useState } from 'react';
import { unsignedText } from '@/lib';
import { makeStyles } from '@/theme';
import { TextInput, type TextInputProps } from 'react-native';

/** The keyboards a number is typed on. See the note on negatives below. */
const NUMERIC_KEYBOARDS = new Set(['decimal-pad', 'numeric', 'number-pad']);

type Props = Omit<TextInputProps, 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (text: string) => void;
};

/**
 * A `TextInput` that owns the text it is showing.
 *
 * **Why this exists.** A fully controlled input — `value` from a parent,
 * `onChangeText` writing straight back to that parent — hands every keystroke
 * a round trip through the parent's render before the character appears. When
 * that render is expensive (a sheet recomputing meal totals, a screen with
 * several inputs and a chart), the native field and React disagree about what
 * has been typed: React re-renders with the previous string, React Native sets
 * the native text back to it, and characters drop or the cursor jumps to the
 * front. On a slow enough frame the field stops accepting input altogether.
 *
 * `GridCell` — the hours cells on Today, which have always typed cleanly —
 * already solves this by keeping the text in local state and letting the
 * parent catch up. This is that, extracted, so every other field in the app
 * behaves the same way.
 *
 * The effect re-syncs when the *parent* changes the value from elsewhere —
 * loading a saved meal into the composer, discarding an edit — which is the
 * one case local state cannot know about on its own.
 *
 * ## No `selectTextOnFocus`, anywhere in this app
 *
 * It was on every numeric field here, for the obvious convenience: tap a
 * weight, type the new one, done. On Android it maps to `setSelectAllOnFocus`,
 * which re-selects the contents whenever the native text is set while the
 * field has focus — and a controlled field sets its text on every keystroke.
 *
 * So typing `23` produced `3`: the `2` landed, the parent re-rendered, the
 * `2` was selected, and the `3` replaced it. Every field that re-rendered its
 * parent on focus — a cell that highlights while it has the caret, say — had
 * it worst, which is how it survived this long: the fields that were tested
 * did not re-render fast enough to show it.
 *
 * There is no version of select-on-focus worth a field that silently eats
 * digits. If tap-to-replace is wanted back, it belongs in this component as an
 * explicit selection set once on focus and cleared immediately, not as a flag
 * on the platform's own behaviour.
 *
 * ## A number field cannot hold a minus sign
 *
 * On a numeric keyboard the minus is dropped as it is typed, so "−5" shows —
 * and is saved — as 5. No amount in this app can be negative; see
 * `unsignedText`. Doing it here rather than at each call site is what covers
 * every field built on this one, including the ones added later.
 */
export function TextField({ value, onChangeText, style, ...rest }: Props) {
  const styles = useStyles();

  const numeric = rest.keyboardType !== undefined && NUMERIC_KEYBOARDS.has(rest.keyboardType);

  const [text, setText] = useState(value);

  /*
    A value changed from outside replaces the text. Adjusted while rendering
    when the prop changes rather than in an effect; the echo of our own
    keystroke arrives as a value equal to the text already shown, so setting
    it again changes nothing.
  */
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    setText(value);
  }

  return (
    <TextInput
      {...rest}
      style={[styles.base, style]}
      value={text}
      onChangeText={(typed) => {
        const next = numeric ? unsignedText(typed) : typed;
        setText(next);
        onChangeText(next);
      }}
    />
  );
}

const useStyles = makeStyles((t) => ({
  /*
    Android draws its own padding on a TextInput, which makes a field taller
    than the box around it and pushes the text off centre. Every caller here
    sets its own vertical padding, so the platform's is removed rather than
    fought with.
  */
  base: {
    paddingTop: 0,
    paddingBottom: 0,
    // With an explicit height, Android still aligns the text to the top of the
    // box unless told otherwise. Multiline callers set 'top' after this and win.
    textAlignVertical: 'center',
  },
}));
