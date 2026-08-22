# GreyFox

A personal, offline mobile app for tracking daily hours across custom categories, nutrition, strength training, and cardio — rolled up into weekly, monthly, and yearly trends.

Built with React Native and Expo, for iOS and Android. **All data stays on the device.** There is no server, no account, and no login — the app owns a SQLite file on your phone, the way Obsidian owns a folder of notes.

**Download:** _not released yet_

> ⚠️ Early development. Nothing is built yet beyond project setup and planning.
> Product scope lives in [`idea.md`](idea.md); the database schema in [`docs/data-model.md`](docs/data-model.md); app architecture in [`docs/architecture.md`](docs/architecture.md); build order and conventions in [`docs/principles.md`](docs/principles.md).

---

## What it does

Five tabs, four data domains.

- **Today** — log the current day: hours per category (Dev, Sleep, French, Gym…) and nutrition values (kcal, protein, carbs, fat). Both lists are fully user-defined — add, rename, or archive them any time.
- **Gym** — a personal exercise library organized by muscle group, with as many photos and videos per exercise as you want. Workout day templates ("Push Day") and set-by-set logging of reps and weight, with history per exercise.
- **Home** — line graphs of hours by Week, Month, or Year, each category in its own color, with goal lines and a per-day breakdown. Nutrition is tracked here too, separately from hours.
- **Cardio** — walking, running, and any custom activity type. Start a session and the phone tracks time, distance, speed and route by GPS, drawing the route on a map as you go and keeping it afterward. Pace is derived, never stored.
- **Settings** — colors, goals, which categories appear on the graph, templates, and backup export/import.

A fresh install seeds a sensible default setup — starter hour categories, the four standard nutrition fields, and Walking/Running — so it's usable before you configure anything.

---

## Tech

| Layer | Stack |
|---|---|
| Framework | React Native via Expo |
| Language | TypeScript |
| Navigation | expo-router |
| Database | SQLite on-device (`expo-sqlite`) |
| ORM & migrations | Drizzle ORM |
| Charts | react-native-gifted-charts |
| Location & maps | expo-location, react-native-maps |
| Icons | Phosphor |
| Styling | StyleSheet + a theme token file |
| Media | expo-image-picker, expo-file-system, expo-image, expo-video |
| Testing | Jest (`jest-expo`) + React Native Testing Library |
| Builds | EAS Build |

**Why local-first:** the app is single-user by design, and every screen is "read and write my own data." A server would add hosting, auth, and a network dependency without adding a single feature. It also means workout logging works in a gym basement with no signal.

---

## Setup

_Setup instructions will land here once the app is scaffolded._

### Environment variables

There is no server, no account, and no connection string. The one secret the project needs is a **Google Maps Android API key**, used to render the cardio route map:

```
EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_KEY=
```

It is injected at build time from a local `.env` (gitignored) or an EAS secret — never typed into `app.json`, never committed. Restrict the key by package name and SHA-1 fingerprint in Google Cloud so that a leaked copy is not usable anywhere else.

---

## Your data

The SQLite database and all exercise media live in the app's private storage on your device.

- **Backup:** Settings → Export writes a zip of the database and media, then hands it to the share sheet — save it to iCloud Drive, Google Drive, or anywhere else.
- **Restore / move phones:** Settings → Import reads that zip back in.
- **Uninstalling the app deletes everything.** Export first.

There is no cloud copy. Nothing is uploaded anywhere, by anyone, ever — which is the point, and also why the export matters.

---

## Known limitations

- **No cloud sync.** One phone, one database. The schema is built so sync *could* be added later without a rewrite, but v1 doesn't have it.
- **Metric only.** Kilograms, grams, metres, kilometres, min/km. No imperial units.
- **No heart rate.** Cardio tracking uses the phone alone, and a phone cannot read your pulse — so there is no BPM anywhere. That needs a watch.
- **iOS requires an Apple Developer account** ($99/year) for any install that lasts longer than 7 days. Android has no such restriction.

---

## License

MIT
