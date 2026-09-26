# Problems to fix

A Pass 1 audit of the whole repository, taken **2026-09-16** at commit `560eb79`
(the commit that moved hours into SQLite). It is the list, in the order it is
worth doing, with the reasoning attached so a future session does not have to
rediscover why each item matters.

Findings are struck through and marked with their commit as they are fixed;
the reasoning is left in place rather than deleted, because *why* something was
wrong is the part worth keeping.

Each finding says **what it is**, **where**, **why it matters**, and **the fix**.
A finding with no nameable consequence was dropped rather than kept for weight.

## Fixed so far

| Item | Commit | Date |
|---|---|---|
| **H1** — a failed hours query read as an empty day | `61c11bd` | 2026-09-17 |
| **L1** — the gym tab claimed records never lifted | `e15c333` | 2026-09-17 |
| **D1** — two number parsers with different decimal rules | `ba003b6` | 2026-09-17 |

Each was verified by typecheck, lint and an Android bundle. **None is covered
by a test**, because there are still none — see the section below. The call
sites for D1 were read rather than proven.

---

## Read this first: there are no tests

There is no test script in `package.json` and zero `.test.*` / `.spec.*` files in
the repository.

That has a consequence running through this whole document: **nothing below may
be called "safe" or "behaviour-preserving" when it is applied.** The only things
currently verifiable are that the project typechecks, lints, and produces an
Android bundle — which proves imports resolve, and nothing whatsoever about
behaviour.

This matters most for **F1**, splitting `TodayScreen`. That is the one change on
the list that can alter behaviour silently, and today nothing would say so. Do
**H3** (tests) before **F1**, not after.

## What the audit covered

| | |
|---|---|
| Stack | TypeScript · React Native · Expo SDK 57 · expo-router · expo-sqlite · Drizzle ORM |
| Package manager | **npm** (read from `package-lock.json`) |
| Size | 215 tracked files · 65,855 lines total · **`src/` is 147 files / 29,607 lines** |
| Tests | **None** |
| Working tree at audit time | Clean |

**Read in full:** `src/db/`, all ten `src/features/*` modules,
`src/stores/app-data.ts`, `src/lib/`, `src/types/`, `drizzle.config.ts`,
`app.json`, `.gitignore`, and the function-level structure of the 15 largest
files.

**Sampled, not read line by line:** the ~90 smaller components in
`src/components/` and most screens under `src/app/`. They were checked for
imports, secrets, error handling and duplication patterns only. **This document
is not a clean bill of health for those files.**

---

## Priority summary

| Priority | Remaining | Items |
|---|---|---|
| **Critical** | 0 | — |
| **High** | 1 | F1 ~~L1, D1, H1, H3 fixed~~ |
| **Medium** | 1 | F2 |
| **Low** | 1 | cosmetics |

No live credentials, no injection paths, no runtime CVEs. The problems are
structural, and most are the predictable cost of building the UI before the
database — which was a deliberate choice that has already paid for itself once.

---

## What to do next

| # | What | Roughly | Why this order |
|---|---|---|---|
| 1 | **H3** — tests for the four silent-failure areas | 2–3 hrs | Buys back the confidence everything else here lacks. Three fixes have now landed on this codebase with nothing asserting behaviour. |
| 2 | **F1** — split `TodayScreen` into its three panels | 2–4 hrs | The only behaviour-risky item on the list. Must come after 1. |
| 3 | **X2** — delete the dead `src/db/migrations/` folder | 1 min | Free, and it is the piece of junk with teeth |
| 4 | **D2** — settle where the tombstone filter lives | 30 min | Must be decided **before** the next domain migrates, not after |
| 5 | **L2** — close the last store leak on Today | 20 min | Do it as part of migrating nutrition, which is where it bites |

---

## 1 · Layer collapse

### L1 — Fabricated analytics served through hooks that look real · ~~**High**~~ **FIXED `e15c333`**

**What.** `useBestWeights`, `useLastPerformedAll`, `useExerciseHistory` and
`useLastSessionSummary` return hardcoded constants — invented personal records
for 35 exercises, with invented dates.

