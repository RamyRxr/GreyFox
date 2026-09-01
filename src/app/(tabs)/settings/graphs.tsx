import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ChartLineIcon, ClockIcon, ForkKnifeIcon, PencilSimpleIcon, PulseIcon,
} from 'phosphor-react-native';

import {
  Card, CardLabel, EditSeriesDialog, EmptyState, Screen, ScreenHeader, SectionDivider,
  StackedBar, Toggle, type Segment,
} from '@/components';
import {
  useHourCategories, useSetAllHourCategoriesOnGraph, useSetAllHourTargetsOnGraph,
  useSetHourCategoryOnGraph, useSetHourCategoryTargetOnGraph, useUpdateHourCategory,
} from '@/features/hours';
import {
  useNutritionFields, useSetAllNutritionFieldsOnGraph, useSetAllNutritionTargetsOnGraph,
  useSetNutritionFieldOnGraph, useSetNutritionFieldTargetOnGraph, useUpdateNutritionField,
} from '@/features/nutrition';
import { HOURS_IN_DAY, freeTargetHours } from '@/lib';
import { colors, radius, spacing, typography } from '@/theme';

/** What the edit dialog is currently open on. `opens` keys its remount. */
interface Editing {
  id: string | null;
  kind: 'Category' | 'Value';
  name: string;
  color: string;
  open: boolean;
  opens: number;
}

const CLOSED: Editing = {
  id: null, kind: 'Category', name: '', color: '#9184d9', open: false, opens: 0,
};

/**
 * What the Home charts draw.
 *
 * Separated from Hours and from Nutrition because it is a different question.
 * Those screens own what a category *is* — its target, its unit, whether it is
 * archived. This screen owns only what the chart shows, for every domain at
 * once, which is how you actually think about it: not "should Sleep be on the
 * chart" one screen at a time, but "what am I looking at".
 *
 * Two switches per series, not one. Drawing a line and drawing its goal are
 * separate decisions — a category can be worth watching without its target
 * cluttering the plot, and five goal lines on a five-line chart is ten lines.
 */
