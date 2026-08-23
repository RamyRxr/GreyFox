# GreyFox — design system

The rules the interface follows. Tokens live in [`src/theme`](../src/theme/index.ts);
this explains what they mean and when to reach for each.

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
- **The stats screens** moved their Week/Month/Year control out of the cramped
  header into a full-width row below the title. Three options across a 30px
  sliver was an unreliable tap target, and all three screens now put it in the
  same place.

---

### The mark

Every header opens with the GreyFox mark, centred. It does two jobs: it keeps
the app's identity present on screens that are otherwise anonymous, and it
gives the title somewhere to sit other than jammed against the status bar —
which is what made the old headers feel cramped.

It is an SVG path, not an image, so it recolours with the theme and costs
nothing in the bundle.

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

Purple was doing every job at once — progress, selection, buttons, the streak
flame, achievement. That is one colour carrying four meanings.

| | Means | Used for |
|---|---|---|
| **Purple** `#9184d9` | active, in progress, selected | progress bars, selection, primary buttons, active tab |
| **Gold** `#d9b784` | achieved | streak flame, PR badges, milestones, the celebration |

Once both exist, a PR badge reads as a reward rather than as one more
highlight. `warm` `#d98fa8` is the third and smallest: regression and
destructive actions.

**Colour never carries meaning alone.** `DeltaChip` pairs its tint with an
arrow; `Badge` pairs gold with an icon; day circles pair the fill with a flame
glyph. A red/green-only signal is invisible to a large minority of people.

### Surfaces

`bg` → `surface` → `inset`, stacking by depth. Raised surfaces carry
`edgeHighlight` — a single lighter pixel along the top edge — which implies a
light source above the screen. Cheaper and more consistent than a shadow, which
Android renders differently from iOS.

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

**Native driver.** Transforms and opacity can be driven natively and are.
Width, height and text content cannot, so the progress bar, the stacked bar and
the streak count-up run on the JS thread — acceptable at their size, and the
alternative (animating `scaleX`) distorts rounded end caps.

---

## The shared vocabulary

Components that exist so the same idea is never expressed two ways:

| Component | Job |
|---|---|
| `DayStrip` | Seven day circles with streak states. **One component**, used on Today and on `day-details` — the prototype had two different day-selector patterns. |
| `DeltaChip` | Every "vs. last time" comparison. Takes a polarity, because a slower run is not an improvement. |
| `Badge` | Gold. Records and milestones. |
| `StackedBar` | Several values as one bar, for reading rather than editing. |
| `Sparkline` | A seven-point trend inside a list row — shape, not numbers. |
| `Celebration` | The PR moment. Auto-dismisses, so celebrating never costs a tap. |
| `RestTimerChip` | The rest countdown, following the user across screens. |
| `HeroStreak` | The streak, given room to open the Today screen. |

### Day circle states

| State | Renders as |
|---|---|
| Completed | Gold fill with a flame, sweeping up from the bottom when it first lights |
| Today, unlogged | Accent-outlined ring, pulsing gently — a "still time" cue that needs no notification |
| Past, unlogged | Muted outline. A visible gap in the streak |
| Future | Dim, not tappable |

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

- **Light mode.** Settings shows Theme = Dark as a static value, not a toggle.
  None of the 24 prototype frames have a light variant, and a half-built one is
  worse than none. Revisit as real scope or drop the row.
- **Odometer digit rolls** on the live recording. Each digit needs its own
  animated column; the tabular figures already stop the layout jumping, which
  was the actual problem.
- **Auto-pause** when movement stops. Needs real GPS.
- **Share cards, supersets, bodyweight tracking.** Each needs schema or new
  native modules — see `ui-todo.md`.
