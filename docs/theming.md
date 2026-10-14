# GreyFox — theming

How colour works in this app, the values for both modes — measured — and how
they got into the code. [`design-system.md`](design-system.md) explains what the
tokens *mean*; this file is the values themselves. They live in
[`src/theme/tokens.ts`](../src/theme/tokens.ts).

Both modes shipped on 2026-09-20 — the dark palette, then light mode on top of
it — and the contrast pass of 2026-10-14 moved a few tokens so every text
colour clears 4.5:1. The phases below are kept as the record of how.

The full set of screens in both modes is on the design canvas —
**GreyFox — Full UI Design**, rows `Palette study — light mode` and
`Palette study — GreyFox dark (proposed)`.

---

## The one rule: two colour systems, kept apart

Three palettes were tried and rejected before this one, and they all failed the
same way — one set of colours asked to be both the interface and the data.

They pull in opposite directions:

| | Job | Wants to be |
|---|---|---|
| **The UI ramp** | surfaces, lines, text, one accent | invisible. A near-black ground you stop noticing. |
| **The data palette** | which series is which | maximally distinguishable. Eight hues that survive colour blindness. |

A monochrome palette can do the first and not the second: five hours categories
become five shades of one colour and the legend stops helping. A saturated
palette can do the second and not the first: every card fights every chart.

So there are two, and they never borrow from each other. **Colour in the chrome
means one of four things; colour in a chart means identity and nothing else.**

---

## The UI ramp

### Dark

| Token | Hex | Where |
|---|---|---|
| `bg` | `#0b0d14` | the page behind everything |
| `inset` | `#070911` | inputs and cells pressed back into a card |
| `surface` | `#181d29` | cards, panels, the tab bar |
| `raised` | `#252c3e` | sheets, windows and menus over a card |
| `barTrack` | `#121722` | the empty part of the 24-hour split bar: a soft groove a few steps below the card, as the bar looked before the swap |
| `divider` | `#2b3242` | dividers, outlines, input rings, empty tracks |
| `edgeHighlight` | `rgba(255,255,255,0.05)` | the lit top edge of a raised surface |
| `text` | `#e8ebf2` | headings and figures |
| `textSecondary` | `#a6afc2` | body |
| `textMuted` | `#99a2b5` | captions |
| `textFaint` | `#8c95a5` | hints, axis labels |
| `accent` | `#9384f7` | active · in progress · selected |
| `accentBright` | `#b3a8fa` | hover, links |
| `accentMuted` | `rgba(147,132,247,0.16)` | accent fills behind text |
| `onAccent` | `#0b0d14` | text and icons on an accent fill |
| `gold` | `#e3b55f` | achievement — streak, PR, milestone |
| `goldMuted` | `rgba(227,181,95,0.14)` | achievement fills |
| `warm` | `#f2657e` | destructive — discard, delete |
| `today` | `#5397e8` | "this is the current day" — the day number, its ring, the back-to-today label |
| `todayFill` | `#3987e5` | the same blue as a **filled shape** (data slot 1) |

Four elevation steps — `inset` → `bg` → `surface` → `raised` — lifted by the
top edge and a two-layer shadow (`0 1px 2px rgba(0,0,0,.45)`, `0 10px 28px
rgba(0,0,0,.26)`) rather than by borders. On a near-black ground a border reads
as a box; a shadow reads as lift.

### Light

