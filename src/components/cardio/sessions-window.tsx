import { FlatList, Text } from 'react-native';

import { WindowFrame } from '../layout/window-frame';
import { SessionCard } from './session-card';
import { useStrings } from '@/i18n';
import { makeStyles, typography } from '@/theme';
import type { CardioSession, CardioType } from '@/types';

interface Props {
  visible: boolean;
  title: string;
  subtitle?: string;
  /** Newest first — the order they are shown in. */
  sessions: readonly CardioSession[];
  typesById: ReadonlyMap<string, CardioType>;
  /** `icon` for a list of every activity, `distance` for one activity's list. See `SessionCard`. */
  lead: 'icon' | 'distance';
  onClose: () => void;
  onDetails: (sessionId: string) => void;
}

/**
 * A list of sessions in a window: "All Cardio Sessions", "All Running
 * Sessions", and one day's sessions from the week strip.
 *
 * A `FlatList`, with the window's own scrolling switched off. These lists
 * grow for years, and a list inside a ScrollView renders every row the day
 * it opens.
 */
export function SessionsWindow({
  visible, title, subtitle, sessions, typesById, lead, onClose, onDetails,
}: Props) {
  const styles = useStyles();
  const t = useStrings();

  return (
    <WindowFrame
      visible={visible}
      title={title}
      subtitle={subtitle ?? t.cardio.sessionCount(sessions.length)}
      onClose={onClose}
      scroll={false}
    >
      <FlatList
        data={sessions}
        keyExtractor={(session) => session.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        renderItem={({ item }) => {
          const type = typesById.get(item.cardioTypeId);
          return (
            <SessionCard
              session={item}
              typeName={type?.name ?? 'Cardio'}
              kind={type?.kind ?? 'walking'}
              lead={lead}
              onDetails={() => onDetails(item.id)}
            />
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>{t.cardio.sessionsWindow.empty}</Text>}
      />
    </WindowFrame>
  );
}

const useStyles = makeStyles((t) => ({
  list: { padding: t.spacing.lg, gap: t.spacing.sm },
  empty: { ...typography.caption, color: t.colors.textMuted, textAlign: 'center' },
}));
