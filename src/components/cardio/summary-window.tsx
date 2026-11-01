import { Pressable, Text } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { WindowFrame } from '../layout/window-frame';
import { SessionFigures } from './session-figures';
import { useStrings } from '@/i18n';
import { colors, makeStyles, typography } from '@/theme';
import type { CardioSession } from '@/types';

interface Props {
  visible: boolean;
  /** Undefined for the moment between Finish and the live query catching up. */
  session: CardioSession | undefined;
  typeName: string;
  onClose: () => void;
  onDetails: () => void;
}

/** What Finish opens: the day, the target against what was done, and the four figures. */
export function SummaryWindow({ visible, session, typeName, onClose, onDetails }: Props) {
  const styles = useStyles();
  const t = useStrings();
  const words = t.cardio.summary;

  return (
    <WindowFrame
      visible={visible}
      title={session ? t.dates.fullDate(session.sessionDate) : words.saving}
      subtitle={words.finished(typeName)}
      onClose={onClose}
    >
      {session ? (
        <>
          <SessionFigures session={session} />
          <Pressable
            onPress={onDetails}
            style={({ pressed }) => [styles.details, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={words.openDetails}
          >
            <Text style={styles.detailsLabel}>{t.cardio.details}</Text>
            <CaretRightIcon size={13} color={colors.accent} weight="bold" />
          </Pressable>
        </>
      ) : null}
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 44,
  },
  pressed: { opacity: 0.6 },
  detailsLabel: { ...typography.label, fontWeight: '600', color: t.colors.accent },
}));
