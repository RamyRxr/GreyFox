import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ChartLineIcon, ClockIcon, ForkKnifeIcon, PencilSimpleIcon, PulseIcon,
} from 'phosphor-react-native';

import {
  Card, CardLabel, EditSeriesDialog, EmptyState, Screen, ScreenHeader, SectionDivider,
  StackedBar, Toggle, type Segment,
  ControlLegend,
  useSheet,
} from '@/components';
import {
  useHourCategories, useHourTargets, useSetAllHourCategoriesOnGraph,
  useSetAllHourTargetsOnGraph, useSetHourCategoryOnGraph, useSetHourCategoryTargetOnGraph,
  useUpdateHourCategory,
} from '@/features/hours';
import {
  useNutritionFields, useNutritionTargets, useSetAllNutritionFieldsOnGraph,
  useSetAllNutritionTargetsOnGraph, useSetNutritionFieldOnGraph,
  useSetNutritionFieldTargetOnGraph, useUpdateNutritionField,
} from '@/features/nutrition';
import { useStrings } from '@/i18n';
import {
  HOURS_IN_DAY, freeTargetHours, hasEverHadTarget, targetOn, targetsOn, todayKey,
} from '@/lib';
import { categoryColors, colors, makeStyles, typography } from '@/theme';

/** What the edit dialog is open on. */
interface Editing {
  id: string;
  kind: 'Category' | 'Value';
  name: string;
  color: string;
}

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
  const styles = useStyles();
  const t = useStrings();
  const words = t.settings.graphs;

  const categories = useHourCategories();
  const fields = useNutritionFields();
  const hourHistory = useHourTargets();
  const fieldHistory = useNutritionTargets();

  /*
    Today's goals, for the labels and the bar. The switches ask a different
    question — whether a goal line exists anywhere on any chart — so they read
    the whole history: a goal removed today still draws last month.
  */
  const today = todayKey();
  const hourTargetOf = (id: string) => targetOn(hourHistory[id], today);
  const fieldTargetOf = (id: string) => targetOn(fieldHistory[id], today);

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

  const editing = useSheet<Editing>();

  const openEdit = (
    kind: 'Category' | 'Value', id: string, name: string, color: string,
  ) => editing.show({ id, kind, name, color });

  const saveEdit = (name: string, color: string) => {
    const subject = editing.subject;
    if (subject === null) return;
    if (subject.kind === 'Category') updateCategory(subject.id, { name, color });
    else updateField(subject.id, { name, color });
    editing.hide();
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
    .filter((category) => category.showTargetOnGraph && (hourTargetOf(category.id) ?? 0) > 0)
    .map((category) => ({
      id: category.id,
      label: category.name,
      value: hourTargetOf(category.id) ?? 0,
      color: category.color,
    }));
  const claimed = targetSegments.reduce((sum, segment) => sum + segment.value, 0);
  const unclaimed = freeTargetHours(
    targetsOn(categories.map((category) => category.id), hourHistory, today),
  );

  return (
    <>
    <Screen>
      <ScreenHeader
        variant="page"
        title={t.settings.hub.graphs}
        subtitle={words.subtitle(t.tabs.settings)}
        divider
        inline
      />

      {/* ------------------------------------------------------------ hours */}

      <SectionDivider
        label={t.settings.hub.hours}
        icon={<ClockIcon size={13} color={colors.textSecondary} />}
        value={`${categories.filter((c) => c.showOnGraph).length}/${categories.length}`}
      />

      <Card>
        <CardLabel>{words.everythingAtOnce}</CardLabel>
        <MasterRow
          icon={<ChartLineIcon size={17} color={colors.textSecondary} />}
          label={words.showHoursChart}
          sub={allCategoriesOn ? words.everyCategoryDrawn : words.someCategoriesHidden}
          value={allCategoriesOn}
          onValueChange={setAllCategories}
        />
        <MasterRow
          icon={<PulseIcon size={17} color={colors.textSecondary} />}
          label={words.showEveryTarget}
          sub={allCategoryTargetsOn ? words.everyGoalDrawn : words.someGoalsHidden}
          value={allCategoryTargetsOn}
          onValueChange={setAllCategoryTargets}
        />
      </Card>

      {targetSegments.length > 0 ? (
        <Card>
          <CardLabel>{words.goalsDrawn}</CardLabel>
          <View style={styles.budget}>
            <StackedBar
              segments={targetSegments}
              total={HOURS_IN_DAY}
              caption={words.claimed(claimed, HOURS_IN_DAY, unclaimed)}
            />
          </View>
        </Card>
      ) : null}

      {categories.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClockIcon size={28} color={colors.textFaint} />}
            title={t.settings.hours.noCategories}
            hint={words.noCategoriesHint}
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
                hourTargetOf(category.id)
                  ? words.hourTarget(hourTargetOf(category.id) as number)
                  : words.noTarget
              }
              onGraph={category.showOnGraph}
              targetOnGraph={category.showTargetOnGraph}
              hasTarget={hasEverHadTarget(hourHistory[category.id])}
              onEdit={() => openEdit('Category', category.id, category.name, category.color)}
              onToggleGraph={(value) => setCategoryOnGraph(category.id, value)}
              onToggleTarget={(value) => setCategoryTarget(category.id, value)}
            />
          ))}
        </Card>
      )}

      {/* -------------------------------------------------------- nutrition */}

      <SectionDivider
        label={t.settings.hub.nutrition}
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        value={`${fields.filter((f) => f.showOnGraph).length}/${fields.length}`}
      />

      <Card>
        <CardLabel>{words.everythingAtOnce}</CardLabel>
        <MasterRow
          icon={<ChartLineIcon size={17} color={colors.textSecondary} />}
          label={words.showNutritionCharts}
          sub={allFieldsOn ? words.everyValueDrawn : words.someValuesHidden}
          value={allFieldsOn}
          onValueChange={setAllFields}
        />
        <MasterRow
          icon={<PulseIcon size={17} color={colors.textSecondary} />}
          label={words.showEveryTarget}
          sub={allFieldTargetsOn ? words.everyGoalDrawn : words.someGoalsHidden}
          value={allFieldTargetsOn}
          onValueChange={setAllFieldTargets}
        />
      </Card>

      {fields.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ForkKnifeIcon size={28} color={colors.textFaint} />}
            title={words.noValues}
            hint={words.noValuesHint}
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
                fieldTargetOf(field.id)
                  ? words.fieldTarget(t.format.count(fieldTargetOf(field.id) as number), field.unit)
                  : words.noTargetUnit(field.unit)
              }
              onGraph={field.showOnGraph}
              targetOnGraph={field.showTargetOnGraph}
              hasTarget={hasEverHadTarget(fieldHistory[field.id])}
              onEdit={() => openEdit('Value', field.id, field.name, field.color)}
              onToggleGraph={(value) => setFieldOnGraph(field.id, value)}
              onToggleTarget={(value) => setFieldTarget(field.id, value)}
            />
          ))}
        </Card>
      )}

      {/* ------------------------------------------------------------ notes */}

      <Card>
        <CardLabel>{t.settings.controlsHeading}</CardLabel>
        <ControlLegend
          icon={<PencilSimpleIcon size={16} color={colors.accent} />}
          title={t.common.edit}
          body={words.editLegend}
        />
        <ControlLegend
          icon={<ChartLineIcon size={16} color={colors.textSecondary} />}
          title={words.line}
          body={words.lineLegend}
        />
        <ControlLegend
          icon={<PulseIcon size={16} color={colors.textSecondary} />}
          title={words.targetLine}
          body={words.targetLineLegend}
        />
        <ControlLegend
          icon={<ClockIcon size={16} color={colors.textSecondary} />}
          title={words.everythingAtOnce}
          body={words.everythingLegend}
        />
      </Card>

      <Text style={styles.note}>{words.note}</Text>

    </Screen>

    {/* Outside Screen — its ScrollView clips offscreen children. */}
    <EditSeriesDialog
      key={`edit-${editing.opens}`}
      visible={editing.open}
      kind={editing.subject?.kind ?? 'Category'}
      initialName={editing.subject?.name ?? ''}
      initialColor={editing.subject?.color ?? categoryColors[0]}
      onCancel={() => editing.hide()}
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
  const styles = useStyles();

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
  const styles = useStyles();
  const t = useStrings();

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
        accessibilityLabel={t.settings.rows.edit(name)}
      >
        <PencilSimpleIcon size={16} color={colors.accent} />
      </Pressable>

      <View style={styles.toggles}>
        <View style={styles.toggleCell}>
          <ChartLineIcon size={12} color={colors.textFaint} />
          <Toggle
            value={onGraph}
            onValueChange={onToggleGraph}
            label={t.settings.graphs.drawLine(name)}
          />
        </View>
        <View style={[styles.toggleCell, !hasTarget && styles.disabled]}>
          <PulseIcon size={12} color={colors.textFaint} />
          <Toggle
            value={hasTarget && targetOnGraph}
            onValueChange={(value) => hasTarget && onToggleTarget(value)}
            label={t.settings.graphs.drawTarget(name)}
          />
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  budget: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md, gap: 6 },

  masterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.divider,
  },
  masterIcon: {
    width: 30, height: 30, borderRadius: t.radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  masterText: { flex: 1, gap: 1 },
  masterLabel: { ...typography.row, color: t.colors.text },
  masterSub: { ...typography.caption, fontSize: 12, color: t.colors.textMuted },

  series: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.divider },
  /* The series' identity, at the size the Hours screen gives it. */
  dot: { width: 14, height: 14, borderRadius: 7 },
  dotOff: { opacity: 0.3 },
  seriesText: { flex: 1, gap: 1 },
  seriesName: { ...typography.row, fontWeight: '500', color: t.colors.text },
  seriesSub: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  dimmed: { color: t.colors.textMuted },
  edit: {
    width: 34, height: 34, borderRadius: t.radius.sm,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.accentMuted,
  },
  /* The two switches sit as a pair, each under its own tiny icon. */
  toggles: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  toggleCell: { alignItems: 'center', gap: 3 },
  disabled: { opacity: 0.35 },

  note: {
    ...typography.caption,
    color: t.colors.textFaint,
    textAlign: 'center',
    lineHeight: 15,
  },
}));
