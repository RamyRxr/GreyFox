import { useMemo } from 'react';
import { Alert } from 'react-native';

import { ActivityWindow } from './activity-window';
import { DetailsWindow } from './details-window';
import { LiveWindow } from './live-window';
import { SessionFormWindow } from './session-form-window';
import { SessionsWindow } from './sessions-window';
import { StartWindow } from './start-window';
import { SummaryWindow } from './summary-window';
import type { StackEntry, WindowStack } from './window-stack';
import {
  startRecording, useActiveRecording, useCardioSessions, useCardioTypesById, useSessionCorrections,
} from '@/features/cardio';
import { useStrings } from '@/i18n';
import type { CardioSession, CardioType } from '@/types';

interface Props {
  stack: WindowStack;
}

/**
 * Every cardio window a screen can open, drawn from its window stack.
 *
 * **Every entry stays mounted and only the top one is visible.** A window
 * under another keeps its state — the activity window's period, the list's
 * place — and exactly one native Modal is up at any moment. See
 * `window-stack.ts` for why that matters on Android.
 *
 * Mounted outside the page's `Screen`, never inside it: `Screen`'s scroll
 * view clips offscreen children, and a Modal inside one is taken with them.
 */
export function CardioWindows({ stack }: Props) {
  const sessions = useCardioSessions();
  const typesById = useCardioTypesById();
  const sessionsById = useMemo(
    () => new Map(sessions.map((session) => [session.id, session])),
    [sessions],
  );

  return (
    <>
      {stack.entries.map((entry) => (
        <Window
          key={entry.id}
          entry={entry}
          visible={entry.id === stack.top?.id}
          stack={stack}
          sessions={sessions}
          sessionsById={sessionsById}
          typesById={typesById}
        />
      ))}
    </>
  );
}

interface WindowProps {
  entry: StackEntry;
  visible: boolean;
  stack: WindowStack;
  sessions: readonly CardioSession[];
  sessionsById: ReadonlyMap<string, CardioSession>;
  typesById: ReadonlyMap<string, CardioType>;
}

function Window({ entry, visible, stack, sessions, sessionsById, typesById }: WindowProps) {
  const t = useStrings();
  const active = useActiveRecording();
  const { deleteSession } = useSessionCorrections();
  const openDetails = (sessionId: string) => stack.open({ kind: 'details', sessionId });

  switch (entry.kind) {
    case 'start':
      return (
        <StartWindow
          visible={visible}
          onClose={stack.close}
          onStart={(type, target) => {
            try {
              startRecording({ type, target });
              stack.replace({ kind: 'live' });
            } catch (error) {
              Alert.alert(
                t.cardio.windows.startFailed,
                error instanceof Error ? error.message : String(error),
              );
            }
          }}
        />
      );

    case 'live':
      return active ? (
        <LiveWindow
          visible={visible}
          active={active}
          onClose={stack.close}
          onFinished={(sessionId) => stack.replace({ kind: 'summary', sessionId })}
          onDiscarded={stack.close}
        />
      ) : null;

    case 'summary': {
      const session = sessionsById.get(entry.sessionId);
      return (
        <SummaryWindow
          visible={visible}
          session={session}
          typeName={typesById.get(session?.cardioTypeId ?? '')?.name ?? 'Cardio'}
          onClose={stack.close}
          onDetails={() => openDetails(entry.sessionId)}
        />
      );
    }

    case 'details': {
      const session = sessionsById.get(entry.sessionId);
      if (!session) return null;
      const type = typesById.get(session.cardioTypeId);
      return (
        <DetailsWindow
          /*
            Keyed on when the session last changed. This window stays mounted,
            hidden, while the correction form is open over it, and Android did
            not redraw a hidden Modal: closing the form showed the figures from
            before the save. A correction now brings back a fresh window.
          */
          key={session.updatedAt}
          visible={visible}
          session={session}
          typeName={type?.name ?? 'Cardio'}
          kind={type?.kind ?? 'walking'}
          onClose={stack.close}
          onEdit={() => stack.open({ kind: 'session-form', sessionId: session.id, date: session.sessionDate })}
          onDelete={() => {
            const words = t.cardio.detailsWindow;
            Alert.alert(words.deleteTitle, words.deleteBody, [
              { text: t.common.cancel, style: 'cancel' },
              {
                text: words.delete,
                style: 'destructive',
                onPress: () => {
                  stack.close();
                  deleteSession(session.id);
                },
              },
            ]);
          }}
        />
      );
    }

    case 'session-form': {
      const session = entry.sessionId === null ? null : sessionsById.get(entry.sessionId) ?? null;
      // A correction whose session is gone (deleted elsewhere) has nothing left to edit.
      if (entry.sessionId !== null && session === null) return null;
      return (
        <SessionFormWindow
          visible={visible}
          session={session}
          date={entry.date}
          typesById={typesById}
          onClose={stack.close}
        />
      );
    }

    case 'day':
      return (
        <SessionsWindow
          visible={visible}
          title={t.dates.fullDate(entry.date)}
          sessions={sessions.filter((session) => session.sessionDate === entry.date)}
          typesById={typesById}
          lead="icon"
          onClose={stack.close}
          onDetails={openDetails}
        />
      );

    case 'all': {
      const type = entry.typeId === null ? null : typesById.get(entry.typeId);
      return (
        <SessionsWindow
          visible={visible}
          title={type ? t.cardio.windows.allOf(type.name) : t.cardio.windows.all}
          sessions={type ? sessions.filter((session) => session.cardioTypeId === type.id) : sessions}
          typesById={typesById}
          lead={type ? 'distance' : 'icon'}
          onClose={stack.close}
          onDetails={openDetails}
        />
      );
    }

    case 'activity': {
      const type = typesById.get(entry.typeId);
      if (!type) return null;
      return (
        <ActivityWindow
          visible={visible}
          type={type}
          sessions={sessions}
          view={entry.view}
          onChangeView={(view) => stack.update(entry.id, { ...entry, view })}
          onClose={stack.close}
          onDetails={openDetails}
          onSeeAll={() => stack.open({ kind: 'all', typeId: type.id })}
        />
      );
    }
  }
}
