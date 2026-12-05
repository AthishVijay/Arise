<div align="center">

<img src="scripts/arise-icon.svg" alt="ARISE logo" width="88" height="88">

# ARISE

**Train. Recover. Level up.**

A local-first fitness tracker with a game-inspired "Hunter System" interface: plan your week,
log workouts, learn proper technique from animated tutorials and earn XP for showing up.
Your data never leaves your device.

[![CI](https://github.com/AthishVijay/Arise/actions/workflows/ci.yml/badge.svg)](https://github.com/AthishVijay/Arise/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-3b82f6.svg)](LICENSE)
![React](https://img.shields.io/badge/React-19-61dafb.svg?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff.svg?logo=vite&logoColor=white)
![Storage](https://img.shields.io/badge/storage-IndexedDB%20(local)-informational.svg)

<img src="docs/screenshots/dashboard.png" alt="ARISE dashboard" width="860">

</div>

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Install as a desktop app (Omarchy)](#install-as-a-desktop-app-omarchy)
- [Your data](#your-data)
- [How it works](#how-it-works)
- [Development](#development)
- [Contributing](#contributing)
- [Disclaimer](#disclaimer)
- [License](#license)

## Features

| | |
|---|---|
| **Dashboard** | Hunter level and XP, daily quests, weekly missions, hydration, today's scheduled activity and the week at a glance. |
| **Workout planner** | Editable weekly schedule with A/B alternation, reusable workout templates, sets, reps and rest. |
| **Exercise library** | 42 movements with written technique, breathing and setup cues; 36 have animated side-view tutorials you can slow down, scrub and step through. |
| **Sessions & records** | Log sets as you train, with personal records, estimated 1RM (Epley) and volume tracking. |
| **Daily log** | Walking, cycling, sport and other activities, rest-day check-ins and reflections, all editable. |
| **Vitals** | Hydration with sensible safety limits, plus sleep logging with weekly and monthly trends. |
| **Personal plan** | An optional 8-step assessment generates a plan you review, edit and approve. Nothing changes without your say-so. |
| **Insights & reports** | Five dimensions compared only with your own past, monthly evaluation proposals, statistics and a printable Monthly Hunter Report. |
| **Achievements** | An idempotent XP system: no double-counting, deleted records revoke their XP, and rest days are never punished. |
| **Privacy** | No accounts, no analytics, no remote fonts, no network requests with your data. Export, import or delete everything at any time. |

## Screenshots

| Workout planner | Animated tutorial |
|---|---|
| <img src="docs/screenshots/planner.png" alt="Workout planner"> | <img src="docs/screenshots/tutorial.png" alt="Animated exercise tutorial"> |
| **Exercise library** | **Hunter assessment** |
| <img src="docs/screenshots/library.png" alt="Exercise library"> | <img src="docs/screenshots/onboarding.png" alt="Onboarding assessment"> |

<sub>Screenshots show a fresh install with default data.</sub>

## Quick start

**Requirements:** Node.js 22.12+ and a modern browser (Chromium, Firefox or Safari).

```bash
git clone https://github.com/AthishVijay/Arise.git
cd Arise
npm install
npm run dev        # → http://localhost:5173
```

On first launch ARISE offers a short assessment to tailor your plan. Every question is optional,
and you can skip setup entirely and start from the beginner-friendly default week.

To build a static production bundle (in `dist/`) that can be served from any static host:

```bash
npm run build
npm run preview    # serve the production build locally
```

## Install as a desktop app (Omarchy)

On [Omarchy](https://omarchy.org) (Arch Linux + Hyprland) you can install ARISE as a launcher app:

```bash
./scripts/install-omarchy.sh
```

The script builds the app, copies it to `~/.local/share/arise/app`, serves it on
`http://127.0.0.1:4747` (bound to localhost only) through a systemd **user** service, and adds an
**ARISE** entry to the app launcher (<kbd>Super</kbd> + <kbd>Space</kbd>). No `sudo` needed.
Re-run it after pulling updates; your data is kept.

It needs `npm`, `python3`, `rsvg-convert` (librsvg) and `omarchy-webapp-install`.

## Your data

All data lives in your browser's **IndexedDB** for the origin you open ARISE on (for example
`http://localhost:5173` or `http://127.0.0.1:4747`). Different browsers, profiles or ports keep
separate data.

**Settings** lets you:

- **Export** a complete JSON backup (`arise-backup-YYYY-MM-DD.json`) and **import** it again
  (backup format v2; v1 backups still import).
- **Delete health answers** from the assessment without losing training history.
- **Reset** to defaults, or **delete everything**: this drops the database and clears all
  `arise*` local storage keys.

> [!TIP]
> Clearing your browser's site data also deletes ARISE data. Export a backup regularly.

## How it works

### XP integrity

- Every award has a unique key (e.g. `workout:2026-12-05`, `quest:2026-12-05:hydrate`) enforced
  by a unique index, so duplicates are impossible.
- Daily and weekly XP is **reconciled** against the data: deleting a session or water entry
  revokes the XP it earned. Achievements are permanent.
- Workout XP counts once per day and caps at 8 exercises. Weekly missions cap at the planned
  session count. Rest-day check-ins earn XP, and missing a rest day is never penalised.
- Days before you started tracking are neutral and never count as "missed".

### Animated tutorials

Each animated exercise is a list of keyframes, each with a stage name, a coaching cue, a pose and
hold/move timings. Poses are joint targets; a two-bone IK solver (`src/lib/kinematics.ts`) turns
them into a side-view skeleton that `AnimatedFigure` renders as SVG with equipment props.

The player supports play/pause, replay, 1× / 0.5× / 0.25× speed, a start-position ghost, a
scrubbable timeline and stage tabs, and starts paused when *reduced motion* is enabled. Tests
verify that every keyframe is reachable (no clamped IK), stays above the floor and loops cleanly.
Movements that don't read well from the side get an honest written tutorial instead of a
misleading animation.

### Personalisation & analysis

- **Assessment** (`#/assessment`): eight steps, each explaining why it asks. Answers autosave and
  can be resumed. Under-18 users get safeguards: at most 3 sessions per week, no barbell back
  squat, and no weight-loss, body-composition, calorie or supplement guidance.
- **Plan review** (`#/plan/<id>`): the rationale is split into *What you told us* and
  *What ARISE recommends*. Edit days, exercises, sets and reps; the plan applies only on approval.
- **Monthly evaluation**: created once a month from the previous month's records, suggesting
  things like adding recovery, reducing volume or swapping skipped exercises. Each suggestion can
  be toggled. Volume increases are opt-in only and never offered to minors.
- **Insights** (`#/insights`): progression, consistency, recovery, general activity and wellness
  habits, each comparing your current window with your own previous one and reporting
  "not enough data" rather than guessing. No scores, no comparisons with other people.
- **Sleep & recovery** (`#/sleep`): includes a sleep-vs-training comparison that needs at least
  3 paired sessions per group and uses correlational wording only.
- **Monthly Hunter Report** (`#/report/<YYYY-MM>`): charts, a print stylesheet (Print / PDF) and
  a Markdown download.

## Development

```bash
npm install
npm run dev          # dev server with HMR
npm test             # Vitest unit/service tests (fake-indexeddb)
npm run typecheck    # TypeScript only
npm run build        # type-check + production build
```

### Project structure

```
src/
├── types.ts              # domain types
├── db/                   # Dexie schema (versioned) + idempotent seeding
├── data/                 # exercise database, animations, default plan, labels
├── services/             # business logic, no React
│   ├── xp.ts             #   XP rules, level curve, idempotent awards
│   ├── progress.ts       #   daily quests, weekly missions, achievements
│   ├── schedule.ts       #   day resolution (A/B alternation), day status
│   ├── workout.ts        #   sessions, templates, schedule editing, volume guard
│   ├── records.ts        #   PRs, e1RM (Epley), volume
│   ├── planGenerator.ts  #   assessment → weekly plan + rationale (pure)
│   ├── proposals.ts      #   initial plan + monthly evaluation proposals
│   ├── analysis.ts       #   five dimensions vs your own baseline
│   ├── report.ts         #   Monthly Hunter Report + Markdown export
│   ├── backup.ts         #   export / validate / import / reset / delete
│   └── …                 #   hydration, sleep, journal, stats, notifications
├── hooks/                # live Dexie queries (useLiveQuery)
├── lib/                  # hash router, dates, units, IK kinematics, timelines
├── components/           # UI primitives, layout, workout, tutorial, analysis
├── pages/                # one file per route
└── test/                 # services, intelligence and animation tests
scripts/                  # Omarchy installer and app icon
```

### Tech stack

- **React 19** + **TypeScript** (strict), bundled with **Vite**
- **Tailwind CSS 4**, **Framer Motion** and **Lucide** icons; self-hosted variable fonts
- **Recharts** for charts and custom SVG for tutorial animations
- **Dexie** (IndexedDB) for storage, with versioned schema migrations
- **Vitest** + **fake-indexeddb** for tests, run in CI on Node 22, 24 and 26

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) first. In short: never
develop against real health data, keep XP idempotent, stay offline and add tests. Security issues
should be reported privately; see [SECURITY.md](SECURITY.md).

## Disclaimer

ARISE is a personal training log, not medical advice. Its plans and insights are general
guidance. Talk to a qualified professional before starting a new exercise programme, especially
if you have an injury or health condition.

## License

Released under the [MIT License](LICENSE).
