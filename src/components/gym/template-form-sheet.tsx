import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import {
  ClipboardTextIcon, MinusIcon, PlusIcon, TimerIcon,
} from 'phosphor-react-native';

import { Button } from '../ui/button';
import { Card, CardLabel } from '../layout/card';
import { Field } from '../ui/field';
import { SectionDivider } from '../layout/section-divider';
import { SheetFrame } from '../layout/sheet-frame';
import { TextField } from '../ui/text-field';
import { Toggle } from '../ui/toggle';
import { formatRest, parseNumber } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';
import type { WorkoutTemplate } from '@/types';

/** One tap of the rest stepper. Rest is adjusted in fives, never in ones. */
const REST_STEP = 5;
/** One tap of the duration stepper. A session is planned in five-minute blocks. */
const MINUTES_STEP = 5;

const REST_MAX = 60 * 60;
const MINUTES_MAX = 8 * 60;

interface Props {
  visible: boolean;
  /** Render as a whole screen instead of a window. See `SheetFrame`. */
  inline?: boolean;
  /** Null while adding, the template being changed while editing. */
  template: WorkoutTemplate | null;
  /** The global rest this template follows unless it overrides it. */
  defaultRestSeconds: number;
  onClose: () => void;
  onSave: (values: {
    name: string;
    description: string;
    restSeconds: number | null;
    plannedMinutes: number | null;
  }) => void;
}

/**
 * Add or edit a workout template.
 *
 * **Split by rules, not stacked in panels**, the same way the Gym settings
 * screen and Foods & Meals separate their sections — a `SectionDivider` reads
 * as a chapter break, where a boxed panel implies the section is a peer of the
 * cards inside it.
 *
 * **The two timings are steppers, not text fields.** Both are adjusted in
 * coarse jumps far more often than they are typed, and both are read back as
 * a single number on the template's own page — so the control shows that
 * number at the size it will be read, with the box still there for the times a
 * preset is not what you want.
 *
 * **Rest inherits by default.** A template with no opinion stores `null` and
 * follows Settings as it changes; copying the current default in at creation
 * would freeze it, and raising the global rest later would leave every
 * existing template on the old value with nothing to explain why. The switch
 * is what makes that visible rather than hiding it behind an empty field.
 */
export function TemplateFormSheet({
  visible, inline, template, defaultRestSeconds, onClose, onSave,
}: Props) {
  const [name, setName] = useState(template?.name ?? '');
  const [description, setDescription] = useState(template?.description ?? '');

  const [overridesRest, setOverridesRest] = useState(template?.restSeconds !== null
    && template?.restSeconds !== undefined);
  const [rest, setRest] = useState(template?.restSeconds ?? defaultRestSeconds);
  const [minutes, setMinutes] = useState(template?.plannedMinutes ?? 0);

  const trimmed = name.trim();

  const save = () => {
    if (trimmed.length === 0) return;
    onSave({
      name: trimmed,
      description: description.trim(),
      restSeconds: overridesRest ? rest : null,
      // Zero is "no plan", not a zero-minute session.
      plannedMinutes: minutes > 0 ? minutes : null,
    });
  };

  return (
    <SheetFrame
      visible={visible}
      inline={inline}
      title={template ? 'Edit template' : 'New template'}
      subtitle={template ? template.name : 'A repeatable session'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" label="Cancel" onPress={onClose} style={styles.action} />
          <Button
            label={template ? 'Save changes' : 'Add template'}
            onPress={save}
            style={styles.action}
          />
        </>
      }
    >
      {/* ---------------------------------------------------------- identity */}

      <SectionDivider
        label="The day"
        icon={<ClipboardTextIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <CardLabel>What it is called</CardLabel>
        <View style={styles.fields}>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Push day" />
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Heavy chest, light triceps"
            multiline
          />
          <Text style={styles.hint}>
            The description shows under the name on this day&apos;s own page. One
            line about what it is for is usually enough.
          </Text>
        </View>
      </Card>

      {/* ----------------------------------------------------------- pacing */}

      <SectionDivider
        label="Pacing"
        icon={<TimerIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <CardLabel>Rest between sets</CardLabel>

        <View style={styles.inheritRow}>
          <View style={styles.inheritText}>
            <Text style={styles.inheritLabel}>Set a rest just for this day</Text>
            <Text style={styles.inheritHint}>
              {overridesRest
                ? 'This day ignores the global rest.'
                : `Following the global ${formatRest(defaultRestSeconds)}, and will keep following it if you change it.`}
            </Text>
          </View>
          <Toggle value={overridesRest} onValueChange={setOverridesRest} />
        </View>

        {overridesRest ? (
          <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)}>
            <Stepper
              value={rest}
              unit="seconds"
              display={formatRest(rest)}
              min={0}
              max={REST_MAX}
              step={REST_STEP}
              onChange={setRest}
              label="rest"
            />
          </Animated.View>
        ) : (
          <View style={styles.inherited}>
            <Text style={styles.inheritedValue}>{formatRest(defaultRestSeconds)}</Text>
            <Text style={styles.inheritedLabel}>inherited from Settings</Text>
          </View>
        )}
      </Card>

      <Card>
        <CardLabel>Workout duration</CardLabel>
        <Stepper
          value={minutes}
          unit="minutes"
          display={minutes > 0 ? `${minutes}` : '—'}
          min={0}
          max={MINUTES_MAX}
          step={MINUTES_STEP}
          onChange={setMinutes}
          label="workout duration"
        />
        <Text style={styles.cardHint}>
          A plan, never a measurement. Once this day has actually been run, its
          page shows the real average instead and this becomes the fallback.
          Leave it at zero for no plan at all.
        </Text>
      </Card>
    </SheetFrame>
  );
}

