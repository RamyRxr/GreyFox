import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { MagnifyingGlassIcon, XCircleIcon } from 'phosphor-react-native';

import { TextField } from './text-field';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}

/**
 * The one search field, used by every list in the app that has one.
 *
 * Modelled on a web reference whose look comes from a hairline ring, a nested
 * inset panel and a gradient edge picked out along the top. Two of those port
 * directly; the gradient does not — there is no `bg-gradient-to-r` here and a
 * one-pixel gradient is not worth an SVG — so the app's existing
 * `edgeHighlight`, which is the same idea at a lower cost, does that job.
 *
 * **The ring brightens on focus.** The reference leans on `:focus-within`,
 * which has no equivalent here, so the field tracks focus itself. It is the
 * only state this control has, and without it there is nothing to say which
 * of two fields on a screen is taking your typing.
 *
 * The clear button appears only once there is something to clear. A permanent
 * one is a permanent invitation to wonder what it does.
 */
export function SearchField({ value, onChangeText, placeholder: placeholderProp }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const placeholder = placeholderProp ?? t.common.search;

  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.ring, focused && styles.ringFocused]}>
      <View style={styles.field}>
        <MagnifyingGlassIcon
          size={16}
          color={focused ? colors.accent : colors.textMuted}
        />

        <TextField
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={placeholder}
        />

        {value.length > 0 ? (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t.ui.search.clear}
          >
            <XCircleIcon size={16} color={colors.textMuted} weight="fill" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  /* The outer hairline, and the only thing that changes on focus. */
  ring: {
    padding: 2,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  ringFocused: { borderColor: t.colors.accent + '77' },
  /*
    The inset panel the reference nests inside its ring.

    **No top edge of its own.** It had one, two points inside the ring's
    own border, and at this size the two did not read as depth — they read
    as a second empty box sitting on top of the search field. The ring is
    already the edge; the panel only needs to be darker than it.
  */
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  input: {
    flex: 1,
    ...typography.row,
    fontSize: 15.5,
    color: t.colors.text,
    // `searchHeight`, not `fieldHeight`. See the note on the token.
    height: t.layout.searchHeight,
  },
}));
