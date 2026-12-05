# Contributing to ARISE

Thanks for your interest in improving ARISE! Bug reports, ideas and pull requests are all welcome.

## Getting started

```bash
git clone https://github.com/AthishVijay/Arise.git
cd Arise
npm install
npm run dev        # http://localhost:5173
```

Requires Node.js 22.12 or newer.

## Ground rules

- **Never use real health data** while developing or testing. Use a separate browser profile or a
  private window, so your own IndexedDB data is never touched. Never commit backups
  (`arise-backup-*.json`) or reports.
- **Local-first, no network.** ARISE has no accounts, analytics, remote fonts or API calls. Any
  new dependency must work fully offline.
- **XP must stay idempotent.** Every award goes through `src/services/xp.ts` with a unique key,
  and derived XP must be reconciled against the data (deleting a record revokes its XP).
- **Schema changes are versioned.** Add a new Dexie version in `src/db/db.ts`; never edit an
  existing one. Backups must keep importing (see `src/services/backup.ts`).
- **Be honest and safe.** Analysis compares users only with themselves, says "not enough data"
  rather than guessing, uses correlational wording, and never gives medical advice. Under-18
  safeguards in `src/services/assessment.ts` and `planGenerator.ts` must not be weakened.
- Keep business logic in `src/services/` (no React), and UI in `src/pages/` and `src/components/`.

## Tests

```bash
npm test           # Vitest + fake-indexeddb
npm run build      # type-check + production build
```

CI runs both on every push and pull request. Please add tests for new behaviour; animation
keyframes are validated automatically by `src/test/animation.test.ts`.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Make focused commits with clear messages.
3. Make sure tests and the build pass, and update the README / CHANGELOG for user-facing changes.
4. Open a pull request describing what changed and why. Include a screenshot for UI changes.
