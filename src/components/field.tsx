import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';

interface Props {
  label: string;
  value?: string;
  placeholder?: string;
  onChangeText?: (text: string) => void;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  multiline?: boolean;
  /** Unit suffix rendered inside the field, e.g. "kg". */
  suffix?: string;
}

/** A labelled text input. The label sits above rather than inside the box. */
export function Field({
  label, value, placeholder, onChangeText, keyboardType = 'default', multiline, suffix,
}: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <View style={[styles.box, multiline && styles.multilineBox]}>
        <TextInput
          style={[styles.input, multiline && styles.multiline]}
          value={value}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          multiline={multiline}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 5 },
  label: { ...typography.cardLabel, color: colors.textMuted },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
  },
  multilineBox: { alignItems: 'flex-start' },
  input: {
    flex: 1,
    paddingVertical: 9,
    fontSize: 13.5,
    color: colors.text,
  },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  suffix: { ...typography.label, color: colors.textMuted },
});
