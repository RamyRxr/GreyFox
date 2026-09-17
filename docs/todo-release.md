# What is left to release — Today, Home, Gym, Settings

Scoped deliberately. **Cardio and GPS are out of this list entirely** — the
cardio tab keeps working as a data screen, it simply records nothing, and that
is fine for a first release. Everything here is about getting the four tabs you
actually use onto your phone as a real app.

The full picture is in [`todo.md`](todo.md). This is the short road.

Each task says who it belongs to:

- **You** — needs the emulator, the phone, an account, or a design decision
- **Me** — code, and I can do it when you say

---

## 1 · Verify what has shipped — **you, and first**

Eleven commits have gone in without the app being opened — every domain after
nutrition, plus backup, media, the workout draft and an animation-pattern change
across eight components. Nothing below is worth starting until this is done,
because everything assumes it works.

- [ ] `npx expo start`, then walk through:
  - [ ] **Today** — log hours, type a decimal like `7.5`, set a target, add a
        nutrition field, log a meal, add and reorder a todo
  - [ ] **Home** — check Week, **Month and Year** (month and year buckets were
        never checked against real data), and the goal lines
  - [ ] **Gym** — create an exercise, attach a photo, build a template, run a
        session, finish it, then confirm it appears in history
  - [ ] **Settings** — change week-start and confirm Home's week moves with it;
        export a backup and check the share sheet opens
  - [ ] Force-close and reopen. Everything should still be there.
  - [ ] **Start a workout, log a set, force-close mid-session, reopen.** The
        session should come back with the half-typed value still in the box.
  - [ ] Check the splash: it should be dark, never a blue flash.
- [ ] Tell me what breaks.

Two things that will look wrong but are correct: the Gym tab shows **no
history** until you finish a session, and the food library starts **empty**.

---

## 2 · The real gaps in those four tabs

Ordered by how much they matter.

### ~~Gym loses an in-progress workout~~ — **done**

- [x] The session is parked in `workout_draft` on every change and restored at
      launch. It keeps the half-typed text *as typed*, which persisting only
      completed sets would not.

Why it mattered: everything else already survived being killed, so this was the
last place data could vanish — put the phone down between sets, Android
reclaims the app, and the session was gone. On a gym floor that is not a rare
edge case, and it was in the tab used most.

### Form validation — **me**

- [ ] Install `zod`, wire it into the add/edit forms

`zod` and `react-hook-form` were planned and **neither is installed**. The forms
are hand-rolled `useState` and they work, but nothing stops a bad value at the
boundary. Lower priority while you are the only user; it matters before anyone
else types into it.

### Drag to reorder — **me**

- [ ] Add a drag library and wire it to the lists that already reorder

Arrow buttons work today. This is a nicety the UI audit listed, not a gap in
function.

### Tap a chart point to open that day — **me**

- [ ] Give each chart point its date, and route the tap to `day-details`

Small, and it makes Home feel finished rather than read-only.

---

## 3 · Make it an actual app — **mostly you**

This is the part that turns a project into something on your phone, and it is
where the real remaining distance is.

### ~~The launch screen is the wrong colour~~ — **done**

- [x] Splash and Android adaptive-icon backgrounds are `#161826`. They were
      `#208AEF` and `#E6F4FE`, both Expo template blues.

Why it mattered: every launch flashed bright blue and then went dark. Invisible
in `npx expo start`, obvious the first time you install a real build.

### Icon and splash art — **you**

- [ ] Confirm `assets/images/icon.png` is really GreyFox and not a placeholder
- [ ] `splash-icon.png` is 3 KB — check it is the real mark
- [ ] Decide the splash treatment against `#161826`

A design decision, so it is yours. It is also the last thing blocking a build.

### First real build — **you**

- [ ] `eas build -p android --profile preview` *(the profile already exists in `eas.json`)*
- [ ] Install the APK on the Galaxy S25
- [ ] Use it for a week as your actual tracker

**This is the bar `docs/principles.md` sets** — "installed and in daily use on his own
phone". Everything before it is preparation.

### README — **me, once there are screenshots**

- [ ] Screenshots and a short demo video, per the HQP standard for a native app
- [ ] Setup instructions

---

## 4 · Code health — blocks nothing

Safe to skip entirely for a first release. Worth doing when you are next in
those files.

- [ ] **F1** — split `TodayScreen`, 595 lines and the most-edited file in the
      repo. Do it *after* a device check, never before
- [ ] **F2** — split `GridCell`, 306 lines
- [x] Lint down from 57 problems to 8. The eight that remain are deliberate
      `set-state-in-effect` patterns in a text field and four dialogs, each
      already carrying a comment explaining the bug it prevents

---

## The honest order

1. **Verify** — you, one session
2. **Fix whatever that finds** — me
3. **Icon decision** — you
4. **`eas build`** — you
5. **Use it for a week** — you

Everything on my side of this list that can be done without the app running is
done. What is left needs either your decision or a device.

Step 5 is the one that tells you whether this is finished, because it is the
only test that uses the app the way it was meant to be used.
