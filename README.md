# GreyFox

A personal, offline mobile app for tracking daily hours across custom categories, nutrition, strength training, and cardio — rolled up into weekly, monthly, and yearly trends.

Built with React Native and Expo, for iOS and Android. **Everything you log stays on your phone.** There is no server, no account, and no login — the app owns a SQLite file on your phone, the way Obsidian owns a folder of notes.

**Download:** _not released yet_

---

## Status

The app is built and running on an Android emulator. All ten data domains read
and write SQLite; nothing is mocked.

| | |
|---|---|
| Screens | 24 |
| Database | 31 tables, 13 migrations |
| Tests | 680 tests in 36 suites, over the pure logic and the migrations |
| Persisted | 10 of 10 domains |
| Not yet done | GPS recording checked on a real phone, iOS pass, store release |

New to the codebase? **[`docs/explanation.md`](docs/explanation.md) explains
the whole thing** — what it does, how it is built, and why each tool is in it.
**[`docs/project-structure.md`](docs/project-structure.md)** goes file by file:
what each one does, why it exists, and which ones the app cannot run without.

---

## What it does

Five tabs, four data domains.

- **Today** — the write surface, for any day. Hours per category (Dev, Sleep, French, Gym…), nutrition values (kcal, protein, carbs, fat), meals built from a food library, a workout, the day's cardio, and the task list. Both the categories and the nutrition fields are fully user-defined — add, rename, or archive them any time.
- **Gym** — a personal exercise library organised by muscle group, with as many photos and videos per exercise as you want. Workout day templates ("Push Day"), set-by-set logging of reps and weight, a rest timer that keeps running across tabs, and history per exercise.
- **Graphs** — read-only trends. Hours, nutrition, gym and cardio each with their own Week / Month / Year view, goal lines, deltas against the previous period, and a tap-through to any single day.
- **Cardio** — record a walk, run or ride with the phone's GPS: time, distance, pace and route, drawn live on a map and kept afterwards. Recording carries on with the screen off and when its window is closed, comes back paused rather than lost if the app is killed, and announces each kilometre and a reached target out loud. Sessions, a week strip, per-activity history and charts; calories from a MET model per kind of activity. Pace is always derived, never stored.
- **Settings** — English or French (or follow the phone), light, dark or follow the system, colours, targets, graph visibility, templates, muscle-group order, the food and meal libraries, cardio activities, and backup.

A fresh install seeds a sensible default setup — three starter hour categories, the four standard nutrition fields, seven muscle groups, three ways of measuring an exercise, and four activities (Walking, Running, Trail running, Cycling) — so it is usable before you configure anything. It also comes with a starting library: 200 everyday foods with their values per 100 g, and 643 exercises in eleven groups, each with how to do it, the muscles it works and pictures of the movement. It sets no targets, because those are yours.

The whole app reads in **English or French** — every screen, window, alert, notification and the spoken run alerts, with numbers and dates written the way each language writes them (`82,5 kg`, `mer. 28 oct.`). It follows the phone's language until you pick one. The names a fresh install creates (Sleep, Protein, Chest, Running…) follow the language too; anything you name yourself stays as you wrote it. Exercise and food names from the starting library are still English.

---

## Tech

| Layer | Stack |
|---|---|
| Framework | Expo SDK 58 · React Native 0.88 |
| Language | TypeScript, `strict` |
| Navigation | expo-router (file-based) |
| Database | SQLite on-device (`expo-sqlite`) |
| ORM & migrations | Drizzle ORM + drizzle-kit |
| Reactivity | Drizzle `useLiveQuery` — no server-cache layer |
| Client state | Zustand (rest timer, workout in progress, exercise draft, cardio recording) |
| Location | expo-location + expo-task-manager (a foreground service, so it records with the screen off) |
| Maps | MapLibre on OpenFreeMap tiles — no API key |
| Run alerts | expo-notifications + expo-speech |
| Charts | react-native-gifted-charts, on react-native-svg |
| Animation | react-native-reanimated |
| Icons | Phosphor |
| Styling | StyleSheet + a theme token file, light and dark |
| Media | expo-image-picker → expo-file-system → expo-image / expo-video |
| Backup | SQLite `VACUUM INTO`, photos and clips packed into the same file, + expo-sharing |
| IDs | expo-crypto `randomUUID()` |
| Testing | Jest (`jest-expo`) |
| Builds | EAS Build |
| Updates | EAS Update (`expo-updates`), runtime version from a fingerprint of the native side |

**Why local-first:** the app is single-user by design, and every screen is "read and write my own data." A server would add hosting, auth, and a network dependency without adding a single feature. It also means workout logging works in a gym basement with no signal.

**Why no server-cache library:** with no network there is nothing to cache. `useLiveQuery` re-runs its query whenever the underlying table changes, so writing on one screen updates every other one with no invalidation code. A second cache beside it would be a second source of truth for the same number.

---

## Setup

**Prerequisites**

