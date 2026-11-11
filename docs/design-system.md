# GreyFox — design system

The rules the interface follows. Tokens live in
[`src/theme/tokens.ts`](../src/theme/tokens.ts) — both palettes, spacing, type,
durations and springs — and the light/dark switch in
[`src/theme/provider.tsx`](../src/theme/provider.tsx); this explains what they
mean and when to reach for each. Up to date as of 2026-10-14.

---

## Headers: three types, and only three

The top-right slot used to mean something different on almost every screen — a
streak flame, a segmented control, a "+", a lone chevron, or nothing — and the
eyebrow switched between date, breadcrumb and live status with no rule.

| Variant | Where | Left | Eyebrow | Right |
|---|---|---|---|---|
| `root` | The five tab roots | nothing | date or a one-line stat | 🔥 streak badge |
| `page` | Anything pushed | back arrow | breadcrumb | at most **one** control, or nothing |
| `modal` | Creation flows | `×` close | parent context | nothing — submit is anchored at the bottom |

**The streak flame appears on `root` only.** It is a tab-root concept; it was
previously also on the workout screen and the running detail screen, where it
meant nothing. `ScreenHeader` enforces this — passing `streak` to a `page`
header does nothing.

Two related fixes:

- **`day-details`** had a single trailing `›` that read as a disclosure arrow.
  It is now a real stepper: `‹ Tue, Aug 19 ›`, with forward disabled at today.
- **The period control** moved out of the cramped header. Three options across
  a 30px sliver was an unreliable tap target. The three stats screens that had
  it are now sections of Graphs, and each section carries its own `PeriodNav`
  — the switch, a label naming the period, and arrows through history — in the
  same place under its heading.

---

### The mark

Every tab root opens with the GreyFox mark, centred; a pushed page or a window
carries none, because there the bar is the way back and the page's name. It
keeps the app's identity present on the screens you land on, and it gives the
title somewhere to sit other than jammed against the status bar — which is what
made the old headers feel cramped.

It is the silver fox from the logo, as a picture (`assets/images/logo.png`,
drawn about 28 points tall), so it does not recolour with the theme: the
artwork carries its own dark outline and silver rim, which is what lets it read
on the dark surface and the light one. Until 2026-11-11 it was a path drawn in
the accent colour. The app icon and the splash are cut from the same artwork,
so the three are one fox.

### Dates

`today` is not pinned to the current date. The stepper spells the day out in
full — `‹ Thursday, August 14 ›` — and both it and the week strip reach past
*and* future days, so a missed day can be filled in and a coming day prepared.

The streak is unaffected by that freedom, deliberately: `calculateStreak` walks
backwards from the real today, so an entry written against a future date is
simply never reached until that day arrives. Future circles stay dim and cannot
light up.

This replaced a separate backfill screen. One write surface for every date is
less to maintain and less to explain than two screens that did the same job.

---

## Colour: two systems, not one

> **The values live in [`theming.md`](theming.md)**, measured, for both modes.
> This section is the *rules*; that file is the numbers. Both palettes are in
> `src/theme/tokens.ts`, and the user picks dark, light or the phone's setting
> in Settings → General.

The split that matters is not between two accent colours. It is between the
**interface** and the **data**, and they want opposite things:

| | Job | Wants to be |
|---|---|---|
| **The UI ramp** | surfaces, lines, text, one accent | invisible — a ground you stop noticing |
| **The data palette** | which series is which | maximally distinguishable, colourblind-safe |

One palette cannot do both. A monochrome one turns five hours categories into
five shades of the same colour; a saturated one makes every card fight every
chart. So there are two, and neither borrows from the other.

### Inside the interface, colour means one of four things

Purple was originally doing every job at once — progress, selection, buttons,
the streak flame, achievement. That is one colour carrying four meanings.

| | Means | Used for |
|---|---|---|
| **Accent** | active, in progress, selected | progress bars, selection, primary buttons, active tab |
| **Gold** | achieved | streak flame, PR badges, milestones, the celebration |
| **Warm** | regression, destructive | discard, delete, a slower run |
| **Today** | the current calendar day | the ring in the week strip, "Jump to today" |

Once all four exist, a PR badge reads as a reward rather than as one more
highlight. **None of them is ever a chart series** — a red line must never read
as a warning.

**Text tokens and fill tokens are separate.** `accent` and `today` are the
shades that read as *text* on every surface (at least 4.5:1, in both themes);
`accentFill` and `todayFill` are the shades for a filled shape behind
`onAccent` text or a ring. One colour cannot do both jobs in both modes, and a
test in `src/theme/__tests__/scheme.test.ts` holds every text token to 4.5:1
on every surface.

