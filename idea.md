# Project Brief: Personal Life Tracker App

Use this as context for the project we're about to build. This describes the full product idea — tabs, features, and data relationships. No UI/wireframe details here, just what the app does and how its pieces relate.

---

## Overview

A personal, single-user mobile-first app for tracking daily hours across custom life categories (Dev, Design, Gym, French, English, Drawing, Gaming, Sleep, etc.), nutrition (kcal, protein, carbs, fat), gym/strength workouts, and cardio activities (running, walking, and custom types). Everything is logged daily and rolled up into weekly/monthly/yearly stats.

> **Note:** this file is the source of truth for *what the app does*. The stack was later
> changed to a native, local-first app — see [`README.md`](README.md) and [`docs/architecture.md`](docs/architecture.md), which override this
> file on anything technical.

**Stack:** React Native + Expo + TypeScript, with on-device SQLite (Drizzle ORM). No server, no accounts — all data lives on the phone.

**Navigation:** 5 bottom tabs — **Today, Gym, Home, Cardio, Settings**.

---

## 1. Today — daily logging hub

The main screen for logging the current day. Three independent data groups live here:

- **Hours tracking**: user-defined categories (Dev, Sleep, French, Design, etc.), each logged as a number of hours for today. Categories are fully custom — user can add, rename, or delete them at any time. This is the same category set that powers the Home tab's hour graphs.
- **Nutrition tracking**: user-defined nutrition fields (Kcal, Protein, Carbs, Fat, or others the user adds), logged as numeric values for today. Kept as a separate data domain from hours — different units/scale, not part of the same category system.
- **Quick access to Gym/Cardio**: shortcuts into today's gym session and today's cardio session (see sections 2 and 4). Today doesn't duplicate gym/cardio logging UI — it just links into those tabs' "today" context.

Both hours and nutrition entries need to support: add new field, delete a field, edit/save values — the user's category/field list isn't fixed, it evolves over time.

## 2. Gym — strength training

- Exercises are organized under fixed muscle-group categories: Chest, Back, Biceps, Triceps, Shoulders, Forearms, Legs.
- Each exercise has: name, category, description, and media (image and/or video), all user-added — this becomes the user's personal exercise library.
- Logging a workout means picking exercises for the day and recording sets, where each set has reps + weight.
- **Workout Day Templates**: users can group a set of exercises into a named template (e.g. "Push Day") so they don't have to re-pick exercises each time — templates get selected from Today's Gym shortcut.
- Historical data per exercise (past sets/weights) should be retrievable to show progress over time.

## 3. Home — stats and trends

- Aggregates the **hours categories** from Today into line-graph trends, viewable by Week (grouped by 7-day windows), Month (daily, 1-30), or Year (monthly averages, 1-12).
- Each category has its own color, consistent across the whole app (assigned in Settings).
- A day can be drilled into to see that specific day's hour breakdown across all categories (a single day's total split by category).
- Nutrition stats are tracked and displayed separately from hours (different unit/scale) — still part of Home, but not mixed into the same hours graph.
- Categories can be goal-targeted (target hours/day or week) — actual vs goal should be comparable in the stats.
- Users can choose which categories appear in the Home stats (some categories might be excluded from the graph even if logged elsewhere).

## 4. Cardio — cardio activity logging

- Default activity types: Walking, Running. Users can add custom types (Jump Rope, Cycling, Swimming, etc.) — fully extensible, similar pattern to Today's hours categories.
- Each cardio session logs: duration, distance, and derived pace. Calories burned optionally.
- Each cardio type keeps its own session history.
- Optional per-type weekly goals (distance or session count).

## 5. Settings — configuration

Organized into 4 groups:

- **General**: language, theme, unit preferences, start-of-week, notifications/reminders, data export/backup.
- **Gym settings**: manage Workout Day Templates (create/edit/delete, built from the exercise library), default weight unit (kg/lb), default rest timer, manage/reorder muscle-group categories.
- **Cardio settings**: manage custom cardio types (rename/reorder/delete), distance unit, pace format, per-type goals.
- **Home settings**: toggle which hours categories show on the graph, assign colors per category, set target hours per category (used as goal reference on graphs), default graph view (Week/Month/Year), start-of-week.

---

## Core data relationships to keep in mind

- **Hours categories** (Today) → feed → **Home hour graphs**, and are configured in **Home settings** (visibility, color, goals).
- **Nutrition fields** (Today) → feed → **Home nutrition stats**, tracked separately from hours.
- **Exercise library** (Gym) → grouped into → **Workout Day Templates** (Gym settings) → selected from → **Today's Gym shortcut**.
- **Cardio types** (Cardio tab, extensible) → managed in → **Cardio settings**.
- All "categories"/"types" across the app (hours categories, nutrition fields, cardio types) follow the same underlying pattern: user-definable, addable, deletable, editable — not hardcoded lists (except Gym's 7 muscle groups, which are fixed).

---

## Explicitly out of scope for now

- No social/multi-user features — single user only.
- No GPS/route mapping for cardio (may be considered later).
- No AI/recommendation features — this is a manual logging and stats tool.