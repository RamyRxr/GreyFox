import { Pressable, Text } from 'react-native';
import { CaretRightIcon } from 'phosphor-react-native';

import { WindowFrame } from '../layout/window-frame';
import { SessionFigures } from './session-figures';
import { formatFullDate } from '@/lib';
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

  return (
    <WindowFrame
      visible={visible}
      title={session ? formatFullDate(session.sessionDate) : 'Saving…'}
      subtitle={`${typeName} · finished`}
      onClose={onClose}
    >
      {session ? (
        <>
          <SessionFigures session={session} />
          <Pressable
            onPress={onDetails}
            style={({ pressed }) => [styles.details, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Open this session's details"
          >
            <Text style={styles.detailsLabel}>Details</Text>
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
