import { useState } from 'react';
import { Text, View } from 'react-native';

import { WindowFrame } from '../layout/window-frame';
import { Button } from './button';
import { TextField } from './text-field';
import { ColorHoneycomb } from './color-honeycomb';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';

interface Props {
  visible: boolean;
  /** What is being edited — an hours category, or a nutrition value. */
  kind: 'Category' | 'Value';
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
  const t = useStrings();
  const words = t.ui.editSeries;

  /*
    Seeded on mount, not synced by an effect. The caller keys this dialog on
    what is being edited, so opening it on a different series is a fresh
    mount — see the same note on `FoodFormSheet`.
  */
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);

  const canSubmit = name.trim().length > 0;

  return (
    <WindowFrame
      visible={visible}
      title={words.title[kind]}
      subtitle={words.subtitle}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" label={t.common.cancel} onPress={onCancel} style={styles.action} />
          <Button
            label={t.common.save}
            onPress={() => canSubmit && onSubmit(name.trim(), color)}
            style={[styles.action, !canSubmit && styles.disabled]}
          />
        </>
      }
    >
      <View style={styles.section}>
        <Text style={styles.label}>{words.name}</Text>
        <View style={styles.inputBox}>
          <TextField
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder={words.name}
            placeholderTextColor={colors.textFaint}
            accessibilityLabel={words.nameOf[kind]}
          />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>{words.colour}</Text>
          <View style={styles.swatchRow}>
            <View style={[styles.swatch, { backgroundColor: color }]} />
            <Text style={styles.hex}>{color.toUpperCase()}</Text>
          </View>
        </View>
        <ColorHoneycomb value={color} onChange={setColor} />
      </View>
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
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
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
}));
