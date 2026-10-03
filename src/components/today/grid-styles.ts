import { makeStyles, typography } from '@/theme';

/**
 * The Today grid's stylesheet: the grid, its cells, and the goal editor a
 * cell turns into in edit mode.
 *
 * One sheet for the family because the boxes are shared. A cell keeps its
 * shape when edit mode opens only because the editor is drawn from the same
 * measurements as the reading it replaces.
 */
export const useGridStyles = makeStyles((t) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.md,
    paddingHorizontal: 11,
    paddingBottom: 11,
  },
  /* Reading centres its rows, so short rows sit under the middle of the grid. */
  gridReading: { justifyContent: 'center' },
  /*
    Editing runs them from the left instead. A short row simply stops early and
    leaves its unused columns empty on the right, next to the Add cell — the
    two layouts do not have to agree, and this one reads as a list being worked
    through rather than a composition.
  */
  gridEditing: { justifyContent: 'flex-start' },
  /*
    Nutrition's grid, and only nutrition's. A tighter gap and less side padding
    buy the cells the width a "1200 / 2400" reading needs. Hours does not need
    it and does not get it.
  */
  gridWide: { gap: t.spacing.sm, paddingHorizontal: 8 },
  /** Carries the grid sizing so the inner pressable can scale freely. */
  cellWrap: {
    // Three per row, every cell the same width whatever the row holds. No
    // `flexGrow`: growing would make the last row's cells wider than the
    // first's, which is exactly the raggedness this avoids.
    width: '30%',
    position: 'relative',
  },
  /**
   * Three per row while editing too.
   *
   * It fits because an editing cell carries one box, not two: the hours field
   * is not repeated here, so the cell is no taller than a reading one.
   */
  cellWrapEditing: { width: '30%' },
  /** Wider cells, paid for by `gridWide`'s tighter gap. Nutrition only. */
  cellWrapWide: { width: '31.5%' },
  cell: {
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.md,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  /* At a third of the width every point of padding is one the number cannot use. */
  cellReading: { paddingHorizontal: 7 },
  addCell: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
    // Stacked: this cell is a third of the width like every other now, and the
    // icon and the words do not share a line at that size.
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 58,
  },
  addLabel: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    textAlign: 'center',
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  labelRowReading: { gap: 5, justifyContent: 'center' },
  labelRowEditing: { justifyContent: 'center' },
  /*
    Centred, so the name sits squarely over the number it labels.

    It was left-aligned and sharing its row with a dot, which put the name off
    to one side of a centred value box — two things that describe each other,
    on two different axes.
  */
  label: {
    ...typography.label,
    color: t.colors.textSecondary,
    flex: 1,
    textAlign: 'center',
  },
  labelReading: { ...typography.caption },
  /* Gives the target beside it room: the name takes what is left, not all. */
  labelWithTarget: { flex: 0, flexShrink: 1 },
  /*
    The target, beside the name.

    Never shrinks — a truncated name is still recognisable, a truncated number
    is a different number.
  */
  labelTarget: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textFaint,
    fontVariant: ['tabular-nums'],
  },
  labelEditing: { flex: 0 },
  /*
    Fills the cell's width so the box lines up with the target field beneath it,
    but centres its text: at a third of the screen the name is usually shorter
    than the box, and left-aligned it sat off to one side of a centred column.
  */
  labelEditInput: {
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.sm,
    paddingHorizontal: 4,
    paddingVertical: 2,
    color: t.colors.text,
    flex: 1,
    textAlign: 'center',
  },
  valueBox: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    backgroundColor: t.colors.bg,
    borderWidth: 1,
    borderColor: t.colors.divider,
    borderRadius: t.radius.sm,
  },
  value: {
    flex: 1,
    paddingVertical: 4,
    ...typography.value,
    color: t.colors.text,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  /*
    Reading hugs the number instead of filling the cell. An hours figure is
    three characters, and a full-width box left most of itself empty — which
    read as a field waiting for more rather than one already answered.
  */
  /*
    Hugs its contents, and is capped at the cell.

    `alignSelf: 'flex-start'` sized the box to whatever it held and let it grow
    straight past the cell's edge — which is what happened the first time a
    target went from "5" to "5.5": two more characters, and the box hung out of
    the card. Centred with a 100% cap it still shrinks to fit a short reading
    but can never be wider than the cell it lives in.
  */
  valueBoxReading: {
    marginTop: 3,
    alignSelf: 'center',
    maxWidth: '100%',
    paddingHorizontal: 4,
    gap: 2,
    // A long target scrolls inside the box rather than drawing past its edge.
    overflow: 'hidden',
  },
  valueBoxEditing: { alignSelf: 'center' },
  /*
    Four characters wide — "12.5" — and no wider.

    A TextInput cannot size itself to its text, so this is the one measurement
    that has to be picked by hand. 34pt held three characters and pushed the
    target out of the cell at the fourth.
  */
  valueReading: { flex: 0, width: 28, paddingHorizontal: 0 },
  /*
    Nutrition's reading box fills its cell instead of hugging the number.

    Hugging is right for hours — three characters in a box that fits them. It
    is wrong for "1200 / 2400", which simply did not fit in 34pt and spilled
    out of the cell. A box the width of its cell cannot overflow it, and the
    number lands centred in the cell either way.
  */
  valueBoxWide: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 4, gap: 3 },
  /*
    Takes the space the target leaves, and centres itself inside it.

    Three arrangements were tried. `flex: 1` with `textAlign: 'right'` pushed
    the number up against the target — `---29/ 70 g`. Sizing it to its own
    digits pulled the whole reading into the middle as one lump. Filling the
    space and centring *within* it gives the number its own room on both
    sides while the target keeps the right edge: `--29--/ 70 g`.
  */
  valueWide: {
    flex: 1,
    width: undefined,
    minWidth: 20,
    fontSize: 14,
    textAlign: 'center',
  },
  /*
    Only a shade under the value.

    It was 10pt against a 13.5pt value, which made the target read as a
    footnote rather than as the other half of "twenty-nine of seventy". Hours
    sets its target in the same caption size it uses everywhere; this is the
    same idea at the smaller scale a three-across nutrition cell allows.
  */
  targetWide: { fontSize: 12 },
  unit: { ...typography.caption, color: t.colors.textMuted },
  /*
    The target and its unit, as one strip that scrolls.

    Sized to its contents and allowed to shrink — never to grow — so a short
    target still hugs the value, and only a long one gets clipped and swiped.
  */
  targetScroll: { flexGrow: 0, flexShrink: 1 },
  targetScrollContent: { alignItems: 'center', gap: 2 },
  /* The same box as the value, marked out as the thing being aimed at. */
  targetBox: { borderColor: t.colors.accent + '55' },
  /*
    Refused: over the day's 24 hours, and therefore not saved. Shared by a
    refused goal and a refused logged value — the same rule broken twice.
  */
  boxRejected: { borderColor: t.colors.warm },
  textRejected: { color: t.colors.warm },
  /*
    Locked: a past day's goal. Recessed rather than outlined in accent — the
    accent border is what says "type here", and this box does not want it.
  */
  targetBoxLocked: { borderColor: t.colors.divider, backgroundColor: t.colors.inset },
  targetLockedText: { color: t.colors.textMuted },
  /** Nutrition's edit row: target takes two thirds, unit the last third. */
  editRow: { flexDirection: 'row', alignItems: 'stretch', gap: 4, marginTop: 4 },
  targetBoxWide: { flex: 2, marginTop: 0, paddingHorizontal: 4 },
  unitChip: {
    flex: 1,
    marginTop: 0,
    paddingHorizontal: 2,
    justifyContent: 'center',
    backgroundColor: t.colors.inset,
  },
  /* The same box as the editable unit chip, without the invitation to tap it. */
  unitStatic: { backgroundColor: t.colors.bg },
  unitStaticLabel: {
    ...typography.caption,
    fontSize: 12,
    color: t.colors.textMuted,
    textAlign: 'center',
  },
  unitChipLabel: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.accent,
    textAlign: 'center',
  },
  targetUnit: { ...typography.caption, fontSize: 12, color: t.colors.accent },
  /* Dimmer than the value: it is the reference, not the reading. */
  /*
    The same size as the value it sits beside.

    They are one reading — "five and a half of five and a half" — and setting
    the second half four points smaller made it look like a footnote about the
    first rather than the other half of it. Colour and weight carry the
    difference instead: this is the reference, not the number you typed.
  */
  target: {
    ...typography.value,
    color: t.colors.textFaint,
    opacity: 0.9,
    fontVariant: ['tabular-nums'],
  },
  /* Switched off: still legible, plainly not part of the reading. */
  cellHidden: { opacity: 0.35 },
  removeButtonEdit: { position: 'absolute', top: -4, right: -4, zIndex: 10 },
  /*
    The same corner as the remove badge, saying the opposite thing.

    Filled while the cell is on and hollow while it is off, so the badge itself
    reads as the switch rather than as a second × in a different colour.
  */
  eyeCircle: {
    width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.accent,
  },
  eyeCircleOff: {
    backgroundColor: t.colors.inset,
    borderWidth: 1,
    borderColor: t.colors.divider,
  },
  removeButtonCircle: { width: 18, height: 18, borderRadius: 9, backgroundColor: t.colors.warm, alignItems: 'center', justifyContent: 'center' },
  removeButtonEditText: { fontSize: 14, color: 'white', fontWeight: '600', marginTop: -1 },
  valueEditingSmall: { paddingVertical: 2 },
}));
