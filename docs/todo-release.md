# Release checklist — v1

**v1 is Today, Home, Gym and Settings.** Cardio ships too, as a data screen:
types, sessions, distances and durations all persist and chart. It just does
not *record* a run — GPS is v2, decided 2026-09-17.

The full project list is in [`todo.md`](todo.md). This is only what stands
between here and an app on your phone.

---

## → Your four tasks

Everything on my side that can be done without the app running is done. These
four are all yours, and none of them is code.

### 1 · Verify — do this first

Eleven commits have shipped without the app being opened. Until this is done,
everything below is a guess.

- [ ] `npx expo start`
- [ ] **Today** — log hours, type a decimal like `7.5`, set a target, add a
      nutrition field, log a meal, add and reorder a todo
- [ ] **Home** — Week, then **Month and Year** (never seen with real data), and
      the goal lines
- [ ] **Gym** — create an exercise, attach a photo, build a template, run a
      session, finish it, confirm it lands in history
- [ ] **Settings** — change week-start and watch Home's week move with it;
      export a backup and check the share sheet opens
- [ ] Force-close and reopen. Everything should still be there.
- [ ] **Start a workout, log a set, force-close mid-session, reopen.** The
      session should come back with the half-typed value still in the box
- [ ] Check the splash — dark, never a blue flash
- [ ] Tell me what breaks

Two things that look wrong but are correct: **Gym shows no history** until you
finish a session, and the **food library starts empty**. Both are the honest
state now that no invented data ships.

### 2 · Icon and splash art

- [ ] Confirm `assets/images/icon.png` is really GreyFox, not a placeholder
- [ ] `splash-icon.png` is 3 KB — check it is the real mark
- [ ] Decide how it sits against `#161826`

A design decision, so it is yours. It is the last thing blocking a build.

### 3 · First real build

- [ ] `eas build -p android --profile preview` — the profile already exists in
      `eas.json`
- [ ] Install the APK on the Galaxy S25

### 4 · Use it

- [ ] Track with it for a week as your actual app

**This is the bar [`principles.md`](principles.md#done-means) sets** — *"installed and in daily use on his own
phone."* Everything before it is preparation.

---

## Optional — mine, none of it blocks a release

Say the word on any of these.

- [ ] **Form validation** — `zod` and `react-hook-form` were planned; neither is
      installed. Forms are hand-rolled `useState` and they work, but nothing
      stops a bad value at the boundary. *The one I would pick* — it is the only
      item here that changes how the app behaves under a mistake rather than
      just how the code reads
- [ ] **Drag to reorder** — arrows work today; dragging is what the design meant
- [ ] **Tap a chart point** to open that day
- [ ] **F1** — split `TodayScreen` (595 lines). *After* your device check, never
      before — it is the one change that can break something quietly
- [ ] **F2** — split `GridCell` (306 lines)

## Waiting on a build

- [ ] README with screenshots and a demo video — needs an installed app first
- [ ] iOS pass · Apple Developer account **$99/year** · Play Store **$25** once

---

## ✓ Done

### The database

- [x] 28 tables, 4 migrations, applying on launch behind a gate
- [x] First-run seed — muscle groups, measurement kinds, starting categories,
      fields and cardio types
- [x] **All ten domains persist** through 8 repositories
- [x] `app-data.ts` and `src/mocks/` **deleted**, not merely unused
- [x] No screen imports a store directly

### Nothing is lost any more

- [x] Hours, nutrition, todos, settings, cardio, gym, pins — all rows
- [x] **A workout survives the app being killed** — parked on every change,
      restored at launch, keeping half-typed text as typed *(migration `0003`)*
- [x] Media copied into permanent storage, filename-only, path rebuilt at
      render *(trap 5)*
- [x] Backup export and restore

### It says when something is wrong

- [x] A failed read shows an error instead of rendering as an empty day
- [x] A failed write says so instead of crashing and losing the value
- [x] Root error boundary with a retry

### Correctness

- [x] **86 tests** covering the arithmetic that fails silently — date bucketing,
      period spans, the 24-hour budget, volume, streaks, pace, the hours upsert
      against real SQLite
- [x] Full code audit in [`problems-to-fix.md`](problems-to-fix.md); every High
      and all but one Medium closed
- [x] Gym stopped claiming personal records that were never lifted
- [x] One number parser, so a decimal means the same thing everywhere
- [x] Lint **57 problems → 8**, and the 8 left are deliberate and commented

### Ready to build

- [x] Splash and adaptive-icon backgrounds fixed to `#161826` — they were Expo
      template blues, so every launch flashed bright blue then went dark

---

## Where that leaves it

| | |
|---|---|
| Usable as a tracker today | **Yes** |
| v1 feature-complete | **Yes**, pending your verification |
| Shippable | **Not yet** — no icon decision, no build, never installed |

Four steps. Three of them take minutes. The fourth is a week of using it, and
that is the one that actually tells you whether it is finished.