/**
 * A big value between two steppers, with the number still typeable.
 *
 * The same control the Gym settings screen uses for the global rest, so the
 * two places that set a rest set it the same way. The display doubles as the
 * stat tile this field writes — what you see here is what the template's page
 * will show.
 */
function Stepper({
  value, unit, display, min, max, step, onChange, label,
}: {
  value: number;
  unit: string;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  label: string;
}) {
  const clamp = (next: number) => Math.min(Math.max(Math.round(next), min), max);

  return (
    <View style={styles.stepperRow}>
      <Pressable
        style={[styles.stepperButton, value <= min && styles.stepperOff]}
        onPress={value <= min ? undefined : () => onChange(clamp(value - step))}
        accessibilityRole="button"
        accessibilityLabel={`Less ${label}`}
        accessibilityState={{ disabled: value <= min }}
      >
        <MinusIcon size={16} color={colors.accent} weight="bold" />
      </Pressable>

      <View style={styles.valueBox}>
        <TextField
          style={styles.valueInput}
          value={value > 0 ? String(value) : ''}
          placeholder={display}
          placeholderTextColor={colors.textFaint}
          onChangeText={(text) => onChange(clamp(parseNumber(text) ?? 0))}
          keyboardType="number-pad"
          selectTextOnFocus
          accessibilityLabel={label}
        />
        <Text style={styles.valueUnit}>{unit}</Text>
      </View>

      <Pressable
        style={[styles.stepperButton, value >= max && styles.stepperOff]}
        onPress={value >= max ? undefined : () => onChange(clamp(value + step))}
        accessibilityRole="button"
        accessibilityLabel={`More ${label}`}
        accessibilityState={{ disabled: value >= max }}
      >
        <PlusIcon size={16} color={colors.accent} weight="bold" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  fields: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  hint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    lineHeight: 16,
    marginTop: -spacing.xs,
  },
  cardHint: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textFaint,
    lineHeight: 16,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },

  /* --- the inherit switch --- */
  inheritRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  inheritText: { flex: 1, gap: 2 },
  inheritLabel: { ...typography.row, color: colors.text },
  inheritHint: { ...typography.caption, fontSize: 12, color: colors.textMuted, lineHeight: 15 },
  inherited: {
    alignItems: 'center',
    paddingBottom: spacing.lg,
    gap: 1,
  },
  inheritedValue: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  inheritedLabel: { ...typography.caption, fontSize: 12, color: colors.textFaint },

  /* --- stepper --- */
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  stepperButton: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accent + '44',
  },
  stepperOff: { opacity: 0.35 },
  valueBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  valueInput: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.text,
    // Without this the value visibly jitters as the stepper changes its width.
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  valueUnit: { ...typography.caption, fontSize: 12, color: colors.textFaint },
});
