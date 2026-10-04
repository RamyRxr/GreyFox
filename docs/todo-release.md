# Release checklist — v1

Updated **2026-10-02**. **v1 is all five tabs**, cardio and GPS included —
GPS came back into v1 on 2026-09-23 and was rebuilt on 2026-09-25.

The full project list is in [`todo.md`](todo.md). This is only what stands
between here and an app on your phone that other people can install.

---

## → What is left

### 1 · The UI pass

Ramy's UI changes come first, so the first APK people install is the one that
looks right. Nothing below depends on them except the screenshots.

First batch, 2026-10-03:

- [x] Every full-size window starts 5 points lower
- [x] An exercise's history rows open that day wherever the exercise is shown —
      they did nothing in the Gym tab's search and the pick-exercises window
- [x] A muscle group's library uses the pick-exercises card (photo, name,
      equipment, heaviest load, best set, Details), split into Pinned and All
      exercises by a rule, with pinned cards travelling between them
- [x] "How to do it" shows only what was written for the exercise — the two
      built-in tips per measurement kind are gone
- [x] A long hours goal ("1.25 h") clips inside its box and scrolls sideways,
      instead of pushing its "h" out past the edge
- [x] Logged hours that would take a day past 24 are refused: the box turns
      red and a message under the day bar says which value, and by how much
- [x] The exercise "Every set" chart scrolls its days with their dates, has
      real axes (a y axis, quiet rules, a solid baseline) on the same scale as
      the bars, and shows a tapped set's `7 × 60 kg` without moving the bars
- [x] The Cardio tab's activity filter is a row of chips with each activity's
      icon, and every Week / Month / Year switch has a solid sliding pill
- [x] A fresh install opens with 1,000 foods and 50 exercises, built from the two
      tables in `docs/` (`npm run make:library`); phones that had the app get
      them once on update, without duplicating anything they already have
- [x] Fiber and Sugar are fields, hidden from Today, so every food carries all six values
- [x] Foods are chosen in a searchable window — pinned and recent first, a card
      per food with its values and a pin — instead of a chip per food; the
      Settings "All foods" list draws only what is on screen
- [x] Switching between light and dark repaints every icon and button at once —
      they kept the old colours until a reload, because the React Compiler
      cached them (see `docs/theming.md`)

### 2 · First preview APK

- [ ] `npx eas-cli build -p android --profile preview`
- [ ] Check the APK's signing certificate matches the EAS key before sharing it
- [ ] Install it on the Galaxy S25

`eas.json` is ready: the preview profile builds an APK, numbers each build
upward by itself, and listens on the `preview` update channel.

### 3 · Prove it on the phone

- [ ] **A real walk with GPS** — screen locked part-way, the live window closed
      and reopened, a pause and resume, the kilometre alert heard with the
      screen off, the map and charts in light and dark
- [ ] Turn on the daily reminder and see it arrive (Android may hold it back by
      up to an hour — that is expected)
- [ ] Install a second preview APK over the first; everything logged must survive
- [ ] Publish an update with `eas update --channel preview` and see it arrive

### 4 · Use it

- [ ] Track with it for a week as your actual app. **That is the bar
      [`principles.md`](principles.md#done-means) sets.**

### 5 · Then

- [ ] README: download link, screenshots, a short demo video
- [ ] Play Store ($25, once) when it is worth listing
- [ ] iOS and the Apple Developer account ($99/year), later still

---

## ✓ Done since the last version of this list

- Cardio with GPS recording, run alerts and calories — no longer v2
- Icon and splash, drawn from the logo
- Light mode, and "follow the system"
- Food photos kept as the app's own copy, and carried in backups
- A full backup restored on the emulator, photos included
- The daily log reminder
- EAS Update for JavaScript fixes; shared APKs number themselves
- Background-location permission removed — recording never needed it
- Two cleanup passes, the Graphs totals fixed and tested, the git history cleaned
