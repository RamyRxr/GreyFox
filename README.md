# Track-App

A personal, mobile-first life tracker — daily hours across custom categories, nutrition, strength training, and cardio, rolled up into weekly, monthly, and yearly trends.

**Live demo:** _not deployed yet_

> ⚠️ Early development. Nothing is built yet beyond project setup and planning.
> Full scope lives in [`idea.md`](idea.md); architecture and build order in [`docs/principles.md`](docs/principles.md).

---

## What it does

Five tabs, four data domains.

- **Today** — log the current day: hours per category (Dev, Sleep, French, Gym…) and nutrition values (kcal, protein, carbs, fat). Both lists are fully user-defined — add, rename, or remove them any time.
- **Gym** — a personal exercise library organized by muscle group, workout day templates ("Push Day"), and set-by-set logging of reps and weight, with history per exercise.
- **Home** — line graphs of hours by Week, Month, or Year, each category in its own color, with goal lines and a per-day breakdown. Nutrition is tracked here too, separately from hours.
- **Cardio** — walking, running, and any custom activity type, logging duration and distance with derived pace.
- **Settings** — colors, goals, which categories appear on the graph, units, templates, and reminders.

Single user. No accounts to manage, no sharing, no feed.

---

## Tech

| Layer | Stack |
|---|---|
| Frontend | React, TypeScript, Vite |
| Charts | Recharts |
| Backend | NestJS, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |

---

## Setup

_Setup instructions will land here once the app is scaffolded._

### Environment variables

| Variable | What it's for |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signs the session token for the single login |
| `PORT` | Port the API listens on |

Copy these into a local `.env`, which is gitignored. Nothing secret is committed to this repo.

---

## Known limitations

- **Requires a connection.** Logging a workout in a gym with no signal won't work — offline support is out of scope for v1.
- **No GPS or route mapping** for cardio; distance and duration are entered manually.

---

## License

MIT
