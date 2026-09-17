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

Seven commits went in without the app being opened. Nothing below is worth
starting until this is done, because everything assumes it works.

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
- [ ] Tell me what breaks.

Two things that will look wrong but are correct: the Gym tab shows **no
history** until you finish a session, and the food library starts **empty**.

---

## 2 · The real gaps in those four tabs

Ordered by how much they matter.

### Gym loses an in-progress workout — **me**

- [ ] Persist completed sets as they are entered, keeping only the row being
      typed in memory

Everything else in the app now survives being killed. This is the one place
data can still vanish: put the phone down between sets, Android reclaims the
app, and the session is gone. It is the single most annoying thing that can
happen on a gym floor, and it is in a tab you use daily.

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

### The launch screen is the wrong colour — **me, 2 minutes**

- [ ] `app.json` splash `backgroundColor` is `#208AEF`, and the Android
      adaptive-icon background is `#E6F4FE`

Both are Expo's template blues. Your app is `#161826`. Right now every launch
flashes bright blue and then goes dark. Nobody would ship that, and it is a
one-line fix each.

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
- [ ] Clear the 57 pre-existing lint problems, mostly unused animation imports

---

## The honest order

1. **Verify** — you, one session
2. **Fix whatever that finds** — me
3. **Splash colours** — me, minutes
4. **Icon decision** — you
5. **`eas build`** — you
6. **Use it for a week** — you

Steps 1 to 5 are small. Step 6 is the one that tells you whether this is
finished, because it is the only test that uses the app the way it was meant to
be used.

The gym-workout persistence gap is the one item I would not ship without, and
it is the first thing I can start on whenever you want.