- Node 20 or newer
- A free [Expo account](https://expo.dev/signup), for the cloud build
- An Android emulator, or an Android phone with USB debugging

**Run it**

```bash
git clone https://github.com/RamyRxr/GreyFox.git
cd GreyFox
npm install
npx eas-cli build -p android --profile development   # once: builds the app in the cloud
```

Install the APK that build produces on the emulator or phone, then start the
bundler and open the app:

```bash
npx expo start --dev-client
```

Fast refresh works as normal from there. A new build is needed only when a
native module or `app.json` changes — adding a JavaScript file never needs one.

**On an iPhone, or anywhere without the development build,** Expo Go runs
the app too, minus the three things it has no native code for: the cardio
route map, notifications (run alerts and the daily reminder) and recording
with the screen off. Each of those screens says so. Install Expo Go from the
App Store, then start the bundler in Expo Go mode and scan the QR code with
the iPhone's camera (same Wi-Fi as the computer, or add `--tunnel`):

```bash
npx expo start --go
```

`--dev-client` is for the development build only: its QR code opens an app
an iPhone does not have.

`android/` and `ios/` are build output, generated by prebuild and gitignored.
Never edit them by hand; change `app.json` instead.

**Scripts**

| Command | What it does |
|---|---|
| `npx expo start --dev-client` | Start the Metro bundler for the installed development build |
| `npx expo start --go` | Start it for Expo Go — an iPhone, or a phone without the development build |
| `npm run lint` | ESLint via `expo lint` |
| `npm test` | Jest |
| `npx tsc --noEmit` | Typecheck |
| `npm run check:theme` | Fail if any file outside `src/theme/` holds a raw colour |
| `npm run check:i18n` | Fail if a translated screen still writes English into its JSX instead of reading `src/i18n` |
| `npm run make:licences` | Rebuild the open-source licences the app shows, after a dependency changes |
| `npx drizzle-kit generate` | Generate a migration after editing the schema |
| `node scripts/make-test-data.mjs` | Write `greyfox-test-data.db`: eight weeks of test data to import on a phone (Settings → Backup → Import). It replaces what the app holds |
| `node scripts/make-icons.mjs` | Redraw the app icons from the logo (see the script for its one-off install) |

`npm run android` also exists, but it builds on your own machine and needs the
Android SDK and JDK 17 installed; the EAS build above needs neither.

### Shipping a fix to phones that already have the app

Two ways, depending on what changed.

| What changed | How it reaches installed phones |
|---|---|
| JavaScript only — screens, logic, wording, a new migration | `npx eas-cli update --channel preview --environment preview --platform android --message "what changed"`. Each phone downloads it in the background the next time the app opens, and runs it from the launch after that. Nobody reinstalls anything. |
| Anything native — a package with native code, `app.json`, `eas.json`, `.gitignore`, the starting library's pictures | A new APK: `npx eas-cli build -p android --profile preview`, installed over the old one. Same package and signing key, so it updates in place and keeps the data. |

The second row is enforced, not only advised. The runtime version is a
fingerprint of the app's native side (`"policy": "fingerprint"` in
`app.json`), and an update only reaches builds with exactly that native side.
`eas update` prints the runtime version it published to; if no installed APK
has it, nothing arrives, and the answer is a new APK.

**`--platform android` is required for now.** An update may carry at most
1,000 assets. On Android the starting library's 1,165 exercise pictures ship
inside the APK (`plugins/with-library-images.js`), so an Android update is
about 30; the iOS bundle still carries them as assets and would be refused.
That changes with the iOS pass.

`preview` is the channel the shared APK listens on; store builds listen on
`production`. The app never waits for the network when it opens: with no
signal it starts on what it already has.

**Never roll back an update that shipped a migration.** The phones that ran it
have already changed their database, and older code may not understand it.
Publish a fix forward instead.

### Environment variables

**None are required.** There is no server, no account, and no connection
string, so there is nothing to configure to run the app.

The map needs no key either: its tiles come from OpenFreeMap, which asks for no
account and has no request limit. If a secret is ever added, it goes in a
gitignored `.env` or an EAS secret — never in `app.json`, never committed.

---

## Your data

The SQLite database and every photo and clip live in the app's private storage on your device. A photo you pick is copied in, so deleting it from your gallery later leaves the app's copy, and removing it in the app never touches your gallery.

- **Backup:** Settings → Backup → Export writes a consistent copy of the database, with every photo and clip packed inside it, and hands that one file to the share sheet — save it to Google Drive, iCloud Drive, or anywhere else. The screen shows when you last exported. The file is an ordinary SQLite database, readable in any viewer such as DB Browser for SQLite, and every row that points at something carries its name beside the id — `Dev · 3 h`, `Oats · 80 g`, `Bench press · 8 × 60 kg`.
- **Restore / move phones:** Import picks a file, opens it read-only to confirm it really is a GreyFox backup, tells you how many entries, meals, workouts, sessions and photos are in it, and only then replaces the live database. If anything fails part-way, the old database is put back. **The app then restarts itself** on the restored data — every open screen was holding queries against a file that has just been swapped.
- **Delete all data** (Settings → Backup & restore) erases everything the app holds on the phone — every entry, photo and clip, and the photo and map caches — and the app starts again as a fresh install. It says when your last export was and offers one first.
- **Uninstalling the app deletes everything.** Export first.

