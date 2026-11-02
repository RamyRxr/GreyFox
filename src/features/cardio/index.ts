import { useMemo } from 'react';

import { useRows } from '@/db/live';
import { guard } from '@/db/write';
import * as repo from '@/db/repositories/cardio';
import { useStrings, type Strings } from '@/i18n';
import { builtInName } from '@/i18n/built-in';
import type { CardioKind, CardioSession, CardioType, DateKey, Language } from '@/types';

/** See the note in `features/hours` on why selectors never build anything. */

/**
 * An activity as shown: a built-in one still named "Running" reads "Course" in
 * French, and its seeded description with it; one the user named or
 * described reads as written. See `builtInName`.
 */
function shownType(language: Language, row: CardioType): CardioType {
  const name = builtInName(language, 'cardioType', row.name);
  const description = row.description === null
    ? null
    : builtInName(language, 'cardioDescription', row.description);
  return name === row.name && description === row.description ? row : { ...row, name, description };
}

function useShown(rows: CardioType[]): CardioType[] {
  const { language } = useStrings();
  return useMemo(
    () => (language === 'en' ? rows : rows.map((row) => shownType(language, row))),
    [language, rows],
  );
}

export function useCardioTypes(): CardioType[] {
  return useShown(useRows(repo.liveTypesQuery()));
}

/** Every type including archived — a past session still names the one it used. */
export function useCardioType(id: string | undefined): CardioType | undefined {
  const types = useShown(useRows(repo.allTypesQuery()));
  return useMemo(() => types.find((type) => type.id === id), [types, id]);
}

/**
 * Every activity by id, archived ones included — a session recorded against
 * an activity since archived still needs its name and its icon.
 */
export function useCardioTypesById(): ReadonlyMap<string, CardioType> {
  const types = useShown(useRows(repo.allTypesQuery()));
  return useMemo(() => new Map(types.map((type) => [type.id, type])), [types]);
}

export function useCardioSessions(typeId?: string): CardioSession[] {
  const rows = useRows(repo.sessionsQuery());
  return useMemo(() => {
    const sessions = repo.assembleSessions(rows);
    return typeId ? sessions.filter((session) => session.cardioTypeId === typeId) : sessions;
  }, [rows, typeId]);
}

/** The sessions recorded on one day. What Today needs to stop guessing. */
export function useCardioOn(date: DateKey): CardioSession[] {
  const sessions = useCardioSessions();
  return useMemo(
    () => sessions.filter((session) => session.sessionDate === date),
    [sessions, date],
  );
}

export function useAddCardioType() {
  return guard(repo.addCardioType);
}

export function useUpdateCardioType() {
  return guard(repo.updateCardioType);
}

/**
 * Suggested activities offered when creating a type, each with the kind it
 * follows — picking "Ride Bike" should not leave it priced as a walk.
 *
 * Suggestions, not data — nothing is seeded from this and picking one just
 * fills the form, in the app's language: a preset picked in French is saved
 * as the French name the person saw. It outlived `src/mocks/`, which is why it
 * lives here: it was the only thing in that file that was never fake.
 */
const CARDIO_PRESETS: readonly { key: keyof Strings['cardio']['presets']; kind: CardioKind }[] = [
  { key: 'rideBike', kind: 'cycling' },
  { key: 'sandBeachRunning', kind: 'trail' },
  { key: 'walking', kind: 'walking' },
  { key: 'hiking', kind: 'trail' },
  { key: 'swimming', kind: 'walking' },
  { key: 'jumpRope', kind: 'walking' },
];

export function useCardioPresets(): readonly { name: string; kind: CardioKind }[] {
  const names = useStrings().cardio.presets;
  return useMemo(
    () => CARDIO_PRESETS.map(({ key, kind }) => ({ name: names[key], kind })),
    [names],
  );
}

/*
  The recorder: the session in progress, the location stream, and the writes.
  Split into its own file because it is the one part of cardio that cannot
  run in Node — everything it computes comes from `lib/`, which is pure and
  tested.
*/
export {
  discardRecording, finishRecording, pauseRecording, resumeRecording, startRecording,
  type StartInput,
} from './recorder';
export { useActiveRecording, useLiveFigures, useNow, type LiveFigures } from './live';
export { useSessionSeries, type SessionSeries } from './series';
export { useSessionTrack } from './track';
export { useSessionCorrections, type SessionInput } from './corrections';
