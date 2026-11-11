# GreyFox — the product

What the app does: its tabs, its features, and how its pieces relate. No
screens or code here — [`screens.md`](screens.md) has every screen, and
[`explanation.md`](explanation.md) how it is built.

This began as the brief the app was built from, before any code. It has been
brought up to date with what the app became (2026-10-14); where the original
idea was changed on the way, the change is said rather than silently
rewritten.

---

## Overview

A personal, single-user mobile app for tracking a day: **the hours** spent
across your own categories (Dev, Sleep, French, Gym…), **what you ate** (kcal,
protein, carbs, fat and anything else you track), **strength training**, and
**cardio** — rolled up into day, week, month and year trends.

It is a native app for Android and iOS (Expo and React Native), and it is
**local-first**: everything lives in one SQLite database on the phone. No
server, no account, no login. It works with no signal, and the data is yours.
Android first; iOS comes once the Apple developer fee is worth paying.

**Navigation:** five bottom tabs — **Today, Gym, Graphs, Cardio, Settings**.
(Graphs was called Home until 2026-09-21.)

**Units:** metric only — kilograms, kilometres, metres, minutes. The original
brief had a kg/lb choice; it went, because nobody using the app needs pounds
and every stored value is canonical anyway, so a toggle could come back later
without touching data.

---

## 1. Today — the write surface

Where everything about a day is logged, for **any** day: the date stepper and
the week strip move to past days (to fill a gap) and future ones (to prepare).

- **Streak and week.** The streak — consecutive days with anything logged —
  and a strip of the week's days, each showing whether it was logged.
- **Plan.** The day's to-dos, as a simple list or sorted into a focus matrix
  (urgent / important).
- **Hours.** Your categories, each a number of hours for the day, with an
  optional daily target. Categories are yours: add, rename, recolour, archive.
- **Nutrition.** Your values (Kcal, Protein…), logged directly or through
  **meals** built from **foods** stored per 100 g. Saved meals are recipes you
  log in one tap.
- **Body.** Your weight on the day (and your height), which the gym volume and
  the cardio calories use.
- **Training.** Today's workout and today's cardio, one tap away — the logging
  for both happens under Today, even though the exercises and activities they
  refer to live in the Gym and Cardio tabs.

## 2. Gym — the library and the record

- **The exercise library.** Exercises filed under muscle groups. A fresh
  install starts with **643 exercises in eleven groups** — Chest, Back, Biceps,
  Triceps, Shoulders, Forearms, Legs, Core, Full body, Stretching, Cardio —
  each with how to do it, its equipment, the muscles it works (drawn on a body
  map) and pictures of the movement. Groups and exercises are yours to add,
  rename, reorder and archive.
- **Your own media.** Any number of photos and videos per exercise, and links.
- **Measurement.** How an exercise is weighed: by the weight lifted, by
  bodyweight, or bodyweight plus added weight — so volume means something.
- **Workout templates.** A named list of exercises ("Push Day"), with a
  description, a planned length and its own rest time. Start today's workout
  from one, or pick exercises as you go.
- **Logging.** In today's workout: sets of reps × weight, a set can hold drop
  parts, a note per exercise, a short tick as each set is logged, and a rest
  timer that keeps counting across tabs and with the screen locked, and rings
  and vibrates when the rest is over.
- **History.** Every session, every exercise's sets by day, personal bests
  (always worked out, never stored). A finished session can be corrected — a
  weight, a set — or deleted, with Undo; the records and graphs follow.

## 3. Graphs — read-only trends

- **Every domain on one page** — hours, nutrition, gym, cardio and body
  weight — each section with its own period: day, week, month or year.
- Each hours category and nutrition value has **its own colour**, the same
  everywhere in the app, and can show its **target as a dashed line**.
- Tap a point to open that day across all four domains.
- Settings chooses what is drawn.

## 4. Cardio — recorded runs, walks and rides

- **Activities.** Walking, Running, Trail running and Cycling to start with;
  add your own. Each has a *kind*, which decides how its calories are worked
  out.
- **Recording.** Start from Today: pick an activity and a target (calories,
  distance, duration, or none). The phone records the route by GPS — with the
  screen off — draws it live on a map, and shows distance, time, speed and
  calories. Alerts at each kilometre and at the target, shown and spoken. A
  run the phone kills comes back paused, not lost.
- **The record.** Each session keeps its route, its figures, and charts of
  speed, time per km and calories. The Cardio tab shows the week, each
  activity's history, and every session.
- **By hand, and corrections.** A session the phone did not record — a
  treadmill, a run you forgot — can be typed in. A finished run can be
  corrected or deleted, and the totals, records and graphs follow.
- **Weekly goals** per activity, by distance or number of sessions.

## 5. Settings

- **App:** General (theme — dark, light or system — language, week start,
  default graph period, a daily reminder to log), Backup & restore (export,
  import, spreadsheets as CSV, delete everything), About & credits, Privacy
  policy.
- **Domains:** Hours (categories), Nutrition (the values), Foods & Meals,
  Graphs (what is drawn), Gym (templates, rest timer, muscle groups), Cardio
  (activities and goals).

---

## How the pieces relate

- **Hours categories** (Today) → feed → **Graphs**, configured in Settings →
  Hours (colour, visibility, target).
- **Nutrition values** (Today) → feed → **Graphs**, separately from hours;
  **foods** carry values per 100 g, **meals** are foods at a weight, **saved
  meals** are reusable recipes.
- **Exercise library** (Gym) → grouped into → **templates** → used to start →
  **today's workout** (Today) → finished into → **history** (Gym) and Graphs.
- **Activities** (Cardio) → recorded as → **sessions** (Today) → shown in →
  the Cardio tab and Graphs.
- Every list the app lets you shape — categories, values, foods, groups,
  exercises, activities — follows the same pattern: add, rename, reorder,
  archive. Archiving hides a thing from Today and the pickers while every past
  chart keeps it. (The original brief fixed the seven muscle groups; they are
  only the starting seven now.)

---

## Out of scope

- **Heart rate.** A phone cannot read a pulse; that needs a watch.
- **Accounts, cloud sync, sharing.** Single user, one phone. (The database is
  built so sync could be added later without a rewrite.)
- **AI or recommendations.** A logging and trends tool.

The original brief also ruled out GPS route mapping. It came in
(2026-09-23), because cardio was not finished without it.
