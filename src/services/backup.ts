import { db, ALL_TABLES, type TableName } from '../db/db';
import { ensureSeeded } from '../db/seed';

export const BACKUP_FORMAT = 'project-arise-backup';
export const BACKUP_VERSION = 2; // v2 adds assessment, sleep, proposals, notifications, supplementNotes

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  data: Record<TableName, unknown[]>;
}

export async function exportData(): Promise<Backup> {
  const data = {} as Record<TableName, unknown[]>;
  await db.transaction('r', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) data[t] = await db.table(t).toArray();
  });
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Validate structure; returns a list of problems (empty = valid). */
export function validateBackup(raw: unknown): string[] {
  const errs: string[] = [];
  if (!isObj(raw)) return ['File is not a JSON object.'];
  if (raw.format !== BACKUP_FORMAT) errs.push('Not a Project Arise backup file.');
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) errs.push('Unsupported backup version.');
  if (!isObj(raw.data)) return [...errs, 'Missing data section.'];
  const data = raw.data;
  for (const t of ALL_TABLES) {
    if (data[t] !== undefined && !Array.isArray(data[t])) errs.push(`Table "${t}" must be an array.`);
  }
  const rows = (t: string) => (Array.isArray(data[t]) ? (data[t] as unknown[]) : []);
  if (rows('sessions').some((s) => !isObj(s) || typeof s.date !== 'string' || !Array.isArray(s.exercises))) errs.push('Invalid workout session rows.');
  if (rows('hydration').some((h) => !isObj(h) || typeof h.date !== 'string' || typeof h.amountMl !== 'number')) errs.push('Invalid hydration rows.');
  if (rows('xp').some((x) => !isObj(x) || typeof x.key !== 'string' || typeof x.amount !== 'number')) errs.push('Invalid XP rows.');
  if (rows('sleep').some((x) => !isObj(x) || typeof x.date !== 'string' || typeof x.durationMin !== 'number')) errs.push('Invalid sleep rows.');
  const sleepDates = rows('sleep').map((x) => (x as { date: string }).date);
  if (new Set(sleepDates).size !== sleepDates.length) errs.push('Duplicate sleep records for the same date.');
  if (rows('proposals').some((x) => !isObj(x) || typeof x.id !== 'string' || !Array.isArray(x.schedule) || !Array.isArray(x.templates))) errs.push('Invalid plan proposal rows.');
  if (rows('activities').some((x) => !isObj(x) || typeof x.date !== 'string' || typeof x.kind !== 'string')) errs.push('Invalid activity rows.');
  const keys = rows('xp').map((x) => (x as { key: string }).key);
  if (new Set(keys).size !== keys.length) errs.push('Duplicate XP keys found.');
  return errs;
}

/** Replace all data with the backup contents (atomic). */
export async function importData(raw: unknown): Promise<void> {
  const errs = validateBackup(raw);
  if (errs.length) throw new Error(errs.join(' '));
  const data = (raw as Backup).data;
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) {
      await db.table(t).clear();
      const rows = data[t];
      if (Array.isArray(rows) && rows.length) await db.table(t).bulkPut(rows);
    }
  });
  await ensureSeeded();
}

export async function resetAllData(): Promise<void> {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) await db.table(t).clear();
  });
  await ensureSeeded();
}

/**
 * Permanently delete every piece of local data: the whole IndexedDB database
 * and ARISE keys in localStorage. The caller should reload the page afterwards.
 */
export async function deleteEverything(): Promise<void> {
  db.close();
  await db.delete();
  if (typeof localStorage !== 'undefined') for (const k of Object.keys(localStorage)) if (k.startsWith('arise')) localStorage.removeItem(k);
}

export function downloadJson(obj: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