| Token | Hex | Where |
|---|---|---|
| `bg` | `#dee8ef` | the page |
| `surface` | `#e7fcff` | cards — lighter than the ground, so a card lifts |
| `inset` | `#cbdae6` | recessed cells — a step *below* the ground, so it reads on the page as well as on a card |
| `raised` | `#f4feff` + shadow | sheets and windows; near white already, so it lifts by going whiter |
| `barTrack` | `#cbdae6` | the split bar's empty track — the same as `inset` |
| `divider` | `#7ba3c0` | every line, and the full outline on a card |
| `text` | `#000031` | headings and figures |
| `textSecondary` | `rgba(0,0,49,0.86)` | body |
| `textMuted` | `rgba(0,0,49,0.78)` | captions |
| `textFaint` | `rgba(0,0,49,0.68)` | hints, axis labels |
| `accent` | `#006199` | accent as **text or a thin line** |
| `accentBright` | `#0090d8` | links |
| `accentFill` | `#00a1f1` | accent as a **large fill** — the tab disc, a button, a bar |
| `onAccent` | `#000031` | text and icons on `accentFill` |
| `accentMuted` | `rgba(0,161,241,0.14)` | accent fills behind text |
| `edgeHighlight` | `rgba(0,0,49,0.06)` | barely there: in light mode a card lifts by its outline |
| `gold` | `#805400` | achievement |
| `goldMuted` | `rgba(128,84,0,0.12)` | achievement fills |
| `warm` | `#b3003c` | destructive |
| `today` | `#005fa3` | the current day, as text or a line |
| `todayFill` | `#00a1f1` | the current day as a **filled shape** — a bar |

**The two azures are not interchangeable and this is the single easiest thing to
get wrong.** `#00a1f1` is 2.3:1 against the ground — fine as a 40px disc,
unreadable as a word or a 2px line. Anything text-sized takes `#006199`.
Anything filled takes `#00a1f1`, with `#000031` on top of it. `today` and
`todayFill` are the same pair: `today` was once the fill azure, drawn as the
day number at 2.0:1, until the contrast pass of 2026-10-14.

Light mode's ground is `#dee8ef`, not white, because that is what makes a
`#e7fcff` card lift without a shadow doing all the work.

**Corrected on device, 2026-09-21.** `inset` shipped equal to the ground and
`raised` equal to `surface`, on the reasoning that a recessed cell goes *down*
toward the page and a near-white card cannot go lighter. Sound for a cell
inside a card, false everywhere else: ninety-two styles use `inset` as a
background and many sit directly on the page, so they disappeared entirely —
a muscle group with no exercises was unstyled text, the period switch showed
only its selected segment, every toggle lost its off state. The captions and
the divider moved at the same time: dark mode's contrast figures below were
measured and light's never were, and at 0.42 an icon on this ground came out
near 2.5:1.

**Measured, 2026-10-14** — WCAG contrast of each text token, the translucent
ones composited onto each ground first:

| Token | `bg` | `surface` | `inset` | `raised` |
|---|---|---|---|---|
| `text` | 16.18 | 18.93 | 14.09 | 19.60 |
| `textSecondary` | 12.30 | 13.96 | 10.97 | 14.36 |
| `textMuted` | 9.63 | 10.64 | 8.78 | 10.88 |
| `textFaint` | 6.82 | 7.31 | 6.38 | 7.42 |
| `accent` | 5.33 | 6.24 | 4.64 | 6.46 |
| `today` | 5.34 | 6.24 | 4.65 | 6.47 |
| `gold` | 5.30 | 6.20 | 4.62 | 6.42 |
| `warm` | 5.67 | 6.63 | 4.93 | 6.86 |

`onAccent` on `accentFill` is 7.06:1. `inset`, the darkest ground, is the
hardest for the coloured tokens, and each clears 4.5:1 there with little to
spare — so a darker `inset` would need them darkened with it.

---

## The data palette

Eight hues in a **fixed order**. A series takes slot 1, then 2, then 3 — never a
generated hue, never a cycle. The order *is* the colourblind-safety mechanism.

**One set of hues in both modes.** The app draws the *Dark* column everywhere:
a category's colour is stored on its row as one hex, so a mode cannot swap it
without a second colour per row. The *Light* column was drawn on the design
canvas and has not been applied.

| Slot | Hue | Dark — in use | Light — designed, not applied |
|---|---|---|---|
| 1 | blue | `#3987e5` | `#2a78d6` |
| 2 | orange | `#d95926` | `#eb6834` |
| 3 | aqua | `#199e70` | `#1baf7a` |
| 4 | yellow | `#c98500` | `#eda100` |
| 5 | magenta | `#d55181` | `#e87ba4` |
| 6 | green | `#008300` | `#008300` |
| 7 | violet | `#9085e9` | `#4a3aa7` |
| 8 | red | `#e66767` | `#e34948` |

