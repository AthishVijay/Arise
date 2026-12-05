import { db } from '../db/db';
import type { ActivityKind, NoteEntry } from '../types';
import { syncAndNotify } from './sync';
import { notify } from './notifications';

const RECOVERY_KINDS: ActivityKind[] = ['rest', 'recovery', 'mobility'];

export function validateActivity(kind: ActivityKind, minutes: number, note: string, distanceKm?: number | null): string | null {
  if (kind !== 'rest' && (!Number.isFinite(minutes) || minutes < 1 || minutes > 600)) return 'Minutes must be between 1 and 600.';
  if (distanceKm != null && (!Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > 300)) return 'Distance must be 0–300 km.';
  if (note.length > 500) return 'Notes are limited to 500 characters.';
  return null;
}

export async function logActivity(date: string, kind: ActivityKind, minutes: number, note: string, distanceKm: number | null = null) {
  const err = validateActivity(kind, minutes, note, distanceKm);
  if (err) throw new Error(err);
  if (kind === 'rest' && (await db.activities.where('date').equals(date).filter((a) => a.kind === 'rest').count()) > 0) {
    throw new Error('Rest day already checked in.');
  }
  await db.activities.add({ date, kind, minutes: kind === 'rest' ? 0 : Math.round(minutes), note: note.trim(), at: Date.now(), distanceKm: kind === 'walking' || kind === 'cycling' ? distanceKm : null });
  await notify(RECOVERY_KINDS.includes(kind) ? 'recovery' : 'training', kind === 'rest' ? 'Rest day recorded.' : `${kind[0].toUpperCase()}${kind.slice(1)} logged: ${Math.round(minutes)} min.`);
  await syncAndNotify(date);
}

export async function updateActivity(id: number, patch: { kind: ActivityKind; minutes: number; note: string; distanceKm?: number | null; date?: string }) {
  const a = await db.activities.get(id);
  if (!a) throw new Error('Activity not found');
  const err = validateActivity(patch.kind, patch.minutes, patch.note, patch.distanceKm);
  if (err) throw new Error(err);
  const date = patch.date ?? a.date;
  if (patch.kind === 'rest' && a.kind !== 'rest' && (await db.activities.where('date').equals(date).filter((x) => x.kind === 'rest' && x.id !== id).count()) > 0) {
    throw new Error('A rest day is already recorded for that date.');
  }
  await db.activities.update(id, { ...patch, date, minutes: patch.kind === 'rest' ? 0 : Math.round(patch.minutes), note: patch.note.trim(), updatedAt: Date.now() });
  await notify(RECOVERY_KINDS.includes(patch.kind) ? 'recovery' : 'training', 'Activity corrected.', { persist: false });
  await syncAndNotify(a.date);
  if (date !== a.date) await syncAndNotify(date);
}

export async function deleteActivity(id: number) {
  const a = await db.activities.get(id);
  await db.activities.delete(id);
  if (a) await syncAndNotify(a.date);
}

export async function addNote(date: string, text: string, category: NoteEntry['category'] = 'reflection') {
  const t = text.trim();
  if (!t) throw new Error('Note cannot be empty.');
  if (t.length > 2000) throw new Error('Notes are limited to 2000 characters.');
  await db.notes.add({ date, text: t, at: Date.now(), category });
  await syncAndNotify(date);
}

export async function updateNote(id: number, text: string, category?: NoteEntry['category']) {
  const t = text.trim();
  if (!t) throw new Error('Note cannot be empty.');
  if (t.length > 2000) throw new Error('Notes are limited to 2000 characters.');
  const n = await db.notes.get(id);
  if (!n) throw new Error('Note not found');
  await db.notes.update(id, { text: t, ...(category ? { category } : {}), updatedAt: Date.now() });
  await syncAndNotify(n.date);
}

export async function deleteNote(id: number) {
  const n = await db.notes.get(id);
  await db.notes.delete(id);
  if (n) await syncAndNotify(n.date);
}