**Permissions.** Location is asked for the first time you record, and only "while using the app" — recording with the screen off runs as a foreground service with a visible notification, so it never needs "Allow all the time" — the app does not even declare that permission, so the phone never offers it. Notifications are asked at the same moment, for the run alerts; refuse them and the alerts still show and speak inside the app. They are also asked when you switch on the daily log reminder in Settings → General — and only then.

There is no cloud copy. Nothing you log is uploaded anywhere, by anyone, ever — which is the point, and also why the export matters. Android's automatic backup is switched off (`allowBackup: false`), so the app's data is not copied to a Google account either.

The app goes online for two things, and neither carries anything you have logged. When it opens, it asks Expo's update server whether a newer version of its own code exists (see "Shipping a fix" above). And when a route is drawn on a map, it downloads the map tiles for that area from OpenFreeMap — which, like any map server, can therefore see roughly which area you are looking at.

---

## Documentation

| Document | What it covers |
|---|---|
| [`docs/explanation.md`](docs/explanation.md) | **Start here.** The whole app: product, architecture, data flow, tooling. |
| [`docs/project-structure.md`](docs/project-structure.md) | Every folder and file, what it does and why it exists, and what can be deleted. |
| [`docs/architecture.md`](docs/architecture.md) | The layers, and the reasoning behind them. |
| [`docs/data-model.md`](docs/data-model.md) | Every table and column, and which screen demanded it. |
| [`docs/db-explanation.md`](docs/db-explanation.md) | How SQLite actually works here — the file, the format, why not JSON. |
| [`docs/principles.md`](docs/principles.md) | The rules the code follows: the five traps, what the tests must cover, what "done" means. |
| [`docs/screens.md`](docs/screens.md) | Every screen and window by name, with its route. |
| [`docs/design-system.md`](docs/design-system.md) | Tokens, headers, and the visual rules. |
| [`docs/theming.md`](docs/theming.md) | The light and dark palettes, the data colours, and the contrast figures behind them. |
| [`docs/idea.md`](docs/idea.md) | The product: the tabs, the features, and how they relate. |
| [`docs/privacy-policy.md`](docs/privacy-policy.md) | The privacy policy — the same file the app shows in Settings. [`docs/privacy-policy.fr.md`](docs/privacy-policy.fr.md) is its French translation, shown when the app is in French. |

---

## Known limitations

- **GPS recording has not been proven on a phone yet.** It works on the emulator. Whether Samsung keeps the recording alive through a long locked-screen run, and how the accuracy filter copes with real drift, can only be settled by a real walk.
- **Android only, so far.** The same code builds for iOS; it has not been run there yet.
- **No cloud sync.** One phone, one database. The schema is built so sync *could* be added later without a rewrite — UUID keys, `updated_at` and soft deletes on every table — but v1 does not have it.
- **Metric only.** Kilograms, grams, metres, kilometres, min/km. No imperial units.
- **No heart rate.** A phone cannot read your pulse; that needs a watch.
- **iOS requires an Apple Developer account** ($99/year) for any install that lasts longer than 7 days. Android has no such restriction.

Screenshots and a demo video land with the first release build.

---

## Credits

- **Exercise data by RepDB ([repdb.co](https://repdb.co)).** The 643 exercises in the starting library, with their steps, muscles and pictures, used under RepDB's free-tier licence ([`db/exercises-dataset/LICENSE-DATA.md`](db/exercises-dataset/LICENSE-DATA.md)), which asks for this credit and does not allow the dataset to be redistributed — one reason this repository is private. Exercise information is for general guidance, not medical advice.
- **Food values:** USDA FoodData Central for 184 of the 200 starting foods; the rest are worked out in [`db/200-foods-nutrition.md`](db/200-foods-nutrition.md).
- **Maps:** © OpenStreetMap contributors, tiles by OpenFreeMap, map style © OpenMapTiles.
- **Open-source packages:** the app lists every one it ships with, and its licence, under Settings → About → Open-source licences.

The app shows the same credits under **Settings → About**, and its privacy policy — [`docs/privacy-policy.md`](docs/privacy-policy.md), or its French translation [`docs/privacy-policy.fr.md`](docs/privacy-policy.fr.md) — under **Settings → Privacy policy**.

---

## License

**Proprietary — all rights reserved.** See [`LICENSE`](LICENSE).

The source is readable by anyone this repository is shared with, and you are
welcome to read it. It is not licensed for use, modification or
redistribution. Third-party dependencies remain under their own licenses.
