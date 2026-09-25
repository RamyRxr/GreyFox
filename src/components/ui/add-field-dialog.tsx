import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { Button } from './button';
import { TextField } from './text-field';
import { ColorHoneycomb } from './color-honeycomb';
import { parseSubmittedNumber } from '@/lib';
import { categoryColors, colors, makeStyles, typography } from '@/theme';

/**
 * The units a nutrition field can be measured in.
 *
 * A closed list rather than a free-text box, because the unit is not decoration
 * — the Today screen groups fields by it to decide which bars to draw. A typo
 * of "gr" for "g" would silently split protein and carbs onto two bars that
 * each look like a whole.
 *
 * `kcal` is the odd one: it is the only unit shown as a bare number, since
 * "1200 / 2500 kcal" says nothing "1200 / 2500" under a Kcal label does not.
 */
export const NUTRITION_UNITS = ['kcal', 'g', 'mg', 'L'] as const;

interface Props {
  visible: boolean;
  onCancel: () => void;
  onSubmit: (name: string, unit: string, color: string, dailyTarget: number | null) => void;
}

export function AddFieldDialog({ visible, onCancel, onSubmit }: Props) {
  const styles = useStyles();

  const [name, setName] = useState('');
  const [unit, setUnit] = useState<string>('g');
  // Typed as string, not inferred: `categoryColors` is a const tuple, so the
  // inferred type would be the literal first colour and no other could be set.
  const [color, setColor] = useState<string>(categoryColors[0]);
  const [target, setTarget] = useState('');

  /*
    Cleared on the render that opens the window, not in an effect after it:
    an effect paints the last entry for one frame first, and resets only
    after the window is already showing it.
  */
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName('');
      setUnit('g');
      setColor(categoryColors[0]);
      setTarget('');
    }
  }

  const canSubmit = name.trim().length > 0;
  /* The shared rule — see `parseSubmittedNumber`. Zero stays a goal of zero. */
  const parsedTarget = parseSubmittedNumber(target);

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit(
      name.trim(),
      unit,
      color,
      // An empty target is null, not zero. "No goal" and "a goal of nothing"
      // are different facts, and a zero would draw a full progress bar.
      parsedTarget,
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.header}>
              <Text style={styles.title}>New nutrition field</Text>
              <Text style={styles.subtitle}>Give it a name, a unit and a color</Text>
            </View>

            {/*
              Name and target on one line.

              Full-width apart they were two long, shallow boxes stacked up —
              a name field wide enough for a sentence to hold one word, and a
              target field wide enough for a sentence to hold three digits.
              Side by side each one is the width of what goes in it.
            */}
            <View style={styles.section}>
              <View style={styles.pairRow}>
                <View style={styles.grow}>
                  <Text style={styles.sectionLabel}>Field name</Text>
                  <View style={styles.inputBox}>
                    <TextField
                      style={styles.input}
                      value={name}
                      onChangeText={setName}
                      placeholder="Fibre, Sugar…"
                      placeholderTextColor={colors.textFaint}
                      returnKeyType="next"
                      accessibilityLabel="Field name"
                    />
                  </View>
                </View>

                <View style={styles.targetColumn}>
                  <View style={styles.labelRow}>
                    <Text style={styles.sectionLabel}>Target</Text>
                  </View>
                  <View style={styles.inputBox}>
                    <TextField
                      style={[styles.input, styles.targetInput]}
                      value={target}
                      onChangeText={setTarget}
                      placeholder="—"
                      placeholderTextColor={colors.textFaint}
                      keyboardType="decimal-pad"
                      returnKeyType="done"
                      accessibilityLabel="Daily target"
                    />
                    <Text style={styles.inputUnit}>{unit}</Text>
                  </View>
                </View>
              </View>
              <Text style={styles.optional}>A target is optional</Text>
            </View>

            {/* Unit */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Unit</Text>
              <View style={styles.units}>
                {NUTRITION_UNITS.map((option) => {
                  const selected = option === unit;
                  return (
                    <Pressable
                      key={option}
                      style={[styles.unitChip, selected && styles.unitChipOn]}
                      onPress={() => setUnit(option)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Measure in ${option}`}
                    >
                      <Text style={[styles.unitLabel, selected && styles.unitLabelOn]}>
                        {option}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Color */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Color</Text>
              <View style={styles.colorPreview}>
                <View style={[styles.colorDot, { backgroundColor: color }]} />
                <Text style={styles.colorName}>{color.toUpperCase()}</Text>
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
                label="Create"
                onPress={handleSubmit}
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  sheet: {
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.xl,
    padding: t.spacing.xl,
    gap: t.spacing.lg,
  },
  header: {
    gap: t.spacing.xs,
    marginBottom: t.spacing.md,
  },
  title: {
    ...typography.title,
    fontSize: 18,
    fontWeight: '700',
    color: t.colors.text,
  },
  subtitle: {
    ...typography.caption,
    color: t.colors.textMuted,
  },
  section: { gap: t.spacing.sm },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: t.colors.textSecondary,
    letterSpacing: -0.2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
  },
  optional: {
    fontSize: 12,
    color: t.colors.textFaint,
    fontStyle: 'italic',
  },
  units: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  /*
    Sized to the word, not to a quarter of the dialog.

    `flex: 1` stretched four chips across the full width to hold "kcal", "g",
    "mg" and "L" — one of those is a single character sitting in eighty
    points of nothing, and the row read as four big empty buttons rather than
    as a choice between four units.
  */
  unitChip: {
    minWidth: 58,
    alignItems: 'center',
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  unitChipOn: {
    backgroundColor: t.colors.accentMuted,
    borderColor: t.colors.accent,
  },
  unitLabel: {
    ...typography.label,
    fontWeight: '600',
    color: t.colors.textSecondary,
  },
  unitLabelOn: { color: t.colors.accent },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  pairRow: { flexDirection: 'row', gap: t.spacing.sm, alignItems: 'flex-end' },
  grow: { flex: 1, gap: t.spacing.sm },
  targetColumn: { width: 104, gap: t.spacing.sm },
  /* One height for every field on the form. See `t.layout.fieldHeight`. */
  input: {
    flex: 1,
    ...typography.row,
    fontSize: 15.5,
    color: t.colors.text,
    height: t.layout.fieldHeight,
  },
  targetInput: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  inputUnit: {
    ...typography.caption,
    color: t.colors.textMuted,
    fontWeight: '600',
  },
  /* Hugs the swatch and the code rather than spanning the dialog behind them. */
  colorPreview: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  colorDot: { width: 16, height: 16, borderRadius: 8 },
  colorName: {
    ...typography.caption,
    fontWeight: '600',
    color: t.colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: t.spacing.sm,
    marginTop: t.spacing.md,
  },
  action: { flex: 1 },
  disabled: { opacity: 0.4 },
}));
