import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  ArchiveIcon, ArrowCounterClockwiseIcon, ClockIcon, PencilSimpleIcon, QuestionIcon,
} from 'phosphor-react-native';

import {
  AddButton, AddCategoryDialog, Button, Card, ColorHoneycomb, Row, Screen,
  ScreenHeader, SectionDivider, StackedBar, UnitInput, type Segment,
} from '@/components';
import {
  useAddHourCategory, useAllHourCategories, useArchiveHourCategory,
  useArchivedHourCategories, useRestoreAllHourCategories, useRestoreHourCategory,
  useUpdateHourCategory,
} from '@/features/hours';
import {
  HOURS_IN_DAY, fitsInDay, freeTargetHours, maxTargetFor, parseNumber,
} from '@/lib';
import { categoryColors, colors, radius, spacing, typography } from '@/theme';
import type { HourCategory } from '@/types';

/**
 * `settings-home` — the hours categories.
 *
 * Archiving rather than deleting is the important behaviour. Deleting a
 * category logged against for months would take those months of history with
 * it; archiving hides it from Today and from pickers while every past chart
 * stays intact, and it can be brought back.
 */
export default function HomeSettingsScreen() {
  const all = useAllHourCategories();
  const archived = useArchivedHourCategories();
  const addCategory = useAddHourCategory();
  const updateCategory = useUpdateHourCategory();
  const archiveCategory = useArchiveHourCategory();
  const restoreCategory = useRestoreHourCategory();
  const restoreAll = useRestoreAllHourCategories();

  const [adding, setAdding] = useState(false);
  /** The category being edited, or null. Only ever one at a time. */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftColor, setDraftColor] = useState<string>(categoryColors[0]);
  const [draftTarget, setDraftTarget] = useState('');

  const live = all.filter((category) => !category.archivedAt);

  const beginEdit = (category: HourCategory) => {
    setEditingId(category.id);
    setDraftName(category.name);
    setDraftColor(category.color);
    setDraftTarget(
      category.targetHoursPerDay === null ? '' : String(category.targetHoursPerDay),
    );
  };

  /*
    The budget, recomputed as the target is typed.

    `live` is passed rather than every category because an archived one is not
    competing for hours in the day — it is not on Today at all. The draft is
    substituted for the edited category's saved value so the bar shows what the
    day *would* look like, not what it currently is.
  */
  const draft = { id: editingId ?? '', hours: parseNumber(draftTarget) };
  const free = freeTargetHours(live, draft);
  const overBudget = editingId !== null && !fitsInDay(live, draft);

  const targetSegments: Segment[] = live
    .filter((category) => {
      const hours =
        category.id === editingId ? draft.hours : category.targetHoursPerDay;
      return (hours ?? 0) > 0;
    })
    .map((category) => ({
      id: category.id,
      label: category.name,
      value:
        (category.id === editingId ? draft.hours : category.targetHoursPerDay) ?? 0,
      color: category.color,
    }));

  const saveEdit = () => {
    const name = draftName.trim();
    if (name.length === 0) {
      Alert.alert('Name required', 'A category needs a name.');
      return;
    }
    if (overBudget) {
      Alert.alert(
        'That does not fit in a day',
        `Targets across every category can add up to ${HOURS_IN_DAY} hours at most. This one can go up to ${maxTargetFor(live, editingId ?? '')} h.`,
      );
      return;
    }
    if (editingId) {
      updateCategory(editingId, {
        name,
        color: draftColor,
        // Blank means no target, which is different from a target of zero:
        // one says "not aiming at anything", the other says "aiming at none".
        targetHoursPerDay: draft.hours,
      });
    }
    setEditingId(null);
  };

  /*
    Archiving happens on the tap, with no confirmation.

    A confirmation earns its place when the action is hard to undo, and this
    one is the opposite: the category drops into the Archive section directly
    below, with a Restore button beside it and every logged hour intact. A
    dialog here would be asking permission to do something reversible, on a
    screen that already explains it is reversible.
  */
  const archive = (category: HourCategory) => {
    if (editingId === category.id) setEditingId(null);
    archiveCategory(category.id);
  };

  return (
    <Screen>
      <ScreenHeader variant="page" subtitle="Settings" title="Hours" />

      <SectionDivider
        label="Categories"
        icon={<ClockIcon size={13} color={colors.textSecondary} />}
        value={live.length > 0 ? String(live.length) : undefined}
      />

      <Card>
        {/*
          The day as one bar: every target laid end to end, with whatever is
          left over as free. A list of targets is a list of numbers nobody adds
          up; seeing them fill a fixed 24 hours is what makes an over-ambitious
          set obvious before it is saved.
        */}
        <View style={styles.budget}>
          <StackedBar
            segments={targetSegments}
            total={HOURS_IN_DAY}
            caption={
              overBudget
                ? `${(free === 0 ? 0 : free).toFixed(1)} h free — over by ${(
                    targetSegments.reduce((sum, segment) => sum + segment.value, 0) -
                    HOURS_IN_DAY
                  ).toFixed(1)} h`
                : `${free.toFixed(1)} h of ${HOURS_IN_DAY} still free`
            }
          />
        </View>

        {live.map((category) => (
          <View key={category.id}>
            <Row
              label={category.name}
              sub={
                category.targetHoursPerDay
                  ? `Target ${category.targetHoursPerDay} h/day`
                  : 'No daily target'
              }
              icon={<View style={[styles.dot, { backgroundColor: category.color }]} />}
              right={
                <View style={styles.controls}>
                  <Pressable
                    onPress={() =>
                      editingId === category.id ? setEditingId(null) : beginEdit(category)
                    }
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: editingId === category.id }}
                    accessibilityLabel={`Edit ${category.name}`}
                  >
                    <PencilSimpleIcon
                      size={17}
                      color={editingId === category.id ? colors.accent : colors.textSecondary}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => archive(category)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={`Archive ${category.name}`}
                  >
                    <ArchiveIcon size={17} color={colors.textSecondary} />
                  </Pressable>

                </View>
              }
            />

            {editingId === category.id ? (
              <View style={styles.editor}>
                {/*
                  One line: label, box, label, box. The name takes whatever is
                  left after the target, which is sized to the two digits and
                  the unit it holds and no more.
                */}
                <View style={styles.fieldRow}>
                  <Text style={styles.fieldTitle}>Name</Text>
                  <View style={[styles.inputBox, styles.nameBox]}>
                    <TextInput
                      style={styles.nameInput}
                      value={draftName}
                      onChangeText={setDraftName}
                      placeholder="Reading"
                      placeholderTextColor={colors.textFaint}
                      accessibilityLabel="Category name"
                    />
                  </View>

                  <Text style={styles.fieldTitle}>Target</Text>
                  <UnitInput
                    value={draftTarget}
                    onChangeText={setDraftTarget}
                    unit="h"
                    digits={2}
                    invalid={overBudget}
                    accessibilityLabel={`Daily target for ${draftName} in hours`}
                  />
                </View>

                <Text style={[styles.budgetNote, overBudget && styles.budgetNoteOver]}>
                  {overBudget
                    ? `Too much — this one can go up to ${maxTargetFor(live, editingId ?? '')} h.`
                    : `Leave it blank for no target. ${free.toFixed(1)} h of the day are still unclaimed.`}
                </Text>

                <ColorHoneycomb value={draftColor} onChange={setDraftColor} />

                <View style={styles.actions}>
                  <Button
                    variant="secondary"
                    label="Cancel"
                    onPress={() => setEditingId(null)}
                    style={styles.action}
                  />
                  <Button label="Save" onPress={saveEdit} style={styles.action} />
                </View>
              </View>
            ) : null}
          </View>
        ))}

        {live.length === 0 ? (
          <Row label="No categories yet" sub="Add one and it appears on Today" />
        ) : null}
      </Card>

      <AddButton label="Add category" onPress={() => setAdding(true)} />

      <SectionDivider
        label="Archive"
        icon={<ArchiveIcon size={13} color={colors.textSecondary} />}
        value={archived.length > 0 ? String(archived.length) : undefined}
      />

      <Card>
        {archived.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <ArchiveIcon size={22} color={colors.textFaint} />
            </View>
            <Text style={styles.emptyTitle}>Nothing archived</Text>
            <Text style={styles.emptyHint}>
              Categories you archive land here, with every hour they hold. This
              is the undo, so nothing you archive is ever really gone.
            </Text>
          </View>
        ) : (
          <>
            {archived.map((category) => (
              <Row
                key={category.id}
                label={category.name}
                sub="Hidden from Today, still in your history"
                icon={<View style={[styles.dot, styles.dotArchived, { backgroundColor: category.color }]} />}
                right={
                  <Pressable
                    onPress={() => restoreCategory(category.id)}
                    hitSlop={10}
                    style={styles.restore}
                    accessibilityRole="button"
                    accessibilityLabel={`Restore ${category.name}`}
                  >
                    <ArrowCounterClockwiseIcon size={14} color={colors.accent} />
                    <Text style={styles.restoreLabel}>Restore</Text>
                  </Pressable>
                }
              />
            ))}

            {archived.length > 0 ? (
              <Pressable
                onPress={restoreAll}
                style={styles.restoreAll}
                accessibilityRole="button"
                accessibilityLabel={`Restore all ${archived.length} archived categories`}
              >
                <ArrowCounterClockwiseIcon size={14} color={colors.accent} />
                <Text style={styles.restoreAllLabel}>
                  Restore all {archived.length}
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </Card>


      {/*
        What the two controls on each row do. Both are icons with no label, and
        the difference between archiving and deleting is the single most
        important thing to understand on this screen — get it wrong and you
        would expect months of history to disappear.
      */}
      <SectionDivider
        label="What the controls do"
        icon={<QuestionIcon size={13} color={colors.textSecondary} />}
      />

      <Card>
        <Legend
          icon={<PencilSimpleIcon size={16} color={colors.accent} />}
          title="Edit"
          body="Rename the category and pick its colour. The colour is what identifies it everywhere — the dot on Today, its band on the chart, its slice of the bar."
        />
        <Legend
          icon={<ArchiveIcon size={16} color={colors.textSecondary} />}
          title="Archive"
          body="Hides it from Today and from pickers without touching a single hour you have logged. Past charts keep it, and it can be restored below. This is not delete, and there is no delete."
        />

      </Card>

      <AddCategoryDialog
        visible={adding}
        onCancel={() => setAdding(false)}
        onSubmit={(name, color, targetHours) => {
          addCategory(name, color, targetHours);
          setAdding(false);
        }}
      />
    </Screen>
  );
}

/** One row of the control legend: an icon, a name, and what it actually does. */
function Legend({
  icon, title, body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.legend}>
      <View style={styles.legendIcon}>{icon}</View>
      <View style={styles.legendText}>
        <Text style={styles.legendTitle}>{title}</Text>
        <Text style={styles.legendBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  /* Bigger than it was: this dot is the category's identity, not a bullet. */
  dot: { width: 16, height: 16, borderRadius: 8 },
  dotArchived: { opacity: 0.45 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  editor: {
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  /* 42, matching UnitInput beside it, so the two boxes share a baseline. */
  nameInput: {
    flex: 1,
    ...typography.row,
    color: colors.text,
    height: 42,
    paddingVertical: 0,
  },
  /*
    The day-budget bar, with air above it.

    It had `paddingBottom` and no `paddingTop`, so it sat hard against the
    card's top border while every other card on the screen opens with a label
    and a comfortable gap. A bar touching the edge it is drawn inside reads as
    a rendering mistake rather than as a deliberate summary.
  */
  budget: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: 7,
  },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fieldTitle: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: -0.1,
    color: colors.textSecondary,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  /* Takes whatever the target leaves. */
  nameBox: { flex: 1 },
  budgetNote: { ...typography.caption, fontSize: 11.5, color: colors.textFaint, lineHeight: 16 },
  budgetNoteOver: { color: colors.warm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },

  legend: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  legendIcon: {
    width: 30, height: 30, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  legendText: { flex: 1, gap: 3 },
  /* See the same note on Settings → Nutrition: `label` and `caption` are both
     14pt regular, so a legend's title and its paragraph were identical. */
  legendTitle: {
    ...typography.label,
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.1,
    color: colors.text,
  },
  legendBody: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17.5,
  },

  empty: { alignItems: 'center', gap: 6, paddingHorizontal: spacing.xl, paddingVertical: spacing.xl },
  emptyIcon: {
    width: 46, height: 46, borderRadius: 23,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.divider,
    marginBottom: 2,
  },
  emptyTitle: { ...typography.row, fontWeight: '600', color: colors.textSecondary },
  emptyHint: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
  },

  restore: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  restoreLabel: { ...typography.label, color: colors.accent },
  restoreAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  restoreAllLabel: { ...typography.label, fontWeight: '600', color: colors.accent },
});
