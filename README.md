# Project Arise

A local-first, desktop-first fitness tracker with a Solo Leveling–inspired "Hunter System" interface.

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS 4 · Framer Motion · Lucide · Recharts · Dexie (IndexedDB)

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # service/unit tests (Vitest + fake-indexeddb)
npm run build      # typecheck + production build
```

All data stays in the browser's IndexedDB. There are no accounts, cloud services or paid APIs. Use **Settings → Export** to back up your data.

## Architecture

```
src/
  types.ts              Domain types
  db/                   Dexie schema (versioned) + idempotent seeding
  data/                 Exercise database (40+ movements), default plan, labels
  services/             Business logic, no React
    xp.ts               The single XP service: rules, level curve, idempotent awards
    progress.ts         Daily quests, weekly missions, achievements, syncProgress()
    schedule.ts         Day resolution (A/B alternation), day status, tracking start
    stats.ts            Pure monthly analytics
    records.ts          PRs, e1RM (Epley), volume
    workout.ts          Sessions, templates, schedule editing, volume guard
    hydration.ts        Validated water logging and safety limits
    journal.ts          Activities (walking, cycling, recreation…), rest check-ins, notes — all editable
    assessment.ts       Onboarding answers (every field optional), under-18 detection
    planGenerator.ts    Pure: assessment → weekly schedule + templates + rationale (facts vs recommendations)
    proposals.ts        Initial plan + monthly evaluation proposals; nothing applies without approval
    analysis.ts         Five independent dimensions vs the user's own baseline
    sleep.ts            Sleep logging (one per morning), stats, sleep-vs-training comparison
    report.ts           Monthly Hunter Report (pure) + Markdown export
    notifications.ts    Persisted System notifications with fixed headlines
    supplements.ts      Personal supplement notes (education content in data/supplementEducation.ts)
    backup.ts           JSON export / validate / import / reset / delete everything
  hooks/                Live Dexie queries (useLiveQuery)
  components/ui/        Design-system primitives (Panel, Button, Progress, Modal…)
  components/workout/   Quest list, week strip, pickers, achievement icons
  components/tutorial/  TutorialPlayer (SVG movement player + instructions), AnimatedFigure, MuscleMap
  lib/kinematics.ts     2D two-bone IK skeleton; lib/timeline.ts keyframe sampling
  data/animations.ts    Keyframed movement library (36 exercises)
  pages/                One file per route (hash router in lib/router.ts)
```

### XP integrity
- Every award has a unique `key` (unique index), e.g. `workout:2026-12-05` or `quest:2026-12-05:hydrate`, so duplicates are impossible.
- Daily and weekly XP is **reconciled** against the data. Deleting a session or water entry revokes the XP it earned. Achievements are permanent.
- Workout XP counts once per day and caps at 8 exercises. Weekly missions cap at the planned session count. Rest-day check-ins earn XP, and missing a rest day is never penalised.
- Days before you started tracking are neutral and never count as "missed".

### Tutorial animations
Each animated exercise is a list of keyframes. Every keyframe has a stage name, a cue, a pose and hold/move timings. A pose is described by joint targets, and a two-bone IK solver (`lib/kinematics.ts`) turns those targets into a side-view skeleton, which `AnimatedFigure` renders as SVG with equipment props.

The player supports play/pause, replay, 1×/0.5×/0.25× speed, a start-position ghost, a scrubbable timeline and stage tabs. It starts paused when reduced motion is on.

Tests check that every keyframe is reachable (no clamped IK), stays above the floor and loops cleanly. Movements that are not side-view friendly (frontal or rotational) show an honest written tutorial instead of a misleading animation.

### Personalisation & analysis
- **Onboarding** (`#/assessment`): an 8-step assessment.
  - Each step explains why it asks. Answers autosave and can be resumed; you can skip any step, or skip setup entirely.
  - Under-18 users get safeguards: at most 3 sessions per week, no barbell back squat, and no weight-loss, body-composition, calorie or supplement guidance.
- **Plan generation**: the generated plan opens in **Plan review** (`#/plan/<id>`).
  - Rationale is split into *What you told us* (facts you entered) and *What ARISE recommends*.
  - You can edit days, exercises, sets and reps; the plan only applies when you approve it.
- **Monthly evaluation**: created once per month on the first visit, based on the previous month's records.
  - Suggestions include maintaining difficulty, adding recovery, reducing volume, replacing disliked or frequently skipped exercises, and improving consistency. Each one can be toggled.
  - Volume increases are opt-in only and never offered to minors. Difficulty never rises just because a month has passed.
- **Insights** (`#/insights`): progression, consistency, recovery, general activity and wellness habits.
  - Each dimension compares a current window with the user's own previous window, says what it is based on, and reports "not enough data" rather than guessing.
  - There is no score and no comparison with other people.
- **Sleep & Recovery** (`#/sleep`): weekly and monthly charts, plus a sleep-vs-training comparison.
  - The comparison needs at least 3 paired sessions in each group.
  - It uses correlational wording only and never claims causation or diagnosis.
- **Monthly Hunter Report** (`#/report/<YYYY-MM>`): charts, a print stylesheet (Print / PDF) and a Markdown download.

### Privacy
- No network requests carry user data: no accounts, analytics or remote fonts.
- **Settings** offers export/import (backup format v2; v1 backups still import), deletion of health answers, reset, and complete deletion. Complete deletion drops the IndexedDB database and clears `arise*` localStorage keys.
