import { Text, View } from 'react-native';
import { ClockIcon } from 'phosphor-react-native';

import { ProgressBars } from '../charts/progress-bars';
import { StackedBar } from '../charts/stacked-bar';
import { PanelCard } from '../layout/panel-card';
import { PanelDivider, SectionDivider } from '../layout/section-divider';
import { AddCell, Grid, GridCell } from './grid-cell';
import { LOCKED_GOALS_NOTE, targetToText } from './panel-goals';
import type { HoursPanelState } from './use-hours-panel';
import { HOURS_IN_DAY, parseNumber } from '@/lib';
import { colors, makeStyles, typography } from '@/theme';
import type { DateKey } from '@/types';

interface Props {
  date: DateKey;
  /**
   * Everything `useHoursPanel` returns. The screen holds the hook rather than
   * this component, because the dialog that adds a category has to render
   * outside the screen's scroll view — see the note in `TodayScreen`.
   */
  panel: HoursPanelState;
  /** The Nutrition panel is being edited, so this one steps back. */
  dimmed: boolean;
  onAddCategory: () => void;
  onOpenSettings: () => void;
}

/**
 * Today's Hours section: the rule carrying the day's total, the progress
 * bars, the day as one bar, and the grid you type hours into.
 *
 * Its own component so that changing the hours panel no longer means editing
 * the same file as every other section of Today, which had changed more than
 * sixty times.
 */
export function HoursPanel({ date, panel, dimmed, onAddCategory, onOpenSettings }: Props) {
  const styles = useStyles();
  const {
    categories, hourEntries, setHourEntry, archiveCategory, updateCategory,
    hoursEdit, targetDrafts, rejectedTargets, editTarget, closeHoursEdit,
    hourSegments, totalHours, targetSegments, freeHours, hourRings,
    targetOf, targetsLocked,
  } = panel;

  return (
    <>
      <SectionDivider
        label="Hours"
        icon={<ClockIcon size={13} color={colors.textSecondary} />}
        value={`${totalHours.toFixed(1)} h`}
        caption="Give the day a shape by setting a target for what matters."
      />

      {/*
        No title on the panel — the rule above is the title, and the running
        total that used to be its subtitle now sits in the rule's own value
        slot, which is what that slot is for.
      */}
      <PanelCard
        editing={hoursEdit.editing}
        dimmed={dimmed}
        onToggleEdit={() => closeHoursEdit(hoursEdit.toggle)}
        onDiscard={() => closeHoursEdit(hoursEdit.discard)}
        onSettings={onOpenSettings}
      >
        {/*
          One chart, not three swiped between.

          It was a deck: rings, then these bars, then a pie of the day. The two
          round ones were the better looking and the worse at the only question
          this panel asks — which am I furthest behind on — because concentric
          arcs have different circumferences, so two at the same fraction look
          nothing alike. Every bar here starts in the same place and is the
          same length.
        */}
        <ProgressBars
          rings={hourRings}
          title="Your progress in each category"
          empty="Add a category with a daily target and its progress shows here."
        />

        {/*
          The bar is for reading, the grid below is for writing. Several numbers
          in several boxes have to be read one at a time; the same numbers as
          proportions of one bar is a single glance.
        */}
        {/*
          Always, not only when there is a second chart under it.

          It reads as the break between what this panel *shows* and what it
          takes — the charts above, the grid you type into below — and that
          division is there whether or not today has anything in it. It was
          conditional in both panels, which meant the two sections were laid
          out differently depending on the day's data.
        */}
        <PanelDivider />

        {totalHours > 0 ? (
          <View style={styles.barWrap}>
            <StackedBar
              segments={hourSegments}
              total={24}
              caption={`${(24 - totalHours).toFixed(1)} h unaccounted`}
            />
          </View>
        ) : null}

        {/*
          The day's targets, shown only while editing them. Out of edit mode it
          would be a second bar saying something the first does not, above a
          grid that already carries every target beside its value.
        */}
        {hoursEdit.editing ? (
          <View style={styles.barWrap}>
            <StackedBar
              segments={targetSegments}
              total={HOURS_IN_DAY}
              caption={`${freeHours.toFixed(1)} h of ${HOURS_IN_DAY} still free to aim at`}
            />
          </View>
        ) : null}

        {/*
          Said once, above the grid, rather than left for the lock icons to
          explain: the question on a past day is "why won't this take my
          number", and the answer is a rule rather than a fault.
        */}
        {hoursEdit.editing && targetsLocked ? (
          <Text style={styles.quietNote}>{LOCKED_GOALS_NOTE}</Text>
        ) : null}

        <Grid editing={hoursEdit.editing}>
          {categories.map((category) => (
            <GridCell
              key={category.id}
              label={category.name}
              color={category.color}
              unit="h"
              editing={hoursEdit.editing}
              onRemove={() => archiveCategory(category.id)}
              value={valueToText(hourEntries[category.id])}
              onChangeValue={(text) => {
                const num = parseNumber(text);
                if (num !== null || text === '') setHourEntry(category.id, date, num);
              }}
              target={targetOf(category.id)}
              targetText={targetDrafts[category.id] ?? targetToText(targetOf(category.id))}
              onChangeTarget={(text) => editTarget(category.id, text)}
              targetRejected={rejectedTargets[category.id]}
              targetLocked={targetsLocked}
              onChangeLabel={(text) => updateCategory(category.id, { name: text })}
            />
          ))}
          {hoursEdit.editing ? <AddCell label="Add category" onPress={onAddCategory} /> : null}
        </Grid>
      </PanelCard>
    </>
  );
}

/** Numbers render as text for the input; absent stays empty, not "0". */
function valueToText(value: number | undefined): string {
  return value === undefined ? '' : String(value);
}

const useStyles = makeStyles((t) => ({
  /*
    Air on both sides of the bar.

    It sits between a chart above and the grid of cells below, and was close
    enough to both to read as attached to whichever you looked at first.
  */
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
}));
