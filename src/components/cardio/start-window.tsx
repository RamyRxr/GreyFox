import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CaretLeftIcon, PlayIcon } from 'phosphor-react-native';

import { WindowFrame } from '../layout/window-frame';
import { PanelDivider } from '../layout/section-divider';
import { Button } from '../ui/button';
import { KindIcon } from './kind-icon';
import { TargetStep } from './target-step';
import { useCardioTypes } from '@/features/cardio';
import {
  targetFromInput, type CardioTarget, type TargetInput, type TargetKind,
} from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioType } from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
  onStart: (type: CardioType, target: CardioTarget) => void;
}

const EMPTY_INPUT: TargetInput = { kcal: '', km: '', hours: '', minutes: '' };

/**
 * Pick an activity, then a target — **one window with two steps**, not two
 * windows.
 *
 * Ramy asked for the target to be "a new window". Opening a second native
 * Modal over the first is the thing Android handles worst: it can come up
 * behind, or take the back button away from the one under it. So the window
 * turns into the target step instead — new title, new body, its height
 * animating to fit — with a back arrow in the head that turns it into the
 * activity list again. It looks and behaves like the next window; it is the
 * same one.
 */
export function StartWindow({ visible, onClose, onStart }: Props) {
  const styles = useStyles();
  const types = useCardioTypes();

  const [type, setType] = useState<CardioType | null>(null);
  const [chosen, setChosen] = useState<TargetKind | null>(null);
  const [input, setInput] = useState<TargetInput>(EMPTY_INPUT);

  const target = chosen === null ? null : targetFromInput(chosen, input);

  const back = () => {
    setType(null);
    setChosen(null);
    setInput(EMPTY_INPUT);
  };

  if (type === null) {
    return (
      <WindowFrame
        visible={visible}
        title="Pick cardio workout"
        subtitle={`${types.length} in total`}
        onClose={onClose}
      >
        <PanelDivider />
        <View style={styles.grid}>
          {types.map((candidate) => (
            <Pressable
              key={candidate.id}
              onPress={() => setType(candidate)}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${candidate.name}. ${candidate.description ?? ''}`}
            >
              <View style={styles.tileIcon}>
                <KindIcon kind={candidate.kind} size={24} color={colors.accent} />
              </View>
              <Text style={styles.tileName} numberOfLines={1}>{candidate.name}</Text>
              {candidate.description ? (
                <Text style={styles.tileHint} numberOfLines={2}>{candidate.description}</Text>
              ) : null}
            </Pressable>
          ))}
        </View>
        {types.length === 0 ? (
          <Text style={styles.empty}>
            No activities yet. Add one in Settings → Cardio, then come back here.
          </Text>
        ) : null}
      </WindowFrame>
    );
  }

  return (
    <WindowFrame
      visible={visible}
      title={type.name}
      subtitle="Choose a target"
      onClose={onClose}
      actions={
        <Pressable
          onPress={back}
          hitSlop={12}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back to the activities"
        >
          <CaretLeftIcon size={16} color={colors.text} weight="bold" />
        </Pressable>
      }
      footer={
        <Button
          label="Start"
          icon={<PlayIcon size={15} color={colors.onAccent} weight="fill" />}
          disabled={target === null}
          onPress={target === null ? undefined : () => onStart(type, target)}
          style={styles.start}
        />
      }
    >
      <TargetStep chosen={chosen} onChoose={setChosen} input={input} onChangeInput={setInput} />
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  /*
    Two to a row: `flexBasis` just under half, and `flexGrow` to take the gap
    back, so an odd last tile still lines up under the left column instead of
    stretching across both.
  */
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '50%',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingVertical: t.spacing.lg,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surface,
    borderTopWidth: 1,
    borderTopColor: t.colors.edgeHighlight,
  },
  pressed: { opacity: 0.7 },
  tileIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
    marginBottom: t.spacing.xs,
  },
  tileName: { ...typography.row, fontWeight: '600', color: t.colors.text, textAlign: 'center' },
  tileHint: {
    ...typography.caption,
    fontSize: 11.5,
    lineHeight: 15,
    color: t.colors.textMuted,
    textAlign: 'center',
  },
  empty: { ...typography.caption, color: t.colors.textMuted, textAlign: 'center' },
  back: {
    width: 36, height: 36, borderRadius: t.radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  start: { flex: 1 },
}));
