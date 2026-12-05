import { db } from './db';
import { EXERCISES } from '../data/exercises';
import { DEFAULT_PROFILE, DEFAULT_SCHEDULE, DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from '../data/defaults';

/** Idempotent first-run seeding. Never overwrites user data. */
export async function ensureSeeded(): Promise<void> {
  await db.transaction('rw', [db.profile, db.settings, db.exercises, db.templates, db.schedule], async () => {
    if (!(await db.profile.get('me'))) await db.profile.put({ ...DEFAULT_PROFILE, createdAt: Date.now() });
    const settings = await db.settings.get('app');
    if (!settings) await db.settings.put(DEFAULT_SETTINGS);
    else await db.settings.put({ ...DEFAULT_SETTINGS, ...settings }); // fill new fields
    // Add any seed exercises missing (keeps user edits and custom ones)
    const existing = new Set(await db.exercises.toCollection().primaryKeys());
    const missing = EXERCISES.filter((e) => !existing.has(e.id));
    if (missing.length) await db.exercises.bulkPut(missing);
    if ((await db.templates.count()) === 0) await db.templates.bulkPut(DEFAULT_TEMPLATES);
    if ((await db.schedule.count()) === 0) await db.schedule.bulkPut(DEFAULT_SCHEDULE);
  });
}
