<div align="center">

<img src="assets/images/icon.png" alt="GreyFox icon" width="104" />

# GreyFox

**A personal life tracker that lives entirely on your phone.**
Hours, nutrition, strength training and GPS cardio, logged in seconds and turned into
weekly, monthly and yearly trends. No account, no server, no internet needed.

![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-on--device-003B57?logo=sqlite&logoColor=white)
![Android](https://img.shields.io/badge/Android-ready-3DDC84?logo=android&logoColor=white)
![Tests](https://img.shields.io/badge/tests-975%20passing-brightgreen)
![Languages](https://img.shields.io/badge/languages-English%20%7C%20Fran%C3%A7ais-8B7CF6)

<br/>

<img src="docs/screenshots/01-today.png" alt="Today" width="200" />&nbsp;
<img src="docs/screenshots/04-graphs.png" alt="Graphs" width="200" />&nbsp;
<img src="docs/screenshots/07-route.png" alt="A run's route on the map" width="200" />&nbsp;
<img src="docs/screenshots/10-workout-log.png" alt="Workout log" width="200" />

</div>

---

## Contents

- [What GreyFox is](#what-greyfox-is)
- [Features, tab by tab](#features-tab-by-tab)
- [Light, dark, English, French](#light-dark-english-french)
- [Try it](#try-it): on a phone, on an emulator, or with live reload
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Your data and privacy](#your-data-and-privacy)
- [Development](#development)
- [Project status](#project-status)
- [Documentation](#documentation)
- [Credits](#credits) · [License](#license)

---

## What GreyFox is

GreyFox is a single-user mobile app for logging a day and seeing where your weeks go:
how many hours went to work, sleep or study, what you ate, what you lifted, and how far
you ran. Everything is written to a **SQLite database on the phone itself**, the way
Obsidian keeps a folder of notes. There is no backend, no login and no cloud copy, so it
works the same in a gym basement with no signal as it does at home.

It is built with **React Native and Expo** in **TypeScript**, for Android first and iOS
from the same code.

A fresh install is usable straight away. It comes with starter hour categories (Dev,
Sleep, Gym), the four standard nutrition values, eleven muscle groups, four cardio
activities, **200 everyday foods** with values per 100 g, and **643 exercises**, each
with steps, the muscles it works and pictures of the movement.

---

## Features, tab by tab

### Today: where the day gets written

<img src="docs/screenshots/02-hours.png" alt="Hours" width="230" align="right" />

- **Hours** per category you define (Dev, Sleep, French, Gym…), each with a daily goal
  and a progress bar, plus how much of the 24 hours is still unaccounted for.
- **Nutrition**: kcal, protein, carbs and fat (or any value you add), typed directly or
  built from meals made of foods in your library.
- **Workout**: pick exercises or a saved programme and log each set's reps and weight,
  with a short tick when a set is logged. The **rest timer** keeps time with the screen
  locked, and the phone rings and vibrates when the rest is over.
- **Cardio**: start a walk, run or ride from here, or add a session by hand: a treadmill,
  an indoor bike, a run you forgot to record.
- **Body weight** for the day, with your height and the change since the last weigh-in.
- **To-do list**, as a simple list or as a priority matrix.
- **Streak** and a week strip, so any past day is one tap away and still editable.

<br clear="right"/>

### Gym: the exercise library and your history

<p>
<img src="docs/screenshots/09-gym.png" alt="Gym library" width="230" />&nbsp;
<img src="docs/screenshots/11-workout.png" alt="A logged session" width="230" />
</p>

- 643 exercises in 11 muscle groups, searchable, plus your own, each with as many photos
  and videos as you want.
- Programmes ("Push Day", "Leg Day") to start a workout in one tap.
- A workout log with time, sets and volume per session, the best set flagged, and
  per-exercise records.
- **Correct a finished workout**: change a weight, add or remove sets, or delete the whole
  session (Undo brings it back). The records and graphs follow.

### Graphs: read-only trends

<p>
<img src="docs/screenshots/04-graphs.png" alt="Graphs" width="230" />&nbsp;
<img src="docs/screenshots/03-nutrition.png" alt="Nutrition" width="230" />
</p>

Hours, nutrition, gym, cardio and body weight each get a **Day / Week / Month / Year**
view with goal lines, totals, and the change against the previous period. Tap any day to
open it.

### Cardio: GPS recording

<p>
<img src="docs/screenshots/05-cardio.png" alt="Cardio" width="230" />&nbsp;
<img src="docs/screenshots/06-activity.png" alt="An activity" width="230" />&nbsp;
<img src="docs/screenshots/08-session.png" alt="A session's details" width="230" />
</p>

- Records time, distance, speed and the **route, drawn live on a map**.
- Keeps recording with the screen off, through an Android foreground service.
- If the app is killed mid-run, the run comes back **paused, not lost**.
- **Spoken alerts** at every kilometre and when a target is reached.
- Calories estimated from a per-activity MET model.
- Per-activity charts and records, with a carousel of past routes.
- **Correct a finished run** (activity, time, distance; the calories are worked out again)
  or delete it, route included. A session added by hand takes its calories from your
  weight on that day.

### Settings: everything is configurable

<img src="docs/screenshots/12-settings.png" alt="Settings" width="230" align="right" />

- Language: English, French, or follow the phone.
- Theme: light, dark, or follow the phone.
- When the week starts, and a daily reminder to log the day.
- Your categories, nutrition values, colours and goals.
- What each graph shows.
- Programmes, the rest timer and muscle-group order.
- The food and meal library, and cardio activities.
- **Backup & restore**, which also exports hours, nutrition, workouts, cardio and body
  weight as CSV files for a spreadsheet.
- Privacy policy, credits, and open-source licences.

<br clear="right"/>

---

## Light, dark, English, French

<p>
<img src="docs/screenshots/14-today-light.png" alt="Today in light mode" width="200" />&nbsp;
<img src="docs/screenshots/13-graphs-light.png" alt="Graphs in light mode" width="200" />&nbsp;
<img src="docs/screenshots/16-today-fr.png" alt="Today in French" width="200" />&nbsp;
<img src="docs/screenshots/17-cardio-fr.png" alt="Cardio in French" width="200" />
</p>

- **Two complete themes.** Every text colour is tested at 4.5:1 contrast or better on
  every surface, in both.
- **Two complete languages.** In French, every screen, window, alert, notification and
  spoken run alert is French. Numbers and dates are written the French way too: `82,5 kg`,
  `1 838 kcal`, `dimanche 1er novembre`.
- **Built-in names follow the language** (Sleep → Sommeil, Running → Course).
- **Your own names stay exactly as you typed them.**

> Screenshots come from the emulator, filled with eight weeks of generated test data
> (`scripts/make-test-data.mjs`). The exercise library's pictures are left out of them,
> as its licence asks; exercises show their placeholder instead.

---

## Try it

Pick the route that fits what you want to do.

| You want to… | Do this | Needs |
|---|---|---|
| Use the app on an Android phone | [A. Build the APK in the cloud](#a-build-the-apk-in-the-cloud-and-install-it) | Node, a free Expo account |
| Try it on your computer | [B. Run it on an Android emulator](#b-run-it-on-an-android-emulator-a-virtual-phone) | Android Studio |
| Change the code and see it live | [C. Development build with live reload](#c-develop-with-live-reload) | Node, an Expo account, a phone or emulator |
| Look at it on an iPhone | [D. Expo Go on iOS](#d-on-an-iphone-with-expo-go) | The Expo Go app |

Every route starts with the code:

```bash
git clone https://github.com/RamyRxr/GreyFox.git
cd GreyFox
npm install
```

You need **Node 20 or newer**. No environment variables or API keys are required: there
is no server, and the map tiles come from OpenFreeMap, which needs no key.

### A. Build the APK in the cloud and install it

[EAS Build](https://docs.expo.dev/build/introduction/) compiles the Android app on
Expo's servers, so you need neither Android Studio nor Java.

**1. Log in to Expo** (create a free account at [expo.dev](https://expo.dev/signup)):

```bash
npx eas-cli login
```

**2. Link the project to your own account.** `app.json` points at the author's Expo
project, which you cannot build into. Remove these three entries from `app.json`:

- `"owner"`
- `"extra" → "eas" → "projectId"`
- `"updates" → "url"`

Then create your own project:

```bash
npx eas-cli init
```

It creates the project in your account and writes your new `projectId` into `app.json`.
If you also want over-the-air updates, run `npx eas-cli update:configure`.

**3. Build the APK:**

```bash
npx eas-cli build -p android --profile preview
```

| Part | Meaning |
|---|---|
| `-p android` | Build for Android only. |
| `--profile preview` | Use the `preview` settings in [`eas.json`](eas.json): a standalone `.apk` with all the code inside, so it runs without your computer, and listens to the `preview` update channel. |

The build waits in a queue, then takes 10–20 minutes. When it finishes, the terminal and
the build's page on expo.dev show a **link and a QR code to the `.apk`**.

**4. Install it.**

- **On a phone:** open the link (or scan the QR code), download the APK, and allow
  "Install unknown apps" for your browser when Android asks.
- **On an emulator:** see [B](#b-run-it-on-an-android-emulator-a-virtual-phone).

**Updating later:** install a newer APK over the old one, **without uninstalling first**.
Builds from the same project share a signing key, so Android treats it as an update and
keeps the data. Uninstalling deletes everything the app holds.

<details>
<summary>The three build profiles in <code>eas.json</code></summary>

| Profile | What it makes | When to use it |
|---|---|---|
| `development` | An APK with the developer tools, which loads the code from your computer | Working on the code ([C](#c-develop-with-live-reload)) |
| `preview` | A standalone APK, internal distribution | Using the app, or sharing it with testers |
| `production` | An `.aab` app bundle for the Play Store | A store release |

</details>

### B. Run it on an Android emulator (a virtual phone)

1. Install [Android Studio](https://developer.android.com/studio). Open **More Actions →
   Virtual Device Manager → Create device**, pick a phone (a Pixel), a recent system
   image, and press ▶ to start it.
2. Get an APK, from [A](#a-build-the-apk-in-the-cloud-and-install-it) or from someone who
   built one.
3. Install it, either way:
   - **Drag the `.apk` file onto the emulator window.**
   - Or run `adb install path/to/greyfox.apk`. `adb` comes with Android Studio, in
     `Android/Sdk/platform-tools`.
4. Open GreyFox from the emulator's app drawer.

**Want data to look at?** Generate eight weeks of believable test data:

```bash
node scripts/make-test-data.mjs     # writes greyfox-test-data.db in the project folder
```

Then copy the file to the emulator by dragging it onto the window (it lands in
Downloads), and in the app go to **Settings → Backup & restore → Import**. This replaces
everything the app holds, so do it on a test install.

The emulator can fake a GPS position for the cardio recorder: open the emulator's
**⋯ → Location** panel.

### C. Develop with live reload

A **development build** is the app's native shell. It loads your JavaScript from the
computer, so you see an edit on the phone within a second, without rebuilding.

```bash
npx eas-cli build -p android --profile development   # once, after step A.2
```

Install that APK on a phone or emulator. Then, each time you work:

```bash
npx expo start --dev-client
```

Then open the app:

- **On an emulator:** press `a` in the terminal.
- **On a phone:** scan the QR code (same Wi-Fi as the computer).

A new development build is needed only when something native changes: a package with
native code, `app.json` or `eas.json`. Editing screens, logic or text never needs one.

### D. On an iPhone with Expo Go

Install **Expo Go** from the App Store, then:

```bash
npx expo start --go
```

Scan the QR code with the iPhone's camera. The phone must be on the same Wi-Fi, or add
`--tunnel`.

Expo Go has no native code for three things, and each screen that needs one says so:
- the route map;
- notifications (run alerts and the daily reminder);
- recording with the screen off.

A real iOS build needs an Apple Developer account ($99/year).

---

## Architecture

### The idea in one picture

```mermaid
flowchart LR
    subgraph Phone["On the phone, nothing else"]
        direction LR
        UI["Screens<br/>src/app<br/>expo-router"] --> C["Components<br/>src/components"]
        UI --> F["Feature hooks<br/>src/features"]
        C --> F
        F --> R["Repositories<br/>src/db/repositories<br/>Drizzle ORM"]
        R --> DB[("SQLite file<br/>greyfox.db")]
        DB -. "change listener:<br/>useLiveQuery re-runs" .-> F
        F --> L["Pure logic<br/>src/lib<br/>tested"]
        F --> S["Zustand stores<br/>src/stores"]
        UI --> W["Words<br/>src/i18n"]
        UI --> T["Theme<br/>src/theme"]
    end
```

**A write goes down, and every screen updates by itself.** A screen calls a feature hook,
the hook calls a repository, and the repository writes to SQLite. Drizzle's
`useLiveQuery` is subscribed to the database's change listener, so every screen reading
that table re-runs its query and redraws. There is no event bus, no refetch and no cache
to invalidate, because there is no network to cache.

### Where state lives

Every value has exactly one home, chosen by how it behaves:

| Kind of state | Home | Examples |
|---|---|---|
| Must survive a restart | **SQLite**, read with `useLiveQuery` | hours, meals, sets, runs and their routes, settings |
| Lives only while a session runs | **Zustand** | the workout being typed, the rest timer, the run being recorded |
| "Where am I" | **Expo Router** | which tab, which day, which exercise |

### Folders

```
src/
├── app/          Screens, one file per route (expo-router): today/, gym/, home/ (Graphs), cardio/, settings/
├── components/   UI by domain: today/, food/, gym/, cardio/, charts/, graphs/, layout/, ui/
├── features/     Hooks that screens call: they read live queries and wrap writes
├── db/           Drizzle schema, migrations runner, repositories, backup and restore
├── lib/          Pure functions — dates, units, records, GPS filters, calories — all tested
├── stores/       Zustand: workout in progress, rest timer, cardio recording, exercise draft
├── i18n/         English and French dictionaries, number and date formats per language
├── theme/        Light and dark colour tokens, spacing, type; the only place a colour is written
└── types/        Shared TypeScript types
drizzle/          Versioned SQL migrations (18), applied on launch
scripts/          Checks (colours, translations), test-data and icon generators
docs/             Architecture, data model, screens, theming, privacy policy
```

### Decisions that shape the code

- **Local-first.** One user, one phone. A server would add hosting, auth and a network
  dependency without a single feature.
- **Migrations are permanent.** A new version must open a database that an older version
  filled with real data, so every migration is replayed in the tests against data shaped
  like a phone that has not upgraded yet.
- **One canonical unit.** Weight is stored in kg, distance in metres, time in seconds.
  Pace is never stored; it is always computed from duration and distance.
- **A day is a calendar date** (`'2026-11-01'`), not a timestamp, so logging at 1 am
  never lands on the wrong day.
- **Archive, don't delete.** Archiving a category hides it from Today but keeps its
  history in the charts.
- **Media paths are relative.** A photo is copied into the app's own storage, and only
  its file name is stored, so app updates never break it.
- **No raw colour or raw English** outside `src/theme` and `src/i18n`. Two scripts fail the
  check if one slips in.

The full reasoning is in [`docs/architecture.md`](docs/architecture.md) and
[`docs/explanation.md`](docs/explanation.md).

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Expo SDK 58 · React Native 0.88 · React 19 |
| Language | TypeScript, `strict` |
| Navigation | expo-router (file-based) |
| Database | SQLite on the device (`expo-sqlite`) |
| ORM & migrations | Drizzle ORM + drizzle-kit |
| Reactivity | Drizzle `useLiveQuery`, with no server-cache layer |
| Client state | Zustand |
| Languages | Typed dictionaries in `src/i18n` + expo-localization |
| Location | expo-location + expo-task-manager (foreground service) |
| Maps | MapLibre on OpenFreeMap tiles, no API key |
| Alerts | expo-notifications (run alerts, the rest timer, the daily reminder) + expo-speech |
| Haptics | expo-haptics |
| Charts | react-native-gifted-charts on react-native-svg |
| Animation | react-native-reanimated |
| Icons | Phosphor |
| Styling | StyleSheet + a theme token file, light and dark |
| Media | expo-image-picker → expo-file-system → expo-image / expo-video |
| Backup | SQLite `VACUUM INTO`, with photos and clips packed into the same file |
| Spreadsheets | CSV files written with expo-file-system and handed to expo-sharing |
| Testing | Jest (`jest-expo`) |
| Builds & updates | EAS Build, EAS Update (runtime version from a fingerprint of the native side) |

---

## Your data and privacy

- **Everything stays on the phone.** The database, photos and clips live in the app's
  private storage. Nothing you log is uploaded anywhere, and Android's automatic backup
  is switched off, so it is not copied to a Google account either.
- **Backup:** Settings → Backup & restore → **Export** writes one file containing the
  database with every photo and clip packed inside. It is handed to the share sheet, so
  you can save it to Google Drive, iCloud Drive or anywhere else. It is an ordinary SQLite file
  you can open in any viewer, and each row carries readable names beside its ids. The CSV
  spreadsheets on the same screen leave the phone the same way, only when you share one.
- **Restore or move phones:** **Import** checks that the file really is a GreyFox backup,
  shows what is in it, and only then replaces the data. If anything fails part-way, the
  old database is put back.
- **Delete all data** erases everything and the app starts fresh.
- **Uninstalling deletes everything.** Export first.
- **Permissions, only when needed.** Location is asked at your first recording, "while
  using the app" only. Notifications are asked the first time they are needed: at your
  first recording, at your first rest timer, or when you switch on the daily reminder.
- **Online for two things only**, and neither carries your data:
  - an update check when the app opens;
  - map tiles from OpenFreeMap when a route is on screen.

The full policy is the one the app shows: [`docs/privacy-policy.md`](docs/privacy-policy.md)
([French](docs/privacy-policy.fr.md)).

---

## Development

| Command | What it does |
|---|---|
| `npx expo start --dev-client` | Start Metro for the installed development build |
| `npx expo start --go` | Start it for Expo Go (iPhone, or a phone without the development build) |
| `npm test` | Run the Jest tests |
| `npx tsc --noEmit` | Typecheck |
| `npm run lint` | ESLint (`expo lint`) |
| `npm run check:theme` | Fail if a raw colour appears outside `src/theme`, or a colour is frozen at file level |
| `npm run check:i18n` | Fail if English is written straight into a screen instead of read from `src/i18n` |
| `npx drizzle-kit generate` | Generate a migration after changing the schema |
| `node scripts/make-test-data.mjs` | Write `greyfox-test-data.db`: eight weeks of test data to import |
| `npm run make:licences` | Rebuild the open-source licence list the app shows, after a dependency changes |
| `node scripts/make-icons.mjs` | Make the app icons and the header mark from the logo's cut-out |
| `node scripts/make-logo-cutout.mjs` | Cut the fox out of the original logo artwork in `docs/logo` |

`android/` and `ios/` are generated by prebuild and gitignored. Change `app.json`
instead of editing them. `npm run android` builds locally and needs the Android SDK and
JDK 17; the EAS build above needs neither.

### Shipping a fix to phones that already have the app

| What changed | How it reaches installed phones |
|---|---|
| JavaScript only: screens, logic, wording, a new migration | `npx eas-cli update --channel preview --environment preview --platform android --message "what changed"`. Phones download it in the background and run it from the next launch. |
| Anything native: a package with native code, `app.json`, `eas.json`, the library pictures | A new APK, `npx eas-cli build -p android --profile preview`, installed over the old one. |

This rule is enforced, not just advised. The runtime version is a fingerprint of the
native side, so an update only reaches APKs with exactly that native side.

- **`--platform android` is required for now.** On Android, the 1,165 exercise pictures
  ship inside the APK rather than in the update, which stays far below EAS Update's
  limit of 1,000 assets.
- **Never roll back an update that shipped a migration.** Phones that ran it have already
  changed their database. Publish a fix forward instead.

---

## Project status

| | |
|---|---|
| Tabs | 5: Today, Gym, Graphs, Cardio, Settings |
| Database | 31 tables, 18 migrations |
| Tests | 975 tests in 66 suites: the pure logic, every migration, both languages, contrast in both themes |
| Languages | English and French, complete |
| Starting library | 643 exercises, 200 foods |
| Running on | the Android emulator and a Samsung Galaxy S25 |

**Known limitations**

- **Android first.** The same code builds for iOS; it has not been run there yet.
- **GPS recording is proven on the emulator**; long locked-screen runs on a real phone
  are still being checked. So are the rest timer's locked-screen alert and the haptics,
  which are written and tested but not yet tried on a phone.
- **No cloud sync.** One phone, one database. The schema is ready for it later (UUID keys,
  `updated_at` and soft deletes everywhere), but v1 does not have it.
- **Metric only.** kg, g, m, km, min/km.
- **No heart rate.** A phone cannot read a pulse; that needs a watch.
- **Exercise and food names** from the starting library are still in English in the
  French version.

---

## Documentation

| Document | What it covers |
|---|---|
| [`docs/explanation.md`](docs/explanation.md) | **Start here.** The whole app: product, architecture, data flow, tooling. |
| [`docs/project-structure.md`](docs/project-structure.md) | Every folder and file: what it does, why it exists, what can be deleted. |
| [`docs/architecture.md`](docs/architecture.md) | The layers and the reasoning behind them. |
| [`docs/data-model.md`](docs/data-model.md) | Every table and column, and which screen needed it. |
| [`docs/db-explanation.md`](docs/db-explanation.md) | How SQLite works here: the file, the format, why not JSON. |
| [`docs/principles.md`](docs/principles.md) | The rules the code follows, and what "done" means. |
| [`docs/screens.md`](docs/screens.md) | Every screen and window by name, with its route. |
| [`docs/design-system.md`](docs/design-system.md) | Tokens, headers and visual rules. |
| [`docs/theming.md`](docs/theming.md) | The light and dark palettes and the contrast figures behind them. |
| [`docs/idea.md`](docs/idea.md) | The product: the tabs, the features, how they relate. |
| [`docs/privacy-policy.md`](docs/privacy-policy.md) | The privacy policy the app shows ([French](docs/privacy-policy.fr.md)). |

---

## Credits

- **Exercise data by RepDB ([repdb.co](https://repdb.co)).** The 643 exercises in the
  starting library, with their steps, muscles and pictures, are used under RepDB's
  free-tier licence ([`db/exercises-dataset/LICENSE-DATA.md`](db/exercises-dataset/LICENSE-DATA.md)).
  The licence asks for this credit and does not allow the dataset to be redistributed,
  which is one reason this repository is private. Exercise information is general
  guidance, not medical advice.
- **Food values:** USDA FoodData Central for 184 of the 200 starting foods; the rest are
  worked out in [`db/200-foods-nutrition.md`](db/200-foods-nutrition.md).
- **Maps:** © OpenStreetMap contributors, tiles by OpenFreeMap, map style © OpenMapTiles.
- **Open-source packages:** every one the app ships with, and its licence, is listed in
  the app under Settings → About & credits → Open-source licences.

---

## License

**Proprietary. All rights reserved.** See [`LICENSE`](LICENSE).

You are welcome to read the source if this repository has been shared with you. It is
not licensed for use, modification or redistribution. Third-party dependencies remain
under their own licences.
