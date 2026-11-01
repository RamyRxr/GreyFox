import { Text, View } from 'react-native';

import { Card } from '../layout/card';
import { Stepper } from '../ui/stepper';
import { useSettings, useUpdateSettings } from '@/features/settings';
import { useStrings } from '@/i18n';
import { makeStyles, typography } from '@/theme';

/** One tap of the stepper. Rest is adjusted in fives, never in ones. */
const REST_STEP_SECONDS = 5;
/** Zero is no rest; longer than an hour is not a rest. */
const REST_MIN_SECONDS = 0;
const REST_MAX_SECONDS = 60 * 60;
/**
 * The stepper's width beside the rest label: two 34-wide buttons and room for
 * the widest figure the range produces, `59m55s`.
 *
 * It needs a fixed width here because the stepper's figure grows to fill
 * whatever it is given — right inside a template's half-card, wrong in a row,
 * where it took the whole width and left the label none at all.
 */
const REST_STEPPER_WIDTH = 150;

/**
 * The default rest between sets, in Gym settings.
 *
 * One row: the question on the left, the answer and its two buttons on the
 * right.
 *
 * It was a card label, a centred stepper on its own line, and three lines of
 * explanation — a section's worth of chrome around a single number you change
 * about twice. Everything that block said is either obvious from watching it
 * once (it counts down after a set) or belongs where it applies (a template
 * keeps its own rest, which the template form says at the point you set it).
 */
export function RestTimerSetting() {
  const styles = useStyles();
  const t = useStrings();
  const restSeconds = useSettings().restTimerSeconds;
  const updateSettings = useUpdateSettings();

  return (
    <Card>
      <View style={styles.rest}>
        <Text style={styles.restLabel}>{t.gym.restSetting.label}</Text>
        <View style={styles.restStepper}>
          <Stepper
            value={restSeconds}
            display={t.format.restTight(restSeconds)}
            min={REST_MIN_SECONDS}
            max={REST_MAX_SECONDS}
            step={REST_STEP_SECONDS}
            onChange={(next) => updateSettings({ restTimerSeconds: next })}
            label={t.gym.restSetting.stepper}
          />
        </View>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  rest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.lg,
  },
  /* Takes the room left over, so the stepper sits hard against the right. */
  restLabel: { flex: 1, ...typography.row, color: t.colors.text },
  restStepper: { width: REST_STEPPER_WIDTH },
}));
