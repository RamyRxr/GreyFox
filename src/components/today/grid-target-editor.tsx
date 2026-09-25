import { Pressable, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { LockSimpleIcon } from 'phosphor-react-native';

import { useGridStyles } from './grid-styles';
import { unsignedText } from '@/lib';
import { colors } from '@/theme';

/** What a screen reader says about a goal box that will not take typing. */
const LOCKED_HINT = 'Past days keep the goal they had. Goals can be changed from today on.';

interface Props {
  label: string;
  unit?: string;
  /** The goal as typed — see `GridCell`'s `targetText`. */
  targetText?: string;
  onChangeTarget: (text: string) => void;
  targetRejected?: boolean;
  targetLocked?: boolean;
  /** Given, the row splits into a target box and a unit chip. Nutrition only. */
  onPickUnit?: () => void;
}

/**
 * What a cell offers in edit mode: its goal, and nothing else.
 *
 * One box, not two. The logged value is already typed straight into the same
 * cell in normal mode, so repeating that field here would be two inputs for
 * one number and a cell too tall for three columns.
 *
 * Drawn from the grid's own stylesheet, so a cell keeps its shape as edit
 * mode opens and closes.
 */
export function TargetEditor({
  label, unit, targetText, onChangeTarget, targetRejected, targetLocked, onPickUnit,
}: Props) {
  const styles = useGridStyles();

  if (onPickUnit) {
    /*
      Nutrition's edit row: two thirds target, one third unit. The target
      is the number being typed and needs the room; the unit is three
      characters at most and is chosen by tapping, not typing.
    */
    return (
      <Animated.View
        entering={FadeIn.duration(180)}
        exiting={FadeOut.duration(110)}
        style={styles.editRow}
      >
        <View
          style={[
            styles.valueBox,
            styles.targetBox,
            styles.targetBoxWide,
            targetLocked && styles.targetBoxLocked,
          ]}
        >
          {targetLocked ? <LockSimpleIcon size={11} color={colors.textFaint} /> : null}
          <TextInput
            style={[
              styles.value,
              styles.valueEditingSmall,
              targetLocked && styles.targetLockedText,
            ]}
            value={targetText}
            onChangeText={(typed) => onChangeTarget(unsignedText(typed))}
            editable={!targetLocked}
            placeholder="—"
            placeholderTextColor={colors.textFaint}
            keyboardType="decimal-pad"
            returnKeyType="done"
            accessibilityLabel={`${label} daily target${unit ? ` in ${unit}` : ''}`}
            accessibilityHint={targetLocked ? LOCKED_HINT : undefined}
          />
        </View>

        <Pressable
          style={[styles.valueBox, styles.targetBox, styles.unitChip]}
          onPress={onPickUnit}
          accessibilityRole="button"
          accessibilityLabel={`${label} unit, currently ${unit ?? 'kcal'}. Tap to choose another.`}
        >
          <Text style={styles.unitChipLabel} numberOfLines={1}>{unit ?? 'kcal'}</Text>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(110)}
      style={[
        styles.valueBox,
        styles.valueBoxEditing,
        styles.targetBox,
        targetRejected && styles.targetBoxRejected,
        targetLocked && styles.targetBoxLocked,
      ]}
    >
      {targetLocked ? <LockSimpleIcon size={11} color={colors.textFaint} /> : null}
      <TextInput
        style={[
          styles.value,
          styles.valueReading,
          styles.valueEditingSmall,
          targetRejected && styles.targetRejected,
          targetLocked && styles.targetLockedText,
        ]}
        value={targetText}
        onChangeText={(typed) => onChangeTarget(unsignedText(typed))}
        editable={!targetLocked}
        placeholder="—"
        placeholderTextColor={colors.textFaint}
        keyboardType="decimal-pad"
        returnKeyType="done"
        accessibilityLabel={`${label} daily target in hours`}
        accessibilityHint={targetLocked ? LOCKED_HINT : undefined}
      />
      <Text style={[styles.targetUnit, targetLocked && styles.targetLockedText]}>h</Text>
    </Animated.View>
  );
}