Hours categories, nutrition values and cardio types all draw from here. So does
`categoryColors` in the theme file, which is what a new category is assigned.

### Rules these charts follow

- **One axis, ever.** Two measures of different scale means two charts, not two
  y-scales. Graphs already does this — kcal and grams are separate charts
  because 40 g of fat is not a slice of 2,400 kcal.
- **A legend whenever there are two or more series**, and the leading four also
  directly labelled, so identity is never carried by colour alone.
- **Values wear ink tokens, never the series colour.** A coloured dot beside the
  number carries the identity; the number itself stays `text` / `textSecondary`.
- **A dashed goal line is drawn in its own series' colour.** It is that series
  said twice, not a ninth series.
- **Reserved colours are never a series.** `accent`, `gold`, `warm` and `today`
  mean what they mean everywhere; a red line on a chart must never read as a
  warning.

### Two limits, both measured

- **Eight series is the ceiling for lines, bars and stacks**, where only
  neighbouring colours touch.
- **Three is the ceiling for scatter, bubble and small multiples**, where any two
  marks can sit side by side. Past three, fold into "Other" or facet — do not add
  a hue.
- **In light mode, yellow (2.89:1) and violet (2.94:1) sit below 3:1 on a
  card**, as the app draws them today. They are legal only with relief: visible
  direct labels or a table view. Dark mode has no such constraint — all eight
  clear 3:1 on a card there. (Measured 2026-10-14; the designed light column
  would have put aqua, yellow and magenta below 3:1 instead.)

---

## Where the colours actually live

This is the trap. Colour is in **two** places, and only one of them is the theme
file.

| | Lives in | Changing the theme file… |
|---|---|---|
| Surfaces, text, accent, gold, warm | `src/theme/tokens.ts` | …changes them everywhere, immediately |
| A category's / field's / type's colour | the **database** — `hour_categories.color`, `nutrition_fields.color` | …changes nothing. Existing rows keep the hex they were created with. |

So a palette change is **two** changes: the theme constants, and a migration that
remaps the stored hexes onto the new slots. Without the second one, a database
seeded before the change keeps the old teal and pink forever, and the app ends up
showing both palettes at once.

`src/db/seed.ts` also carries hard-coded hexes for the first-run categories and
nutrition fields. Those have to move to the new slots too, or a fresh install and
an upgraded install look different.

---

## How it was applied — three phases

The phases were ordered so the cheapest, highest-value one shipped first and
nothing later depended on a risky step. Phases 1 and 2 are **done**; Phase 3 is
the standing rules that keep them done. (The steps name `src/theme/index.ts`,
where the tokens lived then; they moved to `tokens.ts` the same day, and
`index.ts` re-exports them.)

### Phase 1 — dark, by value swap · **one file** · done 2026-09-20

The whole point of `src/theme/index.ts` is that no other file contains a raw hex.
That holds, so the new dark palette is a swap of the values in that one file. All
**1,378** `colors.*` references keep working untouched.

1. Replace the palette in `src/theme/index.ts` with the dark table above. Keep
   every token *name*; only the values change. Add `raised` and `accentFill` as
   new tokens.
2. Replace `categoryColors` with the dark data palette's first five slots.
3. Fix the **14 stray hex literals** that bypass the theme — `grep -rn "#[0-9a-fA-F]\{6\}" src --include=*.tsx --include=*.ts | grep -v src/theme`.
   They are in `settings/backup.tsx`, `settings/graphs.tsx`, `layout/row.tsx`,
   `ui/button.tsx`, `ui/color-honeycomb.tsx` and `db/seed.ts`. Every one becomes a
   token.
4. Update `src/db/seed.ts` to seed from the new slots.
5. Write a Drizzle migration remapping stored colours:
   `#9184d9→#3987e5`, `#7ab8b0→#199e70`, `#7a9fd9→#3987e5`, `#d98fa8→#d55181`,
   `#d9b784→#c98500`, for `hour_categories` and `nutrition_fields`. **Never edit a
   shipped migration — add a new one.**
