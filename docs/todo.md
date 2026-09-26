# GreyFox — what is done and what is left

One checklist for the whole project. Updated **2026-09-17**.

Want the short road instead? [`todo-release.md`](todo-release.md) drops cardio
and GPS and lists only what stands between the four tabs you use and an app on
your phone.

The other documents each answer a narrower question: [`roadmap.md`](roadmap.md)
explains *why* each remaining step comes when it does,
[`problems-to-fix.md`](problems-to-fix.md) is the code audit, and
[`ui-todo.md`](ui-todo.md) is the UI pass. This is the flat list across all
three.

**A box is only ticked when the thing actually works**, not when the code for it
exists. Several items below are written and verified by tests and a build but
have never run on a device — those are called out rather than ticked quietly.

---

## Where it honestly stands

| | |
|---|---|
| Usable as a tracker today | **Yes** — every domain persists, nothing is lost to a kill, and it can be backed up |
| Feature-complete for **v1** | Close — see the short list below |
| Feature-complete per [`idea.md`](../idea.md) | **No** — GPS route tracking is v2 |
| Shippable | **No** — no icon, no build, never installed as a real app |

The data layer is finished, and GPS is deliberately held back to v2. What is
left for a first release is short, and most of it is not code.

---

## Done

### Foundation

- [x] Expo + TypeScript + expo-router, five tabs
- [x] Android emulator and toolchain working end to end
- [x] Design tokens in `theme.ts`, driven by the real design
- [x] 34 screens and 78 components built
- [x] `src/features/*` seam — every screen reads data through it, never the source directly

### Database

- [x] Drizzle schema — **27 tables**
- [x] Migrations applying on launch, behind a gate that blocks rendering until they finish
- [x] **`0000`** — the schema
- [x] **`0001`** — `meal_values`, for the per-field values the meal sheet lets you type
- [x] **`0002`** — `pins` table, and `cardio_sessions.title`
- [x] First-run seed — muscle groups, measurement kinds, starting categories, fields and cardio types
- [x] Seed guarded by `settings.seeded_at`, in one transaction so a kill mid-write retries cleanly

### Persistence — all ten domains

- [x] **Hours** — categories, entries, targets, archive, reorder *(confirmed on device)*
- [x] **Nutrition** — fields, food library, saved recipes, logged meals *(confirmed on device)*
- [x] **Todos** — per-day list, both the simple one and the Eisenhower matrix
- [x] **Settings** — one row, read synchronously on first frame
- [x] **Cardio** — types and sessions *(data only — GPS is separate, see below)*
- [x] **Gym** — library, links, media, templates, finished sessions, minutes
- [x] **Pins** — across exercises, foods, recipes and templates
- [x] `src/stores/app-data.ts` **deleted**, not merely unused
- [x] `src/mocks/` **deleted** — no invented data anywhere in the app
- [x] Seven repositories, one per domain, each filtering tombstones in one place

### Correctness

- [x] **85 tests** (`npm test`) covering the arithmetic that fails silently
- [x] Date bucketing, week starts under both settings, leap years, month and year rollover
- [x] Period spans — a year is 365 real dates, which is the bug that shipped once
- [x] The 24-hour target budget, and the draft substitution that must not double-count
- [x] Volume by measurement kind, streaks, `parseNumber`, pace and its divide-by-zero guard
- [x] Hours upsert against real SQLite, replaying every shipped migration in order
- [x] A failed read is rethrown and shown, instead of rendering as an empty day
- [x] A failed write says so, instead of crashing the screen and losing the value silently
- [x] Root `ErrorBoundary` with a retry

### Backup

- [x] Export — `VACUUM INTO` a consistent copy, then the share sheet
- [x] Import — opens the file read-only, proves it is a GreyFox database, counts what is in it
- [x] Restore confirmation states what will be replaced, in numbers
- [x] Restore tells you to fully close and reopen the app, because it genuinely must

### Media

- [x] Picked files copied into the app's document directory
- [x] **Only the filename** stored; the path is rebuilt at render time *(trap 5)*
- [x] Removing an attachment deletes the file with it

### The last data gap, closed

- [x] **An in-progress workout survives the app being killed.** Parked in
      `workout_draft` on every change, restored at launch behind the same gate
      as migrations. Keeps half-typed text as typed.
