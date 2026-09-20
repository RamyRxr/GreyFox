import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { Button } from './button';
import { TextField } from './text-field';
import { ColorHoneycomb } from './color-honeycomb';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  visible: boolean;
  /** "Category" or "Value" — what the thing being edited is called. */
  kind: string;
  initialName: string;
  initialColor: string;
  onCancel: () => void;
  onSubmit: (name: string, color: string) => void;
}

/**
 * Rename a series and recolour it, from the Graphs screen.
 *
 * Only the two things the chart cares about. Targets, units and archiving are
 * asked for where they belong — on Hours and on Nutrition — and duplicating
 * them here would make this a second, competing editor for the same record.
 *
 * **One colour, both marks.** The line and its dashed target share it, because
 * they are the same series said twice; giving the goal its own colour would
 * make a chart of four categories a chart of eight unrelated colours.
 */
export function EditSeriesDialog({
  visible, kind, initialName, initialColor, onCancel, onSubmit,
}: Props) {
  const styles = useStyles();

  /*
    Seeded on mount, not synced by an effect. The caller keys this dialog on
    what is being edited, so opening it on a different series is a fresh
    mount — see the same note on `FoodFormSheet`.
  */
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);

  const canSubmit = name.trim().length > 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.header}>
              <Text style={styles.title}>Edit {kind.toLowerCase()}</Text>
              <Text style={styles.subtitle}>
                The colour marks its line and its target line alike
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Name</Text>
              <View style={styles.inputBox}>
                <TextField
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Name"
                  placeholderTextColor={colors.textFaint}
                  accessibilityLabel={`${kind} name`}
                />
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Colour</Text>
                <View style={styles.swatchRow}>
                  <View style={[styles.swatch, { backgroundColor: color }]} />
                  <Text style={styles.hex}>{color.toUpperCase()}</Text>
                </View>
              </View>
              <ColorHoneycomb value={color} onChange={setColor} />
            </View>

            <View style={styles.actions}>
              <Button
                variant="secondary"
                label="Cancel"
                onPress={onCancel}
                style={styles.action}
              />
              <Button
                label="Save"
                onPress={() => canSubmit && onSubmit(name.trim(), color)}
                style={[styles.action, !canSubmit && styles.disabled]}
              />
            </View>
          </Pressable>
        </ScrollView>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    paddingHorizontal: t.spacing.md,
  },
  scrollContent: { flexGrow: 1, justifyContent: 'center' },
  sheet: {
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.xl,
    padding: t.spacing.xl,
    gap: t.spacing.lg,
  },
  header: { gap: t.spacing.xs, marginBottom: t.spacing.xs },
  title: { fontSize: 18, fontWeight: '700', color: t.colors.text, letterSpacing: -0.3 },
  subtitle: { ...typography.caption, color: t.colors.textMuted },
  section: { gap: t.spacing.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.textSecondary,
    letterSpacing: -0.2,
  },
  swatchRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  hex: { ...typography.caption, fontSize: 12, color: t.colors.textFaint },
  inputBox: {
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  input: {
    ...typography.row,
    fontSize: 15.5,
    color: t.colors.text,
    height: t.layout.fieldHeight,
  },
  actions: { flexDirection: 'row', gap: t.spacing.sm, marginTop: t.spacing.xs },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
}));
