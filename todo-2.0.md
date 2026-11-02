# GreyFox — todo 2.0

Where this round of work stands, written on 2026-11-02 so it can be picked up
later. The request is first, word for word; then what is done, what was
checked on the emulator, and what is left, in the order to do it.

---

## The request

> ok then work on these 1. A real bug: the rest timer
> src/stores/rest-timer.ts:61-65 counts down by subtracting 1 every second, rather than measuring against the clock. Android pauses the app's JavaScript when the screen is locked, which is exactly what you do between sets. The timer freezes and is wrong when you unlock the phone.
>
> When it reaches zero it disappears silently: no vibration, no sound, no notification. The fix:
>
> store the time the rest should end, and show "end time minus now";
> schedule a local notification for that moment, using expo-notifications, already installed for the run alerts.
> 2. You can't correct data once it's saved
> These are the gaps you'd hit in daily use.
>
> No way to delete or edit a finished workout. gym/sessions.ts only has finishWorkout. A wrong weight or a duplicated session stays in history and in the records forever.
> No way to delete or edit a finished run. cardio.ts can only throw away a run while it's recording. A run started by mistake, or a GPS glitch that adds 3 km, stays in your totals and records.
> No way to add a cardio session by hand. That's needed for a treadmill, an indoor bike, or a run you forgot to record. The calorie code already has a "manual session" case (cardio-energy.ts:84), but nothing on screen uses it.and work on those too Body weight in Graphs. You log it daily, but Graphs has no section for it; today it only appears as a small card on Today.
> Haptics on logging a set and at the end of the rest timer. None are used today.
> CSV export of hours, meals and sessions, for a spreadsheet.
> A live stopwatch for an hours category (start "Dev", stop later), instead of typing hours afterwards.

---

## Where each item stands

"Written" means the code is in, typechecks, lints, and its logic is tested.
"Checked on the emulator" means it was actually used in the app.

| # | Item | Written | Checked on the emulator |
|---|---|---|---|
| 1 | Rest timer keeps time with the screen locked, notification at the end | Yes — `1659a6c` | **No** |
| 2 | Edit or delete a finished workout | Yes — `bf331de` | **No** |
| 3 | Edit or delete a finished run | Yes — `ae9f493` | Edit: yes (found and fixed a bug, see below). Delete: **no** |
| 4 | Add a cardio session by hand | Yes — `ae9f493` | Yes |
| 5 | Body weight in Graphs | Yes — `242a791` | Yes (found and fixed two axis bugs) |
| 6 | Haptics on a logged set and at the end of rest | Yes — `1659a6c` | **Cannot be** until a new APK is built — see step 3 |
| 7 | CSV export | Yes — `35bf481` | Yes — Hours file read back byte by byte, share sheet opens |
| 8 | Stopwatch for an hours category | Yes — `4889278` | Yes — start, app killed and reopened, still running, stop logged 0.03 h |

Found on the way and fixed:

- **Graphs ignored nutrition typed in without a meal** (`4088b18`). Today
  counted it; every week, month and year on Graphs left it out.
- `expo-haptics` was missing from the in-app licence list (`488241d`).

All tests pass: **67 suites, 987 tests** at the last full run.

---

## What is left, in order

### 1. Commit the fixes found on the emulator — not committed yet

Six files were changed during the emulator check and are **not committed**.
Each one typechecks and lints:

| File | What changed |
|---|---|
| `src/components/cardio/cardio-windows.tsx` | The details window is keyed on the session's `updatedAt`. Without it, after Edit → Save the details window came back showing the **old** figures (the database and the list were right). **Not re-checked yet** — the emulator crashed just before. |
| `src/components/cardio/session-form-window.tsx` | "Add a session by hand" opened with no activity selected; it now defaults to the first one once the list has loaded. |
| `src/components/graphs/body-section.tsx` | Weight chart: the first point and day letter were cut off at the left; the vertical labels read 82.0, 82.0, 81.0, 81.0 (half kilos lost); a month's day numbers showed as "…". All three fixed and checked. |
| `src/db/backup-media.ts` | Broke an import loop (`client → database-file → backup-media → i18n/current → settings → client`) that the app warned about on launch. Checked: the warning is gone. |
| `src/i18n/en/cardio.ts`, `src/i18n/fr/cardio.ts` | "No route recorded" no longer claims location was unavailable for a session typed by hand; the note in the edit form no longer assumes there is a route. |

Run the checks, then commit:

```
npx tsc --noEmit
npm run lint
npm run check:i18n
npm run check:theme
npx jest
git add src/components/cardio/cardio-windows.tsx src/components/cardio/session-form-window.tsx src/components/graphs/body-section.tsx src/db/backup-media.ts src/i18n/en/cardio.ts src/i18n/fr/cardio.ts
git commit -m "fix: what the emulator showed — stale session details, default activity, weight chart axes, an import loop"
```

