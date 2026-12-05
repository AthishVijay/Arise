import { db } from '../db/db';
import type { ExerciseLog, PlannedExercise, ScheduleDay, SessionModification, WorkoutSession, WorkoutTemplate } from '../types';
import { notify } from './notifications';
import { newUid, plan } from '../data/defaults';
import { syncAndNotify } from './sync';

export function logFromPlan(p: PlannedExercise): ExerciseLog {
  const sets = Math.max(1, Math.min(10, p.sets));
  return {
    uid: newUid(), exerciseId: p.exerciseId, targetSets: sets, targetReps: p.reps, restSeconds: p.restSeconds,
    sets: Array.from({ length: sets }, () => ({ reps: null, weight: null, done: false })), notes: '',
  };
}

/** Prefill weights from the most recent completed log of each exercise. */
async function lastWeights(exerciseIds: string[]): Promise<Map<string, number>> {
  const sessions = await db.sessions.where('status').equals('completed').reverse().sortBy('date');
  const out = new Map<string, number>();
  for (const s of sessions) {
    for (const ex of s.exercises) {
      if (out.has(ex.exerciseId) || !exerciseIds.includes(ex.exerciseId)) continue;
      const w = [...ex.sets].reverse().find((x) => x.done && x.weight)?.weight;
      if (w) out.set(ex.exerciseId, w);
    }
  }
  return out;
}

export async function getActiveSession(date: string): Promise<WorkoutSession | undefined> {
  return db.sessions.where('date').equals(date).filter((s) => s.status === 'active').first();
}

export async function startSession(date: string, templateId: string | null): Promise<number> {
  const existing = await getActiveSession(date);
  if (existing) return existing.id!;
  const template = templateId ? await db.templates.get(templateId) : undefined;
  if (templateId && !template) throw new Error('Workout template not found');
  const exercises = (template?.exercises ?? []).map(logFromPlan);
  const weights = await lastWeights(exercises.map((e) => e.exerciseId));
  for (const ex of exercises) {
    const w = weights.get(ex.exerciseId);
    if (w) ex.sets = ex.sets.map((s) => ({ ...s, weight: w }));
  }
  return db.sessions.add({
    date, templateId, title: template?.name ?? 'Custom Session', kind: template?.kind ?? 'workout',
    startedAt: Date.now(), endedAt: null, elapsedSeconds: 0, status: 'active', exercises, notes: '',
  });
}

export async function saveSession(session: WorkoutSession): Promise<void> {
  if (!session.id) throw new Error('Session has no id');
  await db.sessions.put(session);
}

export async function completeSession(session: WorkoutSession, modification: SessionModification | null = session.modification ?? null): Promise<void> {
  const anyDone = session.exercises.some((e) => e.sets.some((s) => s.done));
  if (!anyDone) throw new Error('Complete at least one set before finishing the session.');
  if (modification && modification.note.length > 500) throw new Error('Modification note is limited to 500 characters.');
  await db.sessions.put({ ...session, status: 'completed', endedAt: Date.now(), modification, updatedAt: Date.now() });
  await notify('training', `${session.title} recorded${modification ? ' (modified)' : ''}.`);
  await syncAndNotify(session.date);
}

/** Correct a past session's date, duration or modification flag. */
export async function updateSessionMeta(id: number, patch: { date?: string; elapsedSeconds?: number; modification?: SessionModification | null }) {
  const s = await db.sessions.get(id);
  if (!s) throw new Error('Session not found');
  if (patch.date && !/^\d{4}-\d{2}-\d{2}$/.test(patch.date)) throw new Error('Invalid date');
  if (patch.elapsedSeconds !== undefined && (patch.elapsedSeconds < 0 || patch.elapsedSeconds > 6 * 3600)) throw new Error('Duration must be 0–6 hours.');
  await db.sessions.update(id, { ...patch, updatedAt: Date.now() });
  await notify('training', 'Session details corrected.', { persist: false });
  await syncAndNotify(s.date);
  if (patch.date && patch.date !== s.date) await syncAndNotify(patch.date);
}

/** Planned-vs-performed differences, used to classify a session as modified. */
export function detectDeviation(session: WorkoutSession, template: WorkoutTemplate | undefined): string[] {
  const out: string[] = [];
  const total = session.exercises.reduce((n, e) => n + e.sets.length, 0);
  const done = session.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
  if (total && done < total) out.push(`${total - done} of ${total} sets not completed`);
  if (template) {
    const planned = new Set(template.exercises.map((e) => e.exerciseId));
    const performed = new Set(session.exercises.map((e) => e.exerciseId));
    const swapped = [...performed].filter((x) => !planned.has(x)).length;
    const dropped = [...planned].filter((x) => !performed.has(x)).length;
    if (swapped) out.push(`${swapped} exercise${swapped === 1 ? '' : 's'} added or replaced`);
    if (dropped) out.push(`${dropped} planned exercise${dropped === 1 ? '' : 's'} removed`);
  }
  return out;
}

export async function abandonSession(session: WorkoutSession): Promise<void> {
  await db.sessions.put({ ...session, status: 'abandoned', endedAt: Date.now() });
  await syncAndNotify(session.date);
}

export async function deleteSession(id: number): Promise<void> {
  const s = await db.sessions.get(id);
  await db.sessions.delete(id);
  if (s) await syncAndNotify(s.date);
}

// ─── Template & schedule editing ───────────────────────────────────────────

export async function saveTemplate(t: WorkoutTemplate) {
  if (!t.name.trim()) throw new Error('Template name is required');
  for (const e of t.exercises) {
    if (e.sets < 1 || e.sets > 6) throw new Error('Sets must be between 1 and 6');
    if (e.restSeconds < 0 || e.restSeconds > 600) throw new Error('Rest must be 0–600 seconds');
  }
  await db.templates.put(t);
}

export async function createTemplate(name: string): Promise<string> {
  const id = `tpl-${newUid()}`;
  await saveTemplate({ id, name, description: '', kind: 'workout', exercises: [] });
  return id;
}

export async function deleteTemplate(id: string) {
  await db.transaction('rw', db.templates, db.schedule, async () => {
    await db.templates.delete(id);
    const days = await db.schedule.toArray();
    for (const d of days) if (d.templateIds.includes(id)) await db.schedule.put({ ...d, templateIds: d.templateIds.filter((x) => x !== id) });
  });
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function replaceExercise(t: WorkoutTemplate, uid: string, newExerciseId: string): WorkoutTemplate {
  return { ...t, exercises: t.exercises.map((e) => (e.uid === uid ? { ...plan(newExerciseId), uid } : e)) };
}

export async function saveScheduleDay(d: ScheduleDay) {
  if (!d.title.trim()) throw new Error('Day title is required');
  await db.schedule.put(d);
}

/** Beginner volume guard: warn if a session gets long. */
export function volumeWarning(t: WorkoutTemplate, experience: string): string | null {
  const sets = t.exercises.reduce((n, e) => n + e.sets, 0);
  const limit = experience === 'beginner' ? 18 : experience === 'intermediate' ? 24 : 30;
  if (sets > limit) return `${sets} working sets — above the ~${limit} recommended for your experience level. Consider fewer exercises or sets.`;
  if (t.exercises.length > 8) return 'More than 8 exercises — sessions this long tend to reduce quality.';
  return null;
}
