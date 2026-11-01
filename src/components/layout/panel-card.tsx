import { ReactNode, useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { ArrowUUpLeftIcon, CheckIcon, GearIcon, PencilSimpleIcon } from 'phosphor-react-native';

import { Card } from './card';
import { PressableScale } from '../ui/pressable-scale';
import { useStrings } from '@/i18n';
import { colors, makeStyles, springs, typography } from '@/theme';

interface Props {
  /**
   * Omit where a `SectionDivider` above already names the panel.
   *
   * A rule that says HOURS followed by a card that says "Hours" is the same
   * word twice running, and the second one pushes the content it introduces
   * further down a screen that is mostly content. Without a title the panel is
   * just the surface its contents sit on, which is all it needs to be there.
   */
  title?: string;
  /** Small line under the title — a total, a count. */
  subtitle?: string;
  children: ReactNode;
  /** Omit to render a card with no edit affordance at all. */
  editing?: boolean;
  /** True while a *different* panel is being edited. */
  dimmed?: boolean;
  onToggleEdit?: () => void;
  /**
   * Reverts everything done since edit mode opened, then closes it.
   *
   * Omit on panels where edit mode changes nothing that could be taken back —
   * a Discard that discards nothing is worse than no Discard, because it
   * promises a safety net that is not there.
   */
  onDiscard?: () => void;
  /** Overrides the default "Edit" / "Done" wording. */
  editLabel?: string;
  doneLabel?: string;
  /** Called when the settings button is pressed. */
  onSettings?: () => void;
}

/**
 * A titled panel with its edit controls at the foot.
 *
 * The title leads — centred, large — because the card's name used to be the
 * least prominent thing on it, crammed into a corner beside an "Edit" text
 * link.
 *
 * **The control is a pill, not a bar.** It spanned the full width for a while,
 * on the reasoning that edit mode acts on the whole panel. It does, but a bar
 * that wide reads as a footer for the card rather than as a button in it, and
 * it gave every panel a heavy horizontal line at the bottom that competed with
 * the panel below. A centred pill says the same thing at a tenth of the visual
 * weight.
 *
 * **Editing offers two ways out, not one.** Previously the only exit was
 * "Done", which committed — there was no way to back out of a category you had
 * just archived by accident. Discard restores the panel to how it was when
 * edit mode opened.
 */
export function PanelCard({
  title, subtitle, children, editing, dimmed, onToggleEdit, onDiscard,
  editLabel: editLabelProp, doneLabel: doneLabelProp, onSettings,
}: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.ui.panel;
  const editLabel = editLabelProp ?? t.common.edit;
  const doneLabel = doneLabelProp ?? t.common.done;

  const showDiscard = !!editing && !!onDiscard;
  /*
    What the screen reader calls this panel.

    The title is optional now — a `SectionDivider` above often names it — but
    "Discard changes to undefined" is never an acceptable announcement, so the
    controls fall back to a generic noun rather than interpolating nothing.
  */
  const name = title ?? words.thisPanel;

  return (
    <Card dimmed={dimmed}>
      {title ? (
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}

      {children}

      {onToggleEdit ? (
        <Animated.View style={styles.controls} layout={LinearTransition.springify()}>
          {showDiscard ? (
            <Animated.View
              // Exit is quicker and quieter than entry: arriving should be
              // noticed, leaving should not.
              entering={FadeIn.duration(180)}
              exiting={FadeOut.duration(110)}
              layout={LinearTransition.springify()}
            >
              <PressableScale
                style={[styles.pill, styles.discardPill]}
                onPress={onDiscard}
                accessibilityRole="button"
                accessibilityLabel={words.discardChanges(name)}
              >
                <ArrowUUpLeftIcon size={13} color={colors.warm} />
                <Text style={[styles.pillLabel, { color: colors.warm }]}>{words.discard}</Text>
              </PressableScale>
            </Animated.View>
          ) : null}

          <Animated.View layout={LinearTransition.springify()}>
            <EditPill
              editing={!!editing}
              onPress={onToggleEdit}
              editLabel={editLabel}
              doneLabel={doneLabel}
              title={name}
            />
          </Animated.View>

          {onSettings ? (
            <Animated.View layout={LinearTransition.springify()}>
              <PressableScale
                style={[styles.pill, styles.settingsPill]}
                onPress={onSettings}
                accessibilityRole="button"
                accessibilityLabel={words.settingsFor(name)}
              >
                <GearIcon size={16} color={colors.textSecondary} />
              </PressableScale>
            </Animated.View>
          ) : null}
        </Animated.View>
      ) : null}
    </Card>
  );
}

/**
 * The pill that opens and closes edit mode.
 *
 * Its two states cross-fade rather than swap. An instant switch between a
 * pencil and a tick at the same position reads as a glitch — the eye catches
 * the change but not what changed. Overlapping the two labels and running the
 * fill colour, both driven by one spring, makes it a single movement.
 *
 * Both labels are stacked in the same grid position, so the pill is as wide as
 * the *longer* of the two and never resizes mid-transition. Resizing while
 * cross-fading is what would make the neighbouring Discard pill jitter.
 */
function EditPill({
  editing, onPress, editLabel, doneLabel, title,
}: {
  editing: boolean;
  onPress: () => void;
  editLabel: string;
  doneLabel: string;
  title: string;
}) {
  const styles = useStyles();
  const words = useStrings().ui.panel;

  /*
    Pulled out of the worklet rather than read inside it.

    A worklet captures what it closes over and Reanimated serialises that to
    the UI thread — closing over `colors` sends the whole palette across and
    ties the animation to a module binding it cannot see change. Two plain
    strings are the actual dependency, and naming them is what makes the
    re-capture on a theme change obvious instead of incidental.
  */
  const { inset, accent, divider } = colors;

  const progress = useSharedValue(editing ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(editing ? 1 : 0, springs.crisp);
  }, [editing, progress]);

  const fill = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      [inset, accent],
    ),
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      [divider, accent],
    ),
  }));

  // The two faces cross at the midpoint, where neither is legible anyway, so
  // the swap is invisible rather than merely fast.
  const editFace = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const doneFace = useAnimatedStyle(() => ({ opacity: progress.value }));

  // A hair of lift as it becomes the primary action.
  const lift = useDerivedValue(() => -progress.value);
  const wrapper = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: editing }}
      accessibilityLabel={editing ? words.doneEditing(doneLabel, title) : words.edit(editLabel, title)}
    >
      <Animated.View style={[styles.pill, fill, wrapper]}>
        {/* Sizing face: invisible, but it is what gives the pill its width. */}
        <View style={styles.sizer} aria-hidden>
          <PencilSimpleIcon size={13} color="transparent" />
          <Text style={[styles.pillLabel, { color: 'transparent' }]}>
            {editLabel.length >= doneLabel.length ? editLabel : doneLabel}
          </Text>
        </View>

        <Animated.View style={[styles.face, editFace]} pointerEvents="none">
          <PencilSimpleIcon size={13} color={colors.textSecondary} />
          <Text style={styles.pillLabel}>{editLabel}</Text>
        </Animated.View>

        <Animated.View style={[styles.face, doneFace]} pointerEvents="none">
          <CheckIcon size={13} color={colors.onAccent} weight="bold" />
          <Text style={[styles.pillLabel, styles.pillLabelDone]}>{doneLabel}</Text>
        </Animated.View>
      </Animated.View>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  head: {
    alignItems: 'center',
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    gap: 2,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: t.colors.text,
  },
  subtitle: {
    ...typography.caption,
    color: t.colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingTop: t.spacing.xs,
    paddingBottom: t.spacing.lg,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    // 44px of vertical hit area once the label's line height is counted, which
    // is the smallest target that does not get mistapped.
    paddingVertical: 11,
    paddingHorizontal: 20,
    borderRadius: t.radius.pill,
    borderWidth: 1,
  },
  discardPill: {
    backgroundColor: 'transparent',
    borderColor: t.colors.warm + '44',
  },
  settingsPill: {
    backgroundColor: t.colors.inset,
    borderColor: t.colors.divider,
    paddingHorizontal: 16,
    paddingVertical: 11,
    minHeight: 44,
  },
  /** Occupies the pill's space without being seen. See `EditPill`. */
  sizer: { flexDirection: 'row', alignItems: 'center', gap: 6, opacity: 0 },
  face: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pillLabel: { ...typography.label, fontWeight: '600', color: t.colors.textSecondary },
  pillLabelDone: { color: t.colors.onAccent },
}));
