import { Modal, Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { WarningIcon } from 'phosphor-react-native';

import { colors, makeStyles, typography } from '@/theme';

interface Props {
  visible: boolean;
  message: string;
  onDismiss: () => void;
  /** The button's words. "Got it" unless the refusal suggests a next step. */
  action?: string;
}

/**
 * A refusal, in the middle of the screen.
 *
 * **Centre, not beside the field.** The inline version of this sat under the
 * name box, which is the right place for a validation message you can see
 * while you fix it — and the wrong place for this one. It fires from a button
 * in the window's *header*, often with the body scrolled somewhere else
 * entirely, so the explanation for why nothing happened appeared off-screen
 * and the press read as a dead button.
 *
 * A `Modal` rather than an absolutely-placed view, because the sheet's body
 * scrolls: anything positioned inside it slides away with the content, and
 * "middle of the screen" has to mean the screen.
 *
 * It keeps the gold it had. Gold is the achievement colour everywhere else in
 * this app, which would normally rule it out — but a duplicate refusal is not
 * a failure, it is the app telling you the thing you wanted already exists.
 * `warm` would read as "something went wrong", and nothing did.
 */
export function CentreNotice({ visible, message, onDismiss, action = 'Got it' }: Props) {
  const styles = useStyles();

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss}>
      <Animated.View
        entering={FadeIn.duration(140)}
        exiting={FadeOut.duration(110)}
        style={styles.scrim}
      >
        {/* Anywhere outside the box dismisses it — there is nothing to confirm. */}
        <Pressable style={styles.scrimFill} onPress={onDismiss} accessibilityLabel="Dismiss" />

        <Animated.View entering={ZoomIn.duration(170)} style={styles.box}>
          <View style={styles.head}>
            <WarningIcon size={16} color={colors.gold} />
            <Text style={styles.title}>Already saved</Text>
          </View>

          <Text style={styles.message}>{message}</Text>

          <Pressable
            style={styles.action}
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel={action}
          >
            <Text style={styles.actionLabel}>{action}</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  scrim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: t.spacing.xl,
    // Same scrim as every window in the app — see `WindowFrame`.
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  scrimFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  box: {
    width: '100%',
    maxWidth: 340,
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.goldMuted,
    borderWidth: 1,
    borderColor: t.colors.gold + '55',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: { ...typography.row, fontWeight: '700', color: t.colors.gold },
  message: { ...typography.caption, color: t.colors.text, lineHeight: 19 },
  action: {
    alignSelf: 'flex-end',
    paddingVertical: 7,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.gold,
  },
  actionLabel: { ...typography.label, fontWeight: '700', color: t.colors.onAccent },
}));