6. ~~Update `ui/color-honeycomb.tsx` so the picker offers the eight slots plus a
   neutral row, rather than the old ramp.~~ **Reversed 2026-09-25, Ramy's
   call.** The picker offers the full wheel again: eight hues round the wheel
   in four rows of lightness, plus a grey row computed from pure white to pure
   black. The eight data slots stay the *defaults* — a new category or field is
   still assigned one from `categoryColors` — but the picker is a picker. The
   greys are computed rather than written as hex, so they cannot freeze to a
   scheme and `check:theme` stays clean.

**Done when:** the app builds, the emulator shows the new dark theme on every
tab, a category created before the change and one created after are the same two
colours, and no screen still shows a purple `#9184d9`.

### Phase 2 — light mode · **the expensive one** · done 2026-09-20

There are **109 module-scope `StyleSheet.create` blocks**. A module-scope
stylesheet is evaluated once at import, so it cannot follow a theme that changes
at runtime. That is the whole job.

1. Add a `ThemeProvider` and a `useTheme()` hook over `{ colors, categoryColors }`,
   reading `settings.theme` from the database — the settings row already has the
   column, and Settings → General already shows the row as a static value.
2. Add a `makeStyles(theme => ({ … }))` helper that returns a hook, so a component
   converts by wrapping its existing object and swapping `const styles =` for
   `const styles = useStyles()`. The bodies do not change.
3. Convert in this order, so the app is usable throughout:
   `layout/` → `ui/` → `charts/` → `today/` → `gym/` → `food/` → screens.
4. Charts take their series colours from the hook, because the light and dark
   steps of a hue are different values. **Not done** — see the data palette
   above: series colours are stored per row, and both modes draw them as
   stored.
5. Turn Settings → General's Theme row into a real three-way control: Dark /
   Light / Follow system.

**Done when:** flipping the toggle restyles every screen with no remount and no
flash, and neither mode has a hard-coded colour left.

### Phase 3 — hold the line

1. ~~Keep a contrast script and run it whenever a token changes.~~ **A test
   now** — `src/theme/__tests__/scheme.test.ts` fails if any colour the app
   writes words in drops under 4.5:1 on the page, a card, a cell or a window,
   in either scheme. `npm test` runs it; nobody has to remember to.
2. ~~Add a lint rule, or a grep in CI, that fails on a hex literal outside
   `src/theme/`.~~ **Done** — `npm run check:theme`, and it now guards five
   things rather than one. See below.
3. Light mode's three low-contrast chart hues need the relief rule honoured —
   direct labels on the Graphs charts, or the table view.

#### The third failure mode: a colour read once

Phase 2 assumed two kinds of colour reference — a `colors.x` inside JSX, which
is read per render and therefore follows the scheme, and a `StyleSheet.create`
block, which is not and therefore moves to `makeStyles`. That is the right
split and it missed a case: **anything else evaluated while a module is being
imported.** `colors` is a `let` that `applyColorScheme` reassigns, so a read at
import time takes whichever ramp is in force then, which is always dark.

Four of these survived Phase 2, and the reason none of them was reported is
that **they do not look like bugs. They look like colours, just the wrong
ones**:

| Where | What froze | What you saw in light mode |
|---|---|---|
| `tokens.ts` | `chart.grid: colors.neutral800` | Near-black rules across a near-white chart |
| `section-divider.tsx` | a module-scope `StyleSheet.create` | The same, on the rule between two charts |
| `color-honeycomb.tsx` | a `const NEUTRALS = […]` | The picker offered dark greys — and wrote the chosen hex to the database |
| `stack-options.ts` | `contentStyle.backgroundColor` | A near-black content background behind every pushed page, in all five tabs |

The fixes are all the same shape: defer the read. A getter, a `makeStyles`
call, a function, or a hook that caches one object per scheme.

The colour-picker row is the one worth remembering, because it is the only one
that outlives the session: a swatch picked from the frozen row is stored, so a
category created in light mode kept a dark-mode grey for good.

#### Another failure mode: a compiler that caches the read (2026-10-03)

