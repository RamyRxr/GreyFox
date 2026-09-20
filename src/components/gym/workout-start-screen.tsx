import { Pressable, Text, View } from 'react-native';
import {
  BarbellIcon, CaretRightIcon, ClipboardTextIcon, PlayIcon, PlusIcon,
} from 'phosphor-react-native';

import { Card } from '../layout/card';
import { FinishedSessionCard } from './finished-session-card';
import { Screen } from '../layout/screen';
import { ScreenHeader } from '../layout/screen-header';
import { SectionDivider } from '../layout/section-divider';
import { useSessionsOn, useWorkoutTemplates } from '@/features/gym';
import { todayKey } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { BuilderSurface } from './workout-builder-host';

interface Props {
  onChangeSurface: (next: BuilderSurface) => void;
}

/**
 * Today's workout, before there is one.
 *
 * Its own component because it is its own screen. It lived as an early
 * return inside , which meant one 917-line function held this,
 * the running session, and the modal stack that serves both — three things
 * with nothing in common but a route.
 */
export function WorkoutStartScreen({ onChangeSurface }: Props) {
  const styles = useStyles();

  const templates = useWorkoutTemplates();
  /*
    What is already done today, if anything.

    Pressing Finish used to send you back to "Nothing planned yet", which
    reads as the session having been discarded rather than filed. It is
    also what makes a second workout possible: the page has to show what is
    done before it can sensibly offer to start another.
  */
  const finished = useSessionsOn(todayKey());
  const again = finished.length > 0;
  /*
    The empty screen is the builder, not an apology for being empty.

    It used to open on an EmptyState card followed by one button per template,
    which meant the number of ways to start grew with the library and the
    "just pick some exercises" route was a dashed afterthought at the bottom.
    There are exactly three ways to begin a session, so there are three
    buttons, and each one opens the surface that does that job properly.
  */
  return (
      <>
        <Screen>
          <ScreenHeader variant="page" subtitle="Today" title="Today's workout" />

          <View style={styles.intro}>
            <View style={styles.introIcon}>
              <BarbellIcon size={26} color={colors.accent} />
            </View>
            <Text style={styles.introTitle}>
              {again ? 'Another one?' : 'Nothing planned yet'}
            </Text>
            <Text style={styles.introBody}>
              {again
                ? 'Today is already logged below. Start a second session the same three ways, and it files alongside the first.'
                : "Let's build today's workout. Start from a day you have saved, write a new one, or just pick the exercises you feel like doing."}
            </Text>
          </View>

          {again ? (
            <>
              <SectionDivider
                label="Done today"
                icon={<BarbellIcon size={13} color={colors.accent} />}
                value={String(finished.length)}
              />
              {finished.map((session, index) => (
                <FinishedSessionCard
                  key={`${session.date}-${index}`}
                  session={session}
                  index={index}
                  total={finished.length}
                />
              ))}
            </>
          ) : null}

          <SectionDivider
            label={again ? 'Start another' : 'How to start'}
            icon={<PlayIcon size={13} color={colors.textSecondary} />}
          />

          <Mode
            icon={<ClipboardTextIcon size={20} color={colors.accent} />}
            title="Use a template"
            sub={
              templates.length === 0
                ? 'You have not saved any days yet'
                : `${templates.length} saved · ${templates.map((template) => template.name).join(' · ')}`
            }
            disabled={templates.length === 0}
            onPress={() => onChangeSurface('template')}
          />

          <Mode
            icon={<PlusIcon size={20} color={colors.accent} />}
            title="Create a template"
            sub="Write a day you can repeat, then start it"
            onPress={() => onChangeSurface('newTemplate')}
          />

          <Mode
            icon={<BarbellIcon size={20} color={colors.accent} />}
            title="Pick exercises"
            sub="Choose what you feel like doing, today only"
            onPress={() => onChangeSurface('exercises')}
          />

          <Text style={styles.introNote}>
            Nothing is saved as a template unless you ask for it — picking
            exercises builds today&apos;s session and nothing else.
          </Text>
        </Screen>

      </>
  );
}

/** One way to begin a session. A row, because the three are peers. */
function Mode({
  icon, title, sub, disabled, onPress,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();

  return (
    <Card>
      <Pressable
        style={({ pressed }) => [
          styles.mode,
          disabled && styles.modeOff,
          pressed && !disabled && styles.modePressed,
        ]}
        onPress={disabled ? undefined : onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${sub}`}
        accessibilityState={{ disabled }}
      >
        <View style={styles.modeIcon}>{icon}</View>
        <View style={styles.modeText}>
          <Text style={styles.modeTitle}>{title}</Text>
          <Text style={styles.modeSub} numberOfLines={2}>{sub}</Text>
        </View>
        <CaretRightIcon size={15} color={colors.textFaint} />
      </Pressable>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  intro: { alignItems: 'center', gap: t.spacing.sm, paddingVertical: t.spacing.lg },
  introIcon: {
    width: 56,
    height: 56,
    borderRadius: t.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
    borderWidth: 1,
    borderColor: t.colors.accent + '44',
    marginBottom: t.spacing.xs,
  },
  introTitle: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: t.colors.text,
  },
  introBody: {
    ...typography.caption,
    color: t.colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: t.spacing.lg,
  },
  introNote: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
  },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.lg,
  },
  modeOff: { opacity: 0.4 },
  modePressed: { opacity: 0.7 },
  modeIcon: {
    width: 42,
    height: 42,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  modeText: { flex: 1, gap: 2 },
  modeTitle: { ...typography.row, fontWeight: '600', color: t.colors.text },
  modeSub: { ...typography.caption, fontSize: 12, color: t.colors.textMuted, lineHeight: 15 },
}));
