import { useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { CaretRightIcon, CheckIcon } from 'phosphor-react-native';

import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { SearchField } from '../ui/search-field';
import { WindowFrame } from '../layout/window-frame';
import { plural } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { Exercise, MuscleGroup } from '@/types';

interface Props {
  visible: boolean;
  exercises: Exercise[];
  groups: MuscleGroup[];
  /** Already in the workout or template — shown as taken, not offered. */
  excludeIds?: string[];
  onCancel: () => void;
  onConfirm: (ids: string[]) => void;
  /** Opens the exercise's own page, so it can be read before adding. */
  onOpenExercise: (id: string) => void;
}

/**
 * Pick exercises from the library — several at once.
 *
 * The old flow committed on the first tap and closed, so building a six-exercise
 * session meant six round trips through the same list. Selection is now held
 * until confirmed, which is also what makes the count on the button possible:
 * you can see what you are about to add before you add it.
 *
 * Grouped by muscle group, because that is how the library is organised and
 * how people think about picking ("something for chest"). **That grouping is
 * why this is not `BrowseSheet`**, which shows one flat list — the two are
 * different controls, and folding them together would mean a mode flag on
 * the one every other screen uses.
 *
 * What it *was* doing was hand-rolling the chrome around that grouping: its
 * own `Modal`, its own grabber, its own title sizes, its own search field
 * built from a bare `TextInput`. All of that is `WindowFrame` and
 * `SearchField`'s job, and writing it again meant this picker alone missed
 * the fix that stops the keyboard collapsing a window.
 */
export function ExercisePicker({
  visible, exercises, groups, excludeIds = [], onCancel, onConfirm, onOpenExercise,
}: Props) {
  const styles = useStyles();

  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  // Clear on open, so a cancelled selection does not reappear next time.
  /*
    Cleared on the render that opens the window, not in an effect after it:
    an effect paints the last entry for one frame first, and resets only
    after the window is already showing it.
  */
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setSelected([]);
      setQuery('');
    }
  }

  const available = useMemo(() => {
    const taken = new Set(excludeIds);
    const term = query.trim().toLowerCase();
    return exercises.filter(
      (exercise) =>
        !taken.has(exercise.id) &&
        (term === '' || exercise.name.toLowerCase().includes(term)),
    );
  }, [exercises, excludeIds, query]);

  const byGroup = useMemo(
    () =>
      groups
        .map((group) => ({
          group,
          items: available.filter((exercise) => exercise.muscleGroupId === group.id),
        }))
        .filter((section) => section.items.length > 0),
    [groups, available],
  );

  const sections = byGroup.map(({ group, items }) => ({ key: group.id, title: group.name, data: items }));

  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  return (
    <WindowFrame
      visible={visible}
      size="tall"
      title="Add exercises"
      subtitle="Tap a name to read it first"
      onClose={onCancel}
      header={<SearchField value={query} onChangeText={setQuery} placeholder="Search exercises" />}
      footer={
        <Button
          label={
            selected.length === 0
              ? 'Select some exercises'
              : `Add ${selected.length} ${plural(selected.length, 'exercise')}`
          }
          onPress={() => selected.length > 0 && onConfirm(selected)}
          style={[styles.confirm, selected.length === 0 && styles.disabled]}
        />
      }
      scroll={false}
    >
      {/*
        Drawn a screen at a time. The library is hundreds of exercises, and a
        window that lays every row out before it appears is a window that
        freezes on the way in. `extraData` is what redraws a row when its tick
        changes — the selection lives outside the rows.
      */}
      <SectionList
        sections={sections}
        extraData={selected}
        keyExtractor={(exercise) => exercise.id}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text style={[styles.sectionLabel, section.key !== sections[0]?.key && styles.sectionGap]}>
            {section.title.toUpperCase()}
          </Text>
        )}
        renderItem={({ item: exercise }) => {
          const on = selected.includes(exercise.id);
          return (
            <View style={[styles.row, on && styles.rowOn]}>
              {/*
                Two targets in one row: the box on the left selects, the
                rest opens. Selecting and reading are different intentions
                and were fighting over the same tap.
              */}
              <Pressable
                onPress={() => toggle(exercise.id)}
                hitSlop={8}
                style={styles.checkTarget}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`Select ${exercise.name}`}
              >
                <View style={[styles.check, on && styles.checkOn]}>
                  {on ? <CheckIcon size={12} color={colors.onAccent} weight="bold" /> : null}
                </View>
              </Pressable>

              <Pressable
                style={styles.rowText}
                onPress={() => onOpenExercise(exercise.id)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${exercise.name}`}
              >
                <Text style={styles.rowName}>{exercise.name}</Text>
                {exercise.equipment ? <Text style={styles.rowSub}>{exercise.equipment}</Text> : null}
              </Pressable>

              <CaretRightIcon size={14} color={colors.textFaint} />
            </View>
          );
        }}
        ItemSeparatorComponent={RowGap}
        ListEmptyComponent={
          <EmptyState
            title={query ? 'Nothing matches' : 'Nothing left to add'}
            hint={query ? 'Try a different search.' : 'Every exercise in your library is already here.'}
          />
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        removeClippedSubviews
      />
    </WindowFrame>
  );
}

/** The gap between two rows, as the list drew it before it was virtualised. */
function RowGap() {
  return <View style={{ height: 6 }} />;
}

const useStyles = makeStyles((t) => ({
  /* What `WindowFrame` gives its own scroll view, for a list that is its own. */
  list: { padding: t.spacing.lg },
  sectionLabel: { ...typography.cardLabel, color: t.colors.textMuted, paddingBottom: 6 },
  sectionGap: { paddingTop: t.spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowOn: { borderColor: t.colors.accent, backgroundColor: t.colors.accentMuted },
  check: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 1.5, borderColor: t.colors.neutral700,
    alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  checkTarget: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 1, paddingVertical: 4 },
  rowName: { ...typography.row, color: t.colors.text },
  rowSub: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },
  disabled: { opacity: 0.4 },
  /* The footer is one button, so it takes the whole width of it. */
  confirm: { flex: 1 },
}));