export default function GraphsSettingsScreen() {
  const categories = useHourCategories();
  const fields = useNutritionFields();

  const updateCategory = useUpdateHourCategory();
  const setCategoryOnGraph = useSetHourCategoryOnGraph();
  const setCategoryTarget = useSetHourCategoryTargetOnGraph();
  const setAllCategories = useSetAllHourCategoriesOnGraph();
  const setAllCategoryTargets = useSetAllHourTargetsOnGraph();

  const updateField = useUpdateNutritionField();
  const setFieldOnGraph = useSetNutritionFieldOnGraph();
  const setFieldTarget = useSetNutritionFieldTargetOnGraph();
  const setAllFields = useSetAllNutritionFieldsOnGraph();
  const setAllFieldTargets = useSetAllNutritionTargetsOnGraph();

  const [editing, setEditing] = useState<Editing>(CLOSED);

  const openEdit = (
    kind: 'Category' | 'Value', id: string, name: string, color: string,
  ) => setEditing((current) => ({
    id, kind, name, color, open: true, opens: current.opens + 1,
  }));

  const saveEdit = (name: string, color: string) => {
    if (editing.id === null) return;
    if (editing.kind === 'Category') updateCategory(editing.id, { name, color });
    else updateField(editing.id, { name, color });
    setEditing((current) => ({ ...current, open: false }));
  };

  /*
    The master switches read the list rather than storing a flag of their own.

    "All on" means every series is on — so the switch is on when they all are,
    and turning it either way writes every one of them. A separate global would
    be a second answer to the same question, free to disagree with the switches
    underneath it.
  */
  const allCategoriesOn = categories.length > 0
    && categories.every((category) => category.showOnGraph);
  const allCategoryTargetsOn = categories.length > 0
    && categories.every((category) => category.showTargetOnGraph);
  const allFieldsOn = fields.length > 0 && fields.every((field) => field.showOnGraph);
  const allFieldTargetsOn = fields.length > 0
    && fields.every((field) => field.showTargetOnGraph);

  /*
    The day as one bar, built from the targets that are actually drawn.

    It is the same reading the Hours screen shows, answering the question this
    screen provokes: with these goal lines switched on, how much of a day am I
    looking at?
  */
  const targetSegments: Segment[] = categories
    .filter((category) => category.showTargetOnGraph && (category.targetHoursPerDay ?? 0) > 0)
    .map((category) => ({
      id: category.id,
      label: category.name,
      value: category.targetHoursPerDay ?? 0,
      color: category.color,
    }));
  const claimed = targetSegments.reduce((sum, segment) => sum + segment.value, 0);

  return (
    <>
    <Screen>
      <ScreenHeader
        variant="page"
        title="Graphs"
        subtitle="Settings · what the Home charts draw"
      />

      {/* ------------------------------------------------------------ hours */}

      <SectionDivider
        label="Hours"
        icon={<ClockIcon size={13} color={colors.textSecondary} />}
        value={`${categories.filter((c) => c.showOnGraph).length}/${categories.length}`}
      />

      <Card>
        <CardLabel>Everything at once</CardLabel>
        <MasterRow
          icon={<ChartLineIcon size={17} color={colors.textSecondary} />}
          label="Show the hours chart"
          sub={allCategoriesOn ? 'Every category is drawn' : 'Some categories are hidden'}
          value={allCategoriesOn}
          onValueChange={setAllCategories}
        />
        <MasterRow
          icon={<PulseIcon size={17} color={colors.textSecondary} />}
          label="Show every target line"
          sub={allCategoryTargetsOn ? 'Every goal is drawn' : 'Some goals are hidden'}
          value={allCategoryTargetsOn}
          onValueChange={setAllCategoryTargets}
        />
      </Card>

      {targetSegments.length > 0 ? (
        <Card>
          <CardLabel>The goals you are drawing</CardLabel>
          <View style={styles.budget}>
            <StackedBar
              segments={targetSegments}
              total={HOURS_IN_DAY}
              caption={`${claimed.toFixed(1)} h of ${HOURS_IN_DAY} claimed · ${freeTargetHours(categories).toFixed(1)} h unclaimed`}
            />
          </View>
        </Card>
      ) : null}

      {categories.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClockIcon size={28} color={colors.textFaint} />}
            title="No categories yet"
            hint="Add one under Settings → Hours and it appears here."
          />
        </Card>
      ) : (
        <Card>
          {categories.map((category, index) => (
            <SeriesRow
              key={category.id}
              index={index}
              name={category.name}
              color={category.color}
              sub={
                category.targetHoursPerDay
                  ? `${category.targetHoursPerDay} h/day`
                  : 'No target'
              }
              onGraph={category.showOnGraph}
              targetOnGraph={category.showTargetOnGraph}
              hasTarget={category.targetHoursPerDay !== null}
              onEdit={() => openEdit('Category', category.id, category.name, category.color)}
              onToggleGraph={(value) => setCategoryOnGraph(category.id, value)}
              onToggleTarget={(value) => setCategoryTarget(category.id, value)}
            />
          ))}
        </Card>
      )}

      {/* -------------------------------------------------------- nutrition */}

      <SectionDivider
        label="Nutrition"
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        value={`${fields.filter((f) => f.showOnGraph).length}/${fields.length}`}
      />

      <Card>
        <CardLabel>Everything at once</CardLabel>
        <MasterRow
          icon={<ChartLineIcon size={17} color={colors.textSecondary} />}
          label="Show the nutrition charts"
          sub={allFieldsOn ? 'Every value is drawn' : 'Some values are hidden'}
          value={allFieldsOn}
          onValueChange={setAllFields}
        />
        <MasterRow
          icon={<PulseIcon size={17} color={colors.textSecondary} />}
          label="Show every target line"
          sub={allFieldTargetsOn ? 'Every goal is drawn' : 'Some goals are hidden'}
          value={allFieldTargetsOn}
          onValueChange={setAllFieldTargets}
        />
      </Card>

      {fields.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ForkKnifeIcon size={28} color={colors.textFaint} />}
            title="No values yet"
            hint="Add one under Settings → Nutrition and it appears here."
          />
        </Card>
      ) : (
        <Card>
          {fields.map((field, index) => (
            <SeriesRow
              key={field.id}
              index={index}
              name={field.name}
              color={field.color}
              sub={
                field.dailyTarget
                  ? `${field.dailyTarget.toLocaleString()} ${field.unit}/day`
                  : `No target · ${field.unit}`
              }
              onGraph={field.showOnGraph}
              targetOnGraph={field.showTargetOnGraph}
              hasTarget={field.dailyTarget !== null}
              onEdit={() => openEdit('Value', field.id, field.name, field.color)}
              onToggleGraph={(value) => setFieldOnGraph(field.id, value)}
              onToggleTarget={(value) => setFieldTarget(field.id, value)}
            />
          ))}
        </Card>
      )}

      {/* ------------------------------------------------------------ notes */}

      <Card>
        <CardLabel>What the controls do</CardLabel>
        <Legend
          icon={<PencilSimpleIcon size={16} color={colors.accent} />}
          title="Edit"
          body="Rename the series and pick its colour. One colour serves both marks — the line and its dashed target — because they are the same series said twice."
        />
        <Legend
          icon={<ChartLineIcon size={16} color={colors.textSecondary} />}
          title="Line"
          body="Whether it is drawn at all. Turning it off changes nothing about the data; the series stays live on Today and in every total. It just stops competing for space on a chart that only carries a few lines legibly."
        />
        <Legend
          icon={<PulseIcon size={16} color={colors.textSecondary} />}
          title="Target line"
          body="Whether its goal is drawn as a dashed line across the chart. Greyed out when the series has no target — set one on Hours or on Nutrition first. Turning the line off takes its target with it: a goal floating over a series you cannot see means nothing."
        />
        <Legend
          icon={<ClockIcon size={16} color={colors.textSecondary} />}
          title="Everything at once"
          body="The two switches at the top of each section are the same switches, written across every row. They read as on only when every row is on, so a single row turned off turns the master off with it."
        />
      </Card>

      <Text style={styles.note}>
        Nothing here changes what is recorded. It only decides what the Home tab
        draws — the numbers are the same either way.
      </Text>

    </Screen>

    {/* Outside Screen — its ScrollView clips offscreen children. */}
    <EditSeriesDialog
      key={`edit-${editing.opens}`}
      visible={editing.open}
      kind={editing.kind}
      initialName={editing.name}
      initialColor={editing.color}
      onCancel={() => setEditing((current) => ({ ...current, open: false }))}
      onSubmit={saveEdit}
    />
    </>
  );
}