**Where.** [`src/features/gym/index.ts:275-339`](../src/features/gym/index.ts#L275-L339),
data at [`src/mocks/index.ts:479-550`](../src/mocks/index.ts#L479-L550).
Consumed by real screens: `settings/gym.tsx`, `today/workout/index.tsx`,
`components/gym/template-detail-sheet.tsx`.

**Why it matters.** The Gym tab displays "Deadlift · best 140 kg" as the user's
own record for a lift he has never done. This was harmless while *everything*
was mock data. It stopped being harmless the moment hours became real: the app
now shows genuine data and invented data side by side, with nothing marking
which is which.

**Fix.** Done in two steps: the hooks first returned empty and the invented
constants were deleted; then gym moved to SQLite and they became real queries.
Every number they report now comes from a session actually finished.

### L2 — A screen reaching past the seam into the store · ~~**Medium**~~ **FIXED with the nutrition migration**

**What.** `today/index.tsx` imports `useAppData` directly to get
`restoreNutritionSnapshot`.

**Where.** [`src/app/(tabs)/today/index.tsx:100`](../src/app/(tabs)/today/index.tsx#L100)

**Why it matters.** When nutrition follows hours into SQLite, this is the one
call site that will not be found by changing `features/nutrition`. It is exactly
the kind of leak that produced the day-strip and streak bugs during the hours
migration — two places reading the same data from different sources. The header
comment in `app-data.ts` already states the rule: *"Screens must not import
this."*

**Fix.** Add `useRestoreNutritionSnapshot()` to `features/nutrition`, mirroring
what `features/hours` already exposes.

---

## 2 · Duplication that will drift

### D1 — Two number parsers with different rules, in the same file · ~~**High**~~ **FIXED `ba003b6`**

**What.** `parseInputNumber` is a local copy of `lib/parseNumber` plus one extra
rule: it rejects a trailing `"5."` so an in-progress decimal keeps its text.
Both are used inside `TodayScreen` — `parseNumber` for targets,
`parseInputNumber` for logged values.

**Where.** Local copy [`today/index.tsx:649`](../src/app/(tabs)/today/index.tsx#L649);
original [`src/lib/format.ts:113`](../src/lib/format.ts#L113).
Call sites: targets at `today/index.tsx:157` and `:190`, values at `:436`.

**Why it matters.** Typing `5.` into an hours **value** and into an hours
**target** behaves differently on the same screen with the same keyboard — one
keeps the text, the other commits `5`. And changing the decimal rule means
finding both copies.

**Fix.** Move the trailing-dot rule into `lib/parseNumber` — it is the better
behaviour for every numeric field in the app — and delete the local copy.

### D2 — The tombstone filter is applied inconsistently across domains · ~~**Medium**~~ **FIXED — every domain now filters in its repository**

**What.** `features/nutrition` filters `!deletedAt`; `features/cardio`,
`features/todos` and most of `features/gym` do not.

**Where.** [`cardio:14`](../src/features/cardio/index.ts#L14) ·
[`gym:38`](../src/features/gym/index.ts#L38) ·
compare [`nutrition:14`](../src/features/nutrition/index.ts#L14)

**Why it matters.** Nothing breaks today — the in-memory store never sets
`deletedAt`. But every one of these domains is queued to move to SQLite, where
`deletedAt` **is** the deletion mechanism. Whichever domain forgets the filter
will show deleted rows as live, and it will surface as "deleting doesn't work"
months after the code was written. Hours avoided this only because its
repository centralises the filter in one place.

**Fix.** Follow the hours pattern: put the filter in the repository, not in each
hook. Decide this **before** the next migration, not after.

### Deliberately not reported

The four large "sheet" components (`food-form-sheet`, `meal-entry-sheet`,
`meals-sheet`, `exercise-form-sheet` — ~2,245 lines together) share a visual
shell, but their form state, validation and submit paths differ genuinely.
Merging them would need mode flags, which is the test for an extraction that
makes things worse. Leave the duplication visible.

---

## 3 · Functions and files that stopped being read

The list of large files and the list of frequently-changed files intersect on
exactly three entries. Those are the ones worth acting on; a large file nobody
touches is not where the pain is.

| File | Lines | Commits |
|---|---|---|
| `today/index.tsx` | 730 | **37** — most-changed file in the repo |
| `app-data.ts` | 938 | 26 — shrinking; hours removed |
| `today/grid-cell.tsx` | 711 | 24 |

### F1 — `TodayScreen` is a 595-line function · **High**

**What.** 36 hook calls, 6 `useState`, and roughly ten internal comment blocks
marking section boundaries. It holds hours entry, hours targets and their
validation, nutrition entry, nutrition targets, todos, the workout summary, two
edit sessions, and the meals sheet.

**Where.** [`today/index.tsx:50-645`](../src/app/(tabs)/today/index.tsx#L50-L645)

**Why it matters.** It changes for six unrelated reasons, and it has — 37
commits, more than any other file in the repository. Ten comments marking where
one concern ends and the next begins is the code saying out loud which functions
want to exist. Every future domain migration touches it again.

**Fix.** Split along the boundaries the comments already draw: `<HoursPanel>`,
`<NutritionPanel>`, `<PlanPanel>`. The edit-session and target-validation logic
moves with them. **Do H3 first** — this is the one item on the list that can
change behaviour silently.

### F2 — `GridCell` is a 306-line component · **Medium**

**Where.** [`grid-cell.tsx:99-405`](../src/components/today/grid-cell.tsx#L99-L405)

**Why it matters.** The third-most-churned file in the repo is a single function
nobody opens casually — and it renders the most-used control in the app.

**Fix.** Worth splitting after F1, not before. F1 is where the churn is.

### F3 — `app-data.ts` at 938 lines · ~~**Low**~~ **RESOLVED — the file is deleted**

**Where.** [`src/stores/app-data.ts`](../src/stores/app-data.ts)

**Why it matters.** It is the file every remaining migration has to carve a
piece out of. It is already shrinking — hours removed 178 lines — so this
resolves itself *if* the migrations continue. Worth stating the target
explicitly: it should shrink to zero and be deleted, not stabilise at 500 lines.

**Fix.** Resolved by finishing the migrations. It shrank to nothing and was
deleted with `src/mocks/`, which is what the roadmap defined as done.

---

## 4 · Dead code

Checked for dynamic access before calling anything dead: no string-keyed
lookups, no reflection, no route manifests. `expo-router` auto-registers files
under `src/app/`, so nothing there is dead by default.

### X1 — Six orphaned mock exports · ~~**Low**~~ **FIXED with the nutrition migration**

**What.** Verified zero references outside `src/mocks/index.ts`: `todayHours`,
`weekHoursByCategory`, `weekGymVolume`, `weekLabel`, `cardioMonthlyTotals`,
`todayWorkoutEntries`.

**Where.** [`src/mocks/index.ts`](../src/mocks/index.ts)

**Why it matters.** About 60 lines of invented numbers that read as live sample
data to anyone opening the file. `weekHoursByCategory` is worse than unused — it
now *contradicts* the real hours in SQLite.

**Fix.** Delete the six exports.

### X2 — Dead `src/db/migrations/` folder · ~~**Medium**~~ **FIXED with the gym migration**

**What.** `src/db/migrations/` contains only a `.gitkeep`, and nothing in the
repository references it. Real migrations live in `drizzle/`, per
`drizzle.config.ts`'s `out` field.

**Why it matters.** This is the one piece of junk with teeth: someone eventually
writes a migration into it, it never runs, and the schema silently diverges from
what is on the device. On an app where migrations are permanent and there is no
reset, that is expensive.

**Fix.** Delete the folder. Also delete two stale placeholders —
`src/db/repositories/.gitkeep` and `src/features/home/.gitkeep` — both folders
now contain real files.

---

## 5 · Reusable pieces

**Nothing worth extracting.** The one candidate that pays for itself — a
per-domain repository with the tombstone filter in one place — is already built
for hours and is better described as D2's fix than as a new abstraction.

Duplicate code is visible and cheap to fix later; a wrong abstraction is
invisible and expensive.

---

## 6 · Health checks

### H1 — Every `useLiveQuery` discards its `error` · ~~**High**~~ **FIXED `61c11bd`**

**What.** All five read hooks destructure only `data`.

**Where.** [`src/features/hours/index.ts`](../src/features/hours/index.ts) lines
37, 43, 49, 55, 71.

**Why it matters.** A failing query returns `[]` forever, and the screen renders
"nothing logged" — indistinguishable from a real empty day. Drizzle's hook stops
updating `data` once it errors, so it fails **closed and quiet**. The file's own
comment notes that a screen cannot tell "still loading" from "nothing logged",
and then makes the error unreadable as well. This is precisely the
silent-failure class [`principles.md`](principles.md) names as the thing never to allow — and it is
in code written three commits ago.

**Fix.** Surface the error: return it from the hooks, or at minimum fail loudly
in development. A wrong number with no error is worse than a crash.

### H2 — No error handling on any database write · ~~**Medium**~~ **FIXED**

**What.** `setHourEntry` is called straight from `onChangeText`. The only
`try/catch` in all of `src/` is in the seed.

**Where.** [`today/index.tsx:437`](../src/app/(tabs)/today/index.tsx#L437) ·
repository at [`src/db/repositories/hours.ts`](../src/db/repositories/hours.ts)

**Why it matters.** A constraint violation or a locked database throws inside a
React event handler — the keystroke is lost and the user gets a red screen with
no idea the value did not save. On a local-first app where the phone is the only
copy, a write that fails invisibly is the worst failure mode available.

**Fix.** Wrap the write path and tell the user the value did not save.

### H3 — Zero tests, on a codebase that just moved its first domain to permanent storage · ~~**High**~~ **FIXED `0511e02`**

**Why it matters.** The upsert, the clear/re-log cycle, and the week/month/year
bucketing — the exact areas [`principles.md`](principles.md) lists as "wrong silently" — have nothing
asserting them. `docs/roadmap.md` already records a shipped bug of this kind:
period goals computed as `dailyTarget × bucket count`, where a bucket is a
category in the day view and a month in the year view, so an 8 h goal read as
64 h and as 96 h. It was found by hand.

**Fix.** `jest-expo` + `@testing-library/react-native`. Cover `lib/periods.ts`,
`lib/targets.ts`, `lib/volume.ts` and the hours upsert. Those are pure functions
and the fastest confidence available. Do not chase coverage on form components.

### Clean

No N+1 queries, no unpaginated lists, no work-in-a-loop traps. No `console.*`
anywhere in `src/`.

---

## 7 · Security and dependencies

### Security — clean

| Check | Result |
|---|---|
| Provider key shapes (AWS / GitHub / Slack / Google / OpenAI / PEM) | None in `src/`, config or docs |
| Credential-shaped assignments | None |
| Committed `.env` | None |
| `eval` / `new Function` / `dangerouslySetInnerHTML` | None |
| SQL string interpolation | None — every query goes through Drizzle's builder |
| Secrets in git history | Nothing to trace; no confirmed secret to search for |

**A note on method, so this is not re-run badly later.** A naive secret scan
produces hundreds of hits inside `design/canvas/greyfox-screen-redesign.html`, a
10,394-line minified React bundle. Those are false positives. Exclude the design
exports and `package-lock.json` when scanning.

The Google Maps key the stack plan anticipated for GPS **has not been
introduced yet**. When it is: EAS secret injected at build time, never
`app.json`, and restricted by package name + SHA-1 in Google Cloud.

`.gitignore` already blocks `*.keystore`, `*.jks`, `*.p8`, `*.p12`,
`google-services.json` and `*.pem`.

### Dependencies — 19 advisories, 0 reachable at runtime

| Root advisory | Severity | Ships in the app? |
|---|---|---|
| `js-yaml` — CPU exhaustion on merge keys | High | **No** |
| `esbuild` — dev server accepts any origin's requests | Moderate | **No** — dev server only |
| `decode-uri-component` — DoS on malformed input | Moderate | **No** |
| `uuid` — missing buffer bounds check in v3/v5/v6 | Moderate | **No** |

All four arrive through one chain: `expo-splash-screen` → `@expo/config-plugins`
→ `xcode@3.0.1`, plus the Expo CLI. That is prebuild and build tooling — it
generates native project files on the development machine. None of it is in the
Hermes bundle. `npm audit`'s count of 19 counts advisories, not exposure.

**Do not run `npm audit fix --force`.** It would push major versions across the
Expo SDK to resolve vulnerabilities in code that never runs on a phone, and
Expo's modules are versioned in lockstep — that is how a working toolchain gets
broken for zero security gain.

**Outdated.** Every direct dependency is one or two patch versions behind
*within Expo SDK 57* (`expo` 57.0.17 → 57.0.23, `expo-router` → 57.0.21, and so
on). Use `npx expo install --check`, which picks versions matched to the SDK
rather than the latest on npm.

Two majors to leave alone for now:

- **eslint 9 → 10**
- **`react` / `@types/react` 19.2 → 19.3** — must match what RN 0.86 expects

---

## Structural notes (not findings)

**Organisation is by domain, and it is holding up.** `src/features/*` mirrors
`src/components/*` and the four product domains. `src/app/` is by route because
expo-router requires it. The `features/*` seam is the best thing in this
codebase — it let hours move from RAM to SQLite without a single screen
changing.

**Coupling hubs**, none of them cyclic:

| Module | Imported by | Verdict |
|---|---|---|
| `@/theme` | 108 | Fine — a token file should be universal |
| `@/types` | 51 | Fine |
| `@/lib` | 44 | Fine — pure functions, imports nothing back |
| `@/components` | 27 | 80-line barrel; fine |
| `@/stores/app-data` | 8 | 7 are `features/*` (correct); 1 is a screen — see **L2** |

**Cosmetic.** [`app.json`](../app.json) has `"slug": "davy_rxr"` under
`"name": "GreyFox"`, so the EAS project and every build URL read `davy_rxr`.
Renaming the slug changes the EAS project identity, so it is a deliberate choice
rather than a typo fix.

**No junk otherwise.** No `.bak` / `.old` / `.copy` files, no empty directories,
no duplicate configs, nothing committed that `.gitignore` should have caught.
