import { Pressable, Text, View } from 'react-native';
import { CaretRightIcon, ForkKnifeIcon } from 'phosphor-react-native';

import { ProgressBars } from '../charts/progress-bars';
import { StackedBar } from '../charts/stacked-bar';
import { PanelCard } from '../layout/panel-card';
import { PanelDivider, SectionDivider } from '../layout/section-divider';
import { AddCell, Grid, GridCell } from './grid-cell';
import { LOCKED_GOALS_NOTE, targetToText } from './panel-goals';
import type { NutritionPanelState } from './use-nutrition-panel';
import { formatCount, plural } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { NutritionField } from '@/types';

interface Props {
  /**
   * Everything `useNutritionPanel` returns, held by the screen: the meals
   * sheet, the unit picker and the add-field dialog all render outside its
   * scroll view and read the same state.
   */
  panel: NutritionPanelState;
  /** The Hours panel is being edited, so this one steps back. */
  dimmed: boolean;
  onAddField: () => void;
  onPickUnit: (field: NutritionField) => void;
  onOpenMeals: () => void;
  onOpenSettings: () => void;
}

/**
 * Today's Nutrition section: the rule carrying the day's meal count, the
 * progress bars, a stacked bar per shared unit, the grid of totals, and the
 * way in to add a meal.
 *
 * Its own component for the same reason as `HoursPanel`.
 */
export function NutritionPanel({
  panel, dimmed, onAddField, onPickUnit, onOpenMeals, onOpenSettings,
}: Props) {
  const styles = useStyles();
  const {
    fields, nutritionTotals, meals, updateField, setFieldOnToday,
    nutritionEdit, fieldTargetDrafts, editFieldTarget, closeNutritionEdit,
    shownFields, gridFields, nutritionRings, unitBars,
    fieldTargetOf, fieldTargetsLocked,
  } = panel;

  return (
    <>
      <SectionDivider
        label="Nutrition"
        icon={<ForkKnifeIcon size={13} color={colors.textSecondary} />}
        caption="Set a target for each value and the day tells you where it stands."
        value={
          meals.length === 0
            ? undefined
            : `${meals.length} ${plural(meals.length, 'meal')}`
        }
      />

      {/* No title, for the same reason as Hours above. */}
      <PanelCard
        editing={nutritionEdit.editing}
        dimmed={dimmed}
        onToggleEdit={() => closeNutritionEdit(nutritionEdit.toggle)}
        onDiscard={() => closeNutritionEdit(nutritionEdit.discard)}
        onSettings={onOpenSettings}
      >
        {/*
          One bar per goal — the same chart Hours draws, for the same reason.

          Note what this is *not*: a single bar divided between the values. 40 g
          of protein is not a slice of 2,400 kcal, so there is no whole here to
          divide. These are several independent races, drawn one under another
          so they can be compared, each to its own finish line.

          The stacked bars further down are the other thing, and only appear
          where a whole genuinely exists — several values sharing one unit.
        */}
        <ProgressBars
          rings={nutritionRings}
          title="Your progress in each value"
          empty="Add a value with a daily target and its progress shows here."
        />

        {/* Always, and in the same place as Hours. See the note there. */}
        <PanelDivider />

        {unitBars.map((bar) => (
          <View key={bar.unit} style={styles.barWrap}>
            <StackedBar
              segments={bar.segments}
              caption={`${formatCount(bar.total, 0)} ${bar.unit} tracked`}
            />
          </View>
        ))}

        {/*
          These totals are the sum of the day's meals, so the cells open the
          meal list rather than accepting a number that would have nothing
          behind it. The target still shows beside the total — reading "40 of
          160" is the whole point of having set one.
        */}
        {nutritionEdit.editing && fieldTargetsLocked ? (
          <Text style={styles.quietNote}>{LOCKED_GOALS_NOTE}</Text>
        ) : null}

        <Grid editing={nutritionEdit.editing} wide>
          {gridFields.map((field) => (
            <GridCell
              key={field.id}
              label={field.name}
              color={field.color}
              // Kcal reads as a bare "1200 / 2500": the unit is already the
              // field's name, and repeating it says nothing twice.
              unit={field.unit === 'kcal' ? undefined : field.unit}
              editing={nutritionEdit.editing}
              hidden={!field.showOnToday}
              onToggleHidden={() => setFieldOnToday(field.id, !field.showOnToday)}
              onChangeLabel={(text) => updateField(field.id, { name: text })}
              targetText={fieldTargetDrafts[field.id] ?? targetToText(fieldTargetOf(field.id))}
              onChangeTarget={(text) => editFieldTarget(field.id, text)}
              targetLocked={fieldTargetsLocked}
              onPickUnit={() => onPickUnit(field)}
              wide
              readOnly
              onPress={onOpenMeals}
              target={fieldTargetOf(field.id)}
              value={
                nutritionTotals[field.id] === undefined
                  ? ''
                  : String(Math.round(nutritionTotals[field.id]))
              }
            />
          ))}
          {nutritionEdit.editing ? <AddCell label="Add field" onPress={onAddField} /> : null}
        </Grid>

        {/*
          Every value switched off leaves an empty grid, which looks broken
          rather than tidy. The way back is edit mode, so the note says so.
        */}
        {!nutritionEdit.editing && fields.length > 0 && shownFields.length === 0 ? (
          <Text style={styles.quietNote}>
            Every value is hidden. Open edit to bring one back.
          </Text>
        ) : null}

        <Pressable
          style={styles.mealsButton}
          onPress={onOpenMeals}
          accessibilityRole="button"
        >
          {/*
            "Add meal" whether or not there are any.

            It used to read "Meals · 5" once the day had some, which named a
            place rather than an action — and the button's job never changes:
            it is how a meal gets added. The count rides alongside as a fact
            about the day, and the caret says the button opens something
            rather than acting on the spot.
          */}
          <ForkKnifeIcon size={14} color={colors.accent} />
          <Text style={styles.mealsLabel}>
            Add meal
            {meals.length > 0 ? ` · ${meals.length}` : ''}
          </Text>
          <CaretRightIcon size={13} color={colors.accent} />
        </Pressable>
      </PanelCard>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  /* Air on both sides of the bar — see the same style in `HoursPanel`. */
  barWrap: { paddingHorizontal: 12, paddingBottom: t.spacing.lg, paddingTop: t.spacing.md },
  /* A rule being stated, not an error: quiet, and centred over the grid. */
  quietNote: {
    ...typography.caption,
    fontSize: 12.5,
    color: t.colors.textFaint,
    textAlign: 'center',
    paddingHorizontal: 11,
    paddingBottom: t.spacing.sm,
  },
  /*
    A chip, not a banner.

    It was the full width of the panel in a filled accent block, which gave the
    heaviest treatment on the screen to a link — and put a large panel of
    colour directly under a grid of small coloured cells, where it fought
    every one of them. Sized to its own words and resting on the panel's own
    surface, it reads as the way out that it is.
  */
  mealsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    /* Clear of the grid above it: this is a way out of the panel, not its last row. */
    marginTop: t.spacing.md,
    marginBottom: 12,
    paddingVertical: 9,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  mealsLabel: { ...typography.label, fontSize: 13, color: t.colors.accent, fontWeight: '600' },
}));