### 2. Push

Eight commits are on `main` but **not pushed** yet (`1659a6c` … `4889278`),
plus the one from step 1:

```
git push origin main
```

### 3. Build a new APK

Two reasons this needs a new build, not an `eas update`:

- **`expo-haptics` is a native module.** The APKs you have do not contain it.
  The app handles that — every haptic call fails quietly — so nothing
  crashes, but there is no buzz until the new APK.
- Your preview APK is from before SDK 58, so no update reaches it anyway.

```
npx eas-cli build -p android --profile preview
```

Install it **over** the old app — never uninstall first, that deletes the
data. Export a backup before installing, to be safe. Migration `0017` (the
stopwatch column) runs by itself on first launch.

### 4. Check on the phone what the emulator did not

**Rest timer** (the main one):

1. Open a workout, start a 60-second rest.
2. The first time, Android asks to allow notifications — allow.
3. Lock the phone straight away and wait.
4. At 60 s the phone should ring and vibrate with "Rest over".
5. Unlock: the timer should be gone, not frozen at some number.
6. Also try: pause, then resume (the time left is kept); restart; stop (no
   notification should arrive afterwards).

**Haptics** (needs the new APK): a short tick on "Add set" and on repeating
the suggested set; a buzz when a rest ends with the app open.

**Workout correction**:

1. Gym → workout log → open a session → **Edit** on an exercise.
2. Change a weight, add a set, save — the session, the records and Graphs
   should all follow.
3. Remove every set and save → it asks, then removes the exercise.
4. **Delete this session** at the bottom → it asks, then Undo brings it back.

**Run correction**:

1. Open a run's details → **pencil** → change the distance → Save. The
   details window must show the **new** distance (this is the fix in step 1
   that was not re-checked).
2. **Bin** icon → it asks → the run and its route are gone from the list,
   totals and records.

**In French**: switch Settings → General → Language to Français and glance at
the new screens — the edit sheet, the session form, the stopwatch strip, the
Spreadsheet section, the Body section.

### 5. Update the docs

Not done yet:

- `docs/data-model.md` — migration `0017_hour_timer`, column
  `hour_categories.timer_started_at` (18 migrations now).
- `docs/project-structure.md` — new files: `lib/rest-clock.ts`,
  `lib/session-edit.ts`, `lib/cardio-manual.ts`, `lib/csv.ts`,
  `lib/hour-timer.ts`, `features/native/haptics.ts`,
  `features/native/notification-gate.ts`, `features/gym/rest-alert.ts`,
  `features/gym/session-edits.ts`, `features/cardio/corrections.ts`,
  `features/cardio/weight.ts`, `features/hours/timer.ts`,
  `features/settings/csv-export.ts`, `components/gym/session-entry-sheet.tsx`,
  `components/cardio/session-form-window.tsx`,
  `components/graphs/body-section.tsx`,
  `components/today/hour-timer-strip.tsx`; test counts (67 suites, 987
  tests).
- `docs/screens.md` — the session edit sheet, the cardio session form.
- `README.md` — the feature list: stopwatch, correcting sessions, adding a
  run by hand, body weight on Graphs, CSV export, haptics; the test badge
  and the Project status numbers.
- `docs/explanation.md` — test counts.

### 6. Still open from the earlier review

Not part of this round, from the list of what remains before v1:

- A **backup reminder** — Android's automatic backup is off and uninstalling
  deletes everything; a notification when the last export is over 7–14 days
  old, or an automatic backup to a folder chosen once.
- **GPS on the S25** — one long run with the screen locked.
- **Exercise and food names in French** (the planned second step).
- **Play Store**: a public URL for the privacy policy (the repo is private),
  the foreground-service location declaration in Play Console, the Data
  safety form.
- **iOS pass**: `isIosBackgroundLocationEnabled` for `expo-location`, the
  photo permission text.
- The "Default graph view" label is cut off on Settings → General ("Vue des
  gr…" in French).
- Smaller ideas: estimated one-rep max per exercise, respecting the phone's
  "reduce motion" setting, a short welcome on first launch, a home-screen
  widget.

---

## Useful to know when testing on the emulator

- Fill the app with eight weeks of data: `node scripts/make-test-data.mjs`,
  then Settings → Backup & restore → Import (it replaces everything).
- The development APK of 2026-10-28 is SDK 58 and works with
  `npx expo start --dev-client`; it has no `expo-haptics`.
- The exercise pictures must never appear in a screenshot that is shared or
  committed (RepDB's licence).
