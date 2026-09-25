import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Button } from './button';
import { ColorHoneycomb } from './color-honeycomb';
import { HOURS_IN_DAY, parseSubmittedNumber, unsignedText } from '@/lib';
import { categoryColors, colors, makeStyles, typography } from '@/theme';

interface Props {
  visible: boolean;
  onCancel: () => void;
  onSubmit: (name: string, color: string, targetHours: number | null) => void;
  /**
   * The most hours this new category's target can be.
   *
   * Every category's target together has to fit in 24 hours, on every day
   * the new target covers — see `maxTargetForNew`. The dialog is told the
   * limit rather than working it out, because the limit depends on which
   * categories are live and on their goal history, and those belong to the
   * screen, not to a form.
   */
  maxTarget: number;
}

export function AddCategoryDialog({ visible, onCancel, onSubmit, maxTarget }: Props) {
  const styles = useStyles();

  const [name, setName] = useState('');
  // Typed as string, not inferred: `categoryColors` is a const tuple, so the
  // inferred type would be the literal first colour and no other could be set.
  const [color, setColor] = useState<string>(categoryColors[0]);
  const [targetHours, setTargetHours] = useState('');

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
      setColor(categoryColors[0]);
      setTargetHours('');
    }
  }

  /*
    The shared rule for a submitted number, so "7,5" and "7.5" mean the same
    here as everywhere else and "5." means 5. It used to be parsed by hand, and
    `parsed && …` turned a target of 0 into no target at all — two facts the
    rest of the app keeps apart. See `parseSubmittedNumber`.
  */
  const target = parseSubmittedNumber(targetHours);

  /*
    Checked while typing, not on Create, so the number is still on screen
    beside the reason it does not fit. A target of more than the day has left
    is a bar that can never fill, and it would squeeze every other target too.
  */
  const overBudget = target !== null && target > maxTarget;
  const limit = Math.round(maxTarget * 10) / 10;

  const canSubmit = name.trim().length > 0 && !overBudget;

  const handleSubmit = () => {
    if (canSubmit) onSubmit(name.trim(), color, target);
  };

  let budgetNote: string;
  if (overBudget) {
    budgetNote = `Too much — targets across every category can add up to ${HOURS_IN_DAY} h, so this one can go up to ${limit} h.`;
  } else if (limit <= 0) {
    budgetNote = `Your other targets already fill all ${HOURS_IN_DAY} h. Leave this blank, or lower another target first.`;
  } else {
    budgetNote = `Applies from today. Up to ${limit} h of the day is still free to aim at.`;
  }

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
              <Text style={styles.title}>New hours category</Text>
              <Text style={styles.subtitle}>Give it a name and choose its color</Text>
            </View>

            {/* Name Input */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Category name</Text>
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="Reading, Sleep, Work…"
                  placeholderTextColor={colors.textFaint}
                  returnKeyType="next"
                  accessibilityLabel="Category name"
                />
              </View>
            </View>

            {/* Color Selector */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Color</Text>
              <View style={styles.colorPreview}>
                <View style={[styles.colorDot, { backgroundColor: color }]} />
                <Text style={styles.colorName}>
                  {color.toUpperCase()}
                </Text>
              </View>
              <ColorHoneycomb value={color} onChange={setColor} />
            </View>

            {/* Target Hours (Optional) */}
            <View style={styles.section}>
              <View style={styles.labelRow}>
                <Text style={styles.sectionLabel}>Daily target</Text>
                <Text style={styles.optional}>(optional)</Text>
              </View>
              <View style={[styles.inputBox, overBudget && styles.inputBoxOver]}>
                <TextInput
                  style={[styles.input, overBudget && styles.inputOver]}
                  value={targetHours}
                  onChangeText={(typed) => setTargetHours(unsignedText(typed))}
                  placeholder="8"
                  placeholderTextColor={colors.textFaint}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  accessibilityLabel="Daily target hours"
                  accessibilityHint={budgetNote}
                />
                <Text style={styles.inputUnit}>h</Text>
              </View>
              <Text
                style={[styles.budgetNote, overBudget && styles.budgetNoteOver]}
                accessibilityLiveRegion={overBudget ? 'polite' : 'none'}
              >
                {budgetNote}
              </Text>
            </View>

            {/* Actions */}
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
  section: {
    gap: t.spacing.sm,
  },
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
  input: {
    flex: 1,
    ...typography.row,
    color: t.colors.text,
    paddingVertical: t.spacing.md,
  },
  inputUnit: {
    ...typography.caption,
    color: t.colors.textMuted,
    fontWeight: '600',
  },
  /*
    Over the day's 24 hours: the box and the number go warm rather than the
    number being cleared, so what was typed stays readable beside why it
    does not fit. The same treatment the Today grid gives a refused target.
  */
  inputBoxOver: { borderColor: t.colors.warm },
  inputOver: { color: t.colors.warm },
  budgetNote: { ...typography.caption, fontSize: 12, color: t.colors.textFaint, lineHeight: 16 },
  budgetNoteOver: { color: t.colors.warm },
  colorPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.inset,
  },
  colorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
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
  action: {
    flex: 1,
  },
  disabled: {
    opacity: 0.4,
  },
}));