/* -------------------------------------------------------------------- rows */

/** A section's master switch: an icon, what it does, and the switch itself. */
function MasterRow({
  icon, label, sub, value, onValueChange,
}: {
  icon: ReactNode;
  label: string;
  sub: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.masterRow}>
      <View style={styles.masterIcon}>{icon}</View>
      <View style={styles.masterText}>
        <Text style={styles.masterLabel}>{label}</Text>
        <Text style={styles.masterSub}>{sub}</Text>
      </View>
      <Toggle value={value} onValueChange={onValueChange} label={label} />
    </View>
  );
}

/**
 * One series: its colour, its name, and the three controls.
 *
 * The target switch is disabled when there is no target to draw, rather than
 * hidden — a missing control is a question ("where is it?"), a greyed one is
 * an answer ("there is no goal set yet").
 */
function SeriesRow({
  index, name, color, sub, onGraph, targetOnGraph, hasTarget,
  onEdit, onToggleGraph, onToggleTarget,
}: {
  index: number;
  name: string;
  color: string;
  sub: string;
  onGraph: boolean;
  targetOnGraph: boolean;
  hasTarget: boolean;
  onEdit: () => void;
  onToggleGraph: (value: boolean) => void;
  onToggleTarget: (value: boolean) => void;
}) {
  return (
    <View style={[styles.series, index > 0 && styles.divided]}>
      <View style={[styles.dot, { backgroundColor: color }, !onGraph && styles.dotOff]} />

      <View style={styles.seriesText}>
        <Text style={[styles.seriesName, !onGraph && styles.dimmed]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.seriesSub} numberOfLines={1}>{sub}</Text>
      </View>

      <Pressable
        onPress={onEdit}
        hitSlop={10}
        style={styles.edit}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${name}`}
      >
        <PencilSimpleIcon size={16} color={colors.accent} />
      </Pressable>

      <View style={styles.toggles}>
        <View style={styles.toggleCell}>
          <ChartLineIcon size={12} color={colors.textFaint} />
          <Toggle
            value={onGraph}
            onValueChange={onToggleGraph}
            label={`Draw ${name} on the chart`}
          />
        </View>
        <View style={[styles.toggleCell, !hasTarget && styles.disabled]}>
          <PulseIcon size={12} color={colors.textFaint} />
          <Toggle
            value={hasTarget && targetOnGraph}
            onValueChange={(value) => hasTarget && onToggleTarget(value)}
            label={`Draw ${name}'s target line`}
          />
        </View>
      </View>
    </View>
  );
}

/** One row of the control legend: an icon, a name, and what it actually does. */
function Legend({
  icon, title, body,
}: {
  icon: ReactNode;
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
  budget: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: 6 },

  masterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  masterIcon: {
    width: 30, height: 30, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.inset,
  },
  masterText: { flex: 1, gap: 1 },
  masterLabel: { ...typography.row, color: colors.text },
  masterSub: { ...typography.caption, fontSize: 10.5, color: colors.textMuted },

  series: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  /* The series' identity, at the size the Hours screen gives it. */
  dot: { width: 14, height: 14, borderRadius: 7 },
  dotOff: { opacity: 0.3 },
  seriesText: { flex: 1, gap: 1 },
  seriesName: { ...typography.row, fontWeight: '500', color: colors.text },
  seriesSub: {
    ...typography.caption,
    fontSize: 10.5,
    color: colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  dimmed: { color: colors.textMuted },
  edit: {
    width: 34, height: 34, borderRadius: radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.accentMuted,
  },
  /* The two switches sit as a pair, each under its own tiny icon. */
  toggles: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  toggleCell: { alignItems: 'center', gap: 3 },
  disabled: { opacity: 0.35 },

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
  legendText: { flex: 1, gap: 2 },
  legendTitle: { ...typography.label, fontWeight: '600', color: colors.text },
  legendBody: { ...typography.caption, color: colors.textMuted, lineHeight: 16 },

  note: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
});
