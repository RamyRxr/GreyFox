# GreyFox — what is done and what is left

One checklist for the whole project. Updated **2026-10-02**.

The short road to the first shareable APK is
[`todo-release.md`](todo-release.md). [`roadmap.md`](roadmap.md) explains *why*
each step comes when it does, [`problems-to-fix.md`](problems-to-fix.md) is the
code audit, and [`ui-todo.md`](ui-todo.md) is the UI pass.

**A box is only ticked when the thing works**, not when the code for it exists.
Anything proven only on the emulator says so.

---

## Where it honestly stands

| | |
|---|---|
| Usable as a tracker | **Yes** — every domain persists, nothing is lost to a kill, and it backs up and restores with its photos |
| Feature-complete for v1 | **Yes, pending the phone checks below** — cardio and GPS are in, not deferred |
| Shippable | **Almost** — the config is ready; the first preview APK has not been built yet |

**24 screens · 31 tables · 14 migrations · 680 tests in 36 suites · lint 0.**

---

## Done

### Foundation
- [x] Expo SDK 57, TypeScript strict, expo-router, five tabs
- [x] Development build and Android emulator working end to end
- [x] Light and dark themes, plus "follow the system", from one token file
- [x] App icon, adaptive icon, splash and favicon, all drawn from the header's fox

### Data
- [x] SQLite through Drizzle, with migrations applied on launch behind a gate
- [x] **14 migrations** (`0000`–`0013`), each replayed against real SQLite in the tests
- [x] First-run seed: categories, nutrition fields, muscle groups, measurement kinds, activities
- [x] All ten domains read and write SQLite; no mock data anywhere
- [x] An in-progress workout survives the app being killed
- [x] Readable names copied beside every id, so an exported backup reads on its own

### Cardio
- [x] GPS recording as a location foreground service, so it keeps going with the screen off — *emulator only so far*
- [x] Route saved as it comes in; a killed app comes back with the session paused
- [x] Run alerts each kilometre and at a target, spoken and as notifications
- [x] Calories from a MET model per kind of activity
- [x] Today and Cardio screens, live window, summary, details, charts, week strip, route carousel

### Photos
- [x] Exercise photos and clips copied into the app's own storage, name only in the database
- [x] **Food photos the same way** (2026-10-02) — deleting from the gallery leaves the app's copy, removing in the app leaves the gallery's
- [x] Old food photos stored as picker paths copied in at launch

### Backup
- [x] Export: a consistent copy with every photo and clip packed inside, to the share sheet
- [x] Import: checks the file is a GreyFox backup, counts what is in it, swaps it in safely
- [x] Restore run end to end on the emulator, food photos included (2026-10-02)

### Settings
- [x] **Daily log reminder** (2026-10-02) — a switch and a time; scheduled by the phone, asked for permission only when switched on
- [x] Week start, default graph view, theme, rest timer, targets, graph visibility, libraries, activities

### Graphs
- [x] Day, week, month and year for hours, nutrition, gym and cardio, with goal lines
- [x] Totals counted over a period's dates, never added up from bars — tested

### Release setup
- [x] EAS Update: JavaScript fixes reach installed phones at their next launch
- [x] Shared APKs number themselves upward, so each installs over the last
- [x] No background-location permission declared — recording never needed it

### Code health
- [x] Full cleanup pass, 2026-09-26 and 2026-10-02 (see `problems-to-fix.md`)
- [x] Lint clean, colour check clean, no secrets, history free of anything but the app

---

## Not done

### On the phone — only Ramy can do these
- [ ] **A real walk with GPS**: screen locked part-way, the live window closed and
      reopened, a pause and resume, the kilometre alert heard with the screen off,
      the map and charts in light and dark
- [ ] Install the preview APK, then a newer one over it — data must survive
- [ ] Publish an update and see it arrive on the installed APK
- [ ] A week of daily use. That is the bar [`principles.md`](principles.md#done-means) sets

### Shipping
- [ ] First preview APK: `npx eas-cli build -p android --profile preview`
- [ ] Check its signing certificate before sending it to anyone
- [ ] README: download link, screenshots, a short demo video

### Small, offered, not started
- [ ] Tap a point on the Hours and Nutrition charts to open that day — the Gym and Cardio bars already do
- [ ] Drag to reorder instead of arrow buttons — part of the UI pass

### Decisions to record
- [ ] Exercise video: gallery only (today) or recording in the app too. Gallery only is the recommendation
- [ ] `date-fns` and form libraries were planned and never installed; the hand-written versions work and the dates are tested. Recommendation: record that as the decision

### Optional cleanup — blocks nothing
- [ ] `components/today/grid-cell.tsx` is 474 lines
- [ ] Which window is open is decided by hand in 18 `visible={a && !b}` conditions across 8 files; a small window stack would replace them

---

## Not in v1

- iOS — needs the Apple Developer account, $99/year
- Play Store — $25, once
- Expo SDK 58, and with it the major versions of React Native and its libraries
- Heart rate (needs a watch), cloud sync, accounts, AI recommendations