- [x] Migration **`0003`** — `workout_draft`, the one JSON column in the schema
      and the one place it is the right answer

### Code health

- [x] Full audit written up in [`problems-to-fix.md`](problems-to-fix.md)
- [x] Gym stopped claiming personal records that were never lifted
- [x] One number parser, so a decimal means the same thing in every field
- [x] Tombstone filtering settled — every domain does it in its repository
- [x] Dead `src/db/migrations/` folder and stale placeholders removed
- [x] No screen imports a store directly

---

## Not done

### Right now — verification

- [ ] **Open the emulator and use what has not been checked yet.** Gym, cardio,
      todos, settings, pins, backup export and media attachment have all shipped
      without being run on a device. Everything below assumes they work.
      - Expect the Gym tab to show no history until you finish a session, and
        the food library to start empty. Both are correct.

### Unfinished in the four main tabs

These were in the UI pass and never landed. None blocks daily use.

- [ ] **Form validation** — `zod` and `react-hook-form` were planned and
      neither is installed. The forms are hand-rolled `useState`. They work;
      nothing stops a bad value at the boundary. Matters before anyone other
      than you types into it
- [ ] **Drag to reorder** — no drag library. Lists reorder with arrow buttons,
      which works but is not what the design intended
- [ ] **Tap a chart point to open that day** — each point needs its date, and
      the tap needs routing to `day-details`

### Code health — safe to defer, blocks nothing

- [ ] **F1** — split `TodayScreen` (595 lines, six reasons to change, the
      most-edited file in the repo). The audit's only behaviour-risky item;
      worth doing right after a device check, not before
- [ ] **F2** — split `GridCell` (306 lines)
- [x] Lint: 57 problems down to 8, all remaining ones deliberate and commented

### Shipping

- [x] Splash and adaptive-icon backgrounds corrected to `#161826`
- [ ] App icon and splash art — a design decision
- [ ] `eas build -p android --profile preview` — the first real installable APK
- [ ] Install on the Galaxy S25 and use it daily. **That is the bar [`principles.md`](principles.md#done-means) sets**
- [ ] README with screenshots and a demo video *(the HQP standard, native version)*
- [ ] iOS pass
- [ ] Apple Developer account — **$99/year**, not before there is something worth installing
- [ ] Play Store — $25 one-off

---

## v2 — after the first release

**Scoped out 2026-09-17.** Cardio keeps working as a data screen: types,
sessions, distances and durations all persist and chart. What it does not do is
*record* a run — no live tracking, no map, no route.

That is a deliberate cut, not an oversight. GPS is the only feature needing
background execution, runtime permissions, a Maps key and a custom development
build, and it is the one piece that changes how the app is developed day to
day. Holding it back is what makes a first release reachable.

### GPS route tracking

Nothing here exists. The recording screen is a shell, and `cardio_track_points`
is an empty table waiting for it.

- [ ] `expo-location`, foreground and background position
- [ ] Android background permission **and** a foreground-service notification
- [ ] A maps library — confirm `react-native-maps` vs `expo-maps` at the time
- [ ] Google Maps API key as an **EAS secret**, restricted by package name + SHA-1
- [ ] **A custom development build.** The day this starts, Expo Go stops working
      and the daily loop changes
- [ ] Live route drawn while recording, and kept on the saved session
- [ ] Distance accumulation with an accuracy filter and jitter rejection
- [ ] Tests for that accumulation — it is silent when wrong
- [ ] **Phone-only:** tune the accuracy filter against real GPS drift
- [ ] **Phone-only:** confirm a recording survives Samsung killing background processes



---

### Deliberately not in v1

- [ ] ~~Heart rate / BPM~~ — needs a watch
- [ ] ~~Cloud sync~~ — the schema is sync-ready; sync itself is not v1
- [ ] ~~Accounts, multi-user~~
- [ ] ~~AI recommendations~~
- [ ] Local "log today" reminders — in scope but late, and not a quick win

---

## Needs you, not code

These cannot be finished by writing files:

| What | Why |
|---|---|
| Device verification | Only you have the emulator and the phone |
| Google Maps API key | Your Google Cloud account |
| EAS build | Your Expo account credentials |
| App icon and splash | A design decision, not a coding one |
| Apple Developer account | $99/year, your call on when |
| GPS accuracy tuning | Requires walking around with the phone |