**Colour never carries meaning alone.** `DeltaChip` pairs its tint with an
arrow; `Badge` pairs gold with an icon; day circles pair the fill with a flame
glyph. A red/green-only signal is invisible to a large minority of people. The
same rule is why a chart with two or more series always carries a legend.

### Surfaces

`inset` → `bg` → `surface` → `raised`, stacking by depth. Raised surfaces carry
`edgeHighlight` — a single lighter pixel along the top edge — which implies a
light source above the screen. Cheaper and more consistent than a shadow, which
Android renders differently from iOS; on the near-black dark ground a shadow
joins it, because at that darkness an edge alone stops reading as lift.

In light mode the stack inverts: a card is *lighter* than the ground, so the
edge highlight does nothing and the card takes a full `divider` outline instead.

---

## Motion

Durations are short because this is a logging app: every animation sits between
the user and the thing they came to do.

| Token | ms | Used for |
|---|---|---|
| `fast` | 140 | set-complete bounce |
| `normal` | 240 | chips entering, tab affordances |
| `slow` | 420 | progress bars, the day-circle flame |
| `celebrate` | 900 | the PR burst, the streak count-up |

Easing is where the quality is. `Easing.out` decelerates into place so a bar
*arrives* rather than stopping dead; springs give a check mark a little
overshoot so logging a set reads as a small win rather than a field losing
focus.

**Springs for anything the user can interrupt.** A timed animation re-triggered
halfway restarts and takes the full duration again; a spring retargets,
carrying its velocity — tapping Edit twice quickly is the case that shows it.
`springs` in `tokens.ts` has five: `crisp` (state changes that must not draw
attention), `lively` (things arriving), `layout` (reflow), `snap` and `liquid`
(the tab bar). Most motion runs on Reanimated, on the UI thread.

**The JS-thread exceptions.** Width, height and text content cannot be driven
natively, so the progress bar and the stacked bar animate on the JS thread with
React Native's `Animated` — acceptable at their size, and the alternative
(animating `scaleX`) distorts rounded end caps.

**Many entrances at once.** A list that mounts a hundred rows each with its own
entering animation can abort the app inside Reanimated. A list that can be long
skips the entrances of what is there when it mounts (`LayoutAnimationConfig
skipEntering`, in `pinned-groups.tsx`); the Legs group's 142 exercises are
what found it.

---

## The shared vocabulary

Components that exist so the same idea is never expressed two ways:

| Component | Job |
|---|---|
| `ScreenHeader` | The three header types above. |
| `DayStrip` | Seven day circles with streak states. **One component**, used on Today and on `day-details` — the prototype had two different day-selector patterns. The Cardio tab's week strip shares its circles. |
| `PeriodNav` | Day / Week / Month / Year, the period's name, and arrows through history. |
| `WindowFrame` | Every window — a sheet over the current screen. See [`screens.md`](screens.md#windows). |
| `EmptyState` | What a section says when it has nothing to show. |
| `DeltaChip` | Every "vs. last time" comparison. Takes a polarity, because a slower run is not an improvement. |
| `Badge` | Gold. Records and milestones. |
| `StackedBar` | Several values as one bar, for reading rather than editing. |
| `Sparkline` | A seven-point trend inside a list row — shape, not numbers. |
| `Celebration` | The PR moment. Auto-dismisses, so celebrating never costs a tap. |
| `RestTimerChip` | The rest countdown, following the user across screens. |
| `HeroStreak` | The streak, given room to open the Today screen. |

### Day circle states

A circle reads on three independent axes, and none uses a solid fill — a
filled circle hid the date, and a day has to say which number it is before it
says anything else:

| State | Renders as |
|---|---|
| Logged | Thick gold ring and a gold number, the flame (a shoe on the Cardio tab) underneath |
| Today | Blue (`today`) ring, always, whether or not it is the day being viewed. Unlogged, it pulses gently — a "still time" cue that needs no notification |
| Selected | A pale wash inside, light enough to keep the number legible |
| Past, unlogged | Muted outline. A visible gap in the streak |
| Future | Dim, not tappable |

They stack: today, logged and being viewed is a blue ring around a washed
circle with a gold number.

---

## Type

`hero` (44/700) exists so the single most important number on a screen — a
streak count, a PR, a live distance — is unmistakably the important number
rather than merely the largest text in a stat card.

Anything that updates in place uses `fontVariant: ['tabular-nums']`. Digits
have different widths otherwise, and a running clock visibly jitters as it
counts.

---

## Deliberately not done

Recorded so they are decisions rather than omissions:

- **Odometer digit rolls** on the live recording. The tabular figures already
  stop the layout jumping, which was the actual problem. (The rest timer does
  roll its digits — `AnimatedDigits` — because there the countdown *is* the
  screen.)
- **Auto-pause** when movement stops. The clock stops only when you press
  Pause.
- **Share cards and supersets.** Each needs schema or new native modules.
