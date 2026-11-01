import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ExerciseDetailSheet } from './exercise-detail-sheet';
import { ExerciseFormHost } from './exercise-form-host';
import { SessionDetailSheet } from './session-detail-sheet';
import {
  measurementBasis, useExercise, useExerciseHistory, useExerciseMedia,
  useGymActions, useMeasurementOptions, useMediaActions, useMuscleGroups,
} from '@/features/gym';
import { usePinnedIds, useTogglePin } from '@/features/pins';
import { useSettings } from '@/features/settings';
import { useStrings } from '@/i18n';
import { makeStyles } from '@/theme';

/**
 * `exercise-detail` — one exercise, as a whole page.
 *
 * The screen itself is `ExerciseDetailSheet`, rendered `inline` so it fills
 * the route instead of opening a window inside it. Settings renders the same
 * component as a window; that is the one place the two entry points differ,
 * and it is one prop rather than two screens that drift apart.
 *
 * **This is a component rather than a route because two tabs need it.** The
 * Gym tab reaches an exercise from its library, and the set logger reaches
 * the same exercise mid-session from "Open exercise details". The set logger
 * used to open it as a *window*, which put the header lower down and made it
 * read as a different screen from the one the Gym tab shows — same content,
 * two shapes, for no reason the user could see.
 *
 * It cannot simply push the Gym route: that route lives in the Gym tab's
 * stack, so opening it from Today switched tabs and Back then popped within
 * Gym. Each tab owns a thin route that renders this, which keeps Back
 * pointing where you came from.
 */
export function ExerciseDetailPage() {
  const styles = useStyles();
  const t = useStrings();

  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const exercise = useExercise(id);
  const groups = useMuscleGroups();
  const measurementOptions = useMeasurementOptions();
  const history = useExerciseHistory(exercise?.id);
  const media = useExerciseMedia(id);
  const { addExerciseMedia, removeExerciseMedia } = useMediaActions();
  const { archiveExercise } = useGymActions();
  const togglePin = useTogglePin();
  const pinned = usePinnedIds('exercise');
  const settings = useSettings();

  const [editOpens, setEditOpens] = useState(0);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const session = history.find((entry) => entry.date === openDate) ?? null;

  const groupName = groups.find((group) => group.id === exercise?.muscleGroupId)?.name ?? t.tabs.gym;
  const measurement = measurementOptions.find(
    (option) => option.id === exercise?.measurementKind,
  );

  return (
    <View style={styles.screen}>
      <ExerciseDetailSheet
        inline
        visible
        exercise={exercise ?? null}
        groupName={groupName}
        measurementName={measurement?.name ?? 'kg'}
        basis={measurementBasis(measurementOptions, exercise?.measurementKind ?? '')}
        media={media}
        history={history}
        restSeconds={settings.restTimerSeconds}
        onClose={() => router.back()}
        onEdit={() => setEditOpens((n) => n + 1)}
        pinned={id ? pinned.includes(id) : false}
        onTogglePin={() => { if (id) togglePin('exercise', id); }}
        // Archiving leaves the page, because the page is about something the
        // library no longer lists.
        onDelete={() => { if (id) { archiveExercise(id); router.back(); } }}
        onAddMedia={(kind, uri) => id && addExerciseMedia(id, kind, uri)}
        onRemoveMedia={removeExerciseMedia}
        onOpenSession={setOpenDate}
      />

      {/*
        Editing is a window over this page rather than a route of its own.

        `editOpens` doubles as the remount key and the open flag: zero means it
        has never been opened, and every press past that both shows the form and
        gives it a fresh draft.
      */}
      <ExerciseFormHost
        key={`exercise-form-${editOpens}`}
        visible={editOpens > 0}
        exerciseId={id ?? null}
        onClose={() => setEditOpens(0)}
      />

      {/* A window over the page, the same as it is over the Settings sheet. */}
      <SessionDetailSheet
        visible={openDate !== null}
        exerciseName={exercise?.name ?? t.gym.exercise}
        entry={session}
        basis={measurementBasis(measurementOptions, exercise?.measurementKind ?? '')}
        restSeconds={settings.restTimerSeconds}
        onClose={() => setOpenDate(null)}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
}));