Switching theme left every icon and many buttons in the old colours until the
app was reloaded — the back caret stayed light on a light page. The
stylesheets around them switched correctly, which is what made it confusing.

The cause was the **React Compiler** (`expo.experiments.reactCompiler` in
`app.json`, on by default in the Expo template). It memoises JSX and treats
anything imported at module level as a constant. So in

```tsx
<CaretLeftIcon size={18} color={colors.text} weight="bold" />
```

the element was built once and cached against the component's *other* inputs
— the compiled header rebuilt it only when `router` or `variant` changed.
`colors.text` was not a dependency at all. Styles from `useStyles()` come from
a hook, so the compiler counts them as changing, and they repainted; colours
read straight off `colors` did not. That is Phase 2's whole mechanism — "a
`colors.x` inside JSX is read per render" — quietly turned off.

**The compiler is off.** The alternative was routing about 1,300 colour reads
through a hook the compiler can see, which is a rewrite of every screen for a
memoisation this app has never needed: it is one user, local data, and was
fast before the compiler had anything to do with it. Turning it off restores
the rule every colour in the app was written against.

What changes without it is that nothing is memoised for free any more. The
one place that leaned on that was `Celebration`, whose auto-dismiss timer
depended on an inline `onDismiss` and would have restarted on every re-render
of the set logger; it now reads the latest handler through a ref. The other
32 effects depend on values, shared values or `useCallback`s, all stable
without help.

#### What `check:theme` now fails on

1. A six-digit hex literal outside `src/theme/`.
2. A top-level declaration that names `colors.` with no function of its own to
   defer the read — the class above. Matched by bracket depth over the whole
   file, so a `colors.` nested in a callback is not flagged.
3. `color:` or `placeholderTextColor:` set to `t.colors.neutral…` — a raw ramp
   step used as *text*. The neutral steps exist to build `text`,
   `textSecondary`, `textMuted`, `textFaint` and `divider`; on their own they
   carry no promise, and `neutral700` lands between **1.8:1 and 2.4:1** on
   these grounds in both schemes. Deliberately narrow: it matches the
   `makeStyles` form only, because a bare `colors.neutral…` in a JSX prop is
   usually a pie slice or a ring track, where a quiet grey is the point.
4. A route that renders `colors.x` without subscribing to the theme.
5. `app.json` turning the React Compiler on — the section above. Nothing else
   would notice: each theme looks right on its own, and only the switch
   between them shows the stale colours.

`src/theme/__tests__/scheme.test.ts` covers what a grep cannot: that
`applyColorScheme` actually reaches `chart.grid`, that the two ramps carry the
same token names, that every text colour clears 4.5:1 on every ground in
both schemes, and that `divider` still draws a visible edge.

---

## Keeping it honest

Every number in this file was measured, not judged. The data palette was
validated with the `dataviz` skill's own validator against **this** ground and
**this** card:

```
[PASS] Lightness band       all 8 inside L 0.48–0.67
[PASS] Chroma floor         all 8 >= 0.10
[PASS] CVD separation       worst adjacent ΔE 8.4 (protanopia)
[PASS] Normal-vision floor  worst adjacent ΔE 19.3
[PASS] Contrast vs surface  all 8 >= 3:1
```

Text contrast, dark mode, measured: heading on a card **14.1:1**, body **7.7:1**,
caption **6.6:1**, hint **5.6:1**, accent as text **5.5:1**, label on an accent
fill **6.4:1**. A window is the hardest ground, and every text colour clears
4.5:1 there too: the lowest pair in either scheme is a hint on a dark window,
**4.61:1**; in light it is `today` or `gold` on a recessed cell, **4.6:1**.

This paragraph used to say a caption on a window was 4.1:1 and that was fine.
It was not: measured against the 4.5:1 that small text needs, the dark hint
colour failed on every ground (3.63:1 on a card) and light `today` sat at
2.0–2.8:1. The fix moved each token only as far as clearing 4.5:1 takes.

The three rejected palettes all failed on exactly one number: **caption on a
card**, between 2.0:1 and 4.4:1. If a future palette is proposed, that is the
first figure to check.
