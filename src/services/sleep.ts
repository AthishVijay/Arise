import { db } from '../db/db';
import type { Level5, SleepLog, WorkoutSession } from '../types';
import { syncAndNotify } from './sync';
import { notify } from './notifications';

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const toMinutes = (hhmm: string) => { const m = TIME.exec(hhmm); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
export const fromMinutes = (min: number) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/** Duration between bedtime and wake time (handles crossing midnight). */
export function sleepDuration(bed: string, wake: string): number {
  const b = toMinutes(bed), w = toMinutes(wake);
  if (Number.isNaN(b) || Number.isNaN(w)) return NaN;
  return ((w - b) % 1440 + 1440) % 1440;
}

export interface SleepInput {
  date: string; bedtime: string | null; wakeTime: string | null; durationMin?: number | null;
  quality: Level5 | null; energy: Level5 | null; fatigue: Level5 | null; note: string;
}

export function validateSleep(i: SleepInput): { errors: string[]; durationMin: number } {
  const errors: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) errors.push('Invalid date.');
  if (i.bedtime && !TIME.test(i.bedtime)) errors.push('Bedtime must be HH:MM.');
  if (i.wakeTime && !TIME.test(i.wakeTime)) errors.push('Wake time must be HH:MM.');
  let durationMin = i.durationMin ?? NaN;
  if (i.bedtime && i.wakeTime && TIME.test(i.bedtime) && TIME.test(i.wakeTime)) durationMin = sleepDuration(i.bedtime, i.wakeTime);
  if (!Number.isFinite(durationMin)) errors.push('Enter bedtime and wake time, or a duration.');
  else if (durationMin < 60 || durationMin > 960) errors.push('Sleep duration must be between 1 and 16 hours.');
  for (const [k, v] of [['quality', i.quality], ['energy', i.energy], ['fatigue', i.fatigue]] as const) {
    if (v !== null && (v < 1 || v > 5)) errors.push(`${k} must be 1–5.`);
  }
  if (i.note.length > 1000) errors.push('Note is limited to 1000 characters.');
  return { errors, durationMin: Math.round(durationMin) };
}

/** One sleep record per morning: logging again for the same date updates it. */
export async function logSleep(i: SleepInput): Promise<number> {
  const { errors, durationMin } = validateSleep(i);
  if (errors.length) throw new Error(errors.join(' '));
  const existing = await db.sleep.where('date').equals(i.date).first();
  const row: SleepLog = {
    date: i.date, bedtime: i.bedtime || null, wakeTime: i.wakeTime || null, durationMin,
    quality: i.quality, energy: i.energy, fatigue: i.fatigue, note: i.note.trim(),
    at: existing?.at ?? Date.now(), ...(existing ? { id: existing.id, updatedAt: Date.now() } : {}),
  };
  const id = await db.sleep.put(row);
  await notify('recovery', existing ? `Sleep record for ${i.date} updated.` : `Sleep logged: ${fmtHours(durationMin)}.`);
  await syncAndNotify(i.date);
  return id;
}

export async function deleteSleep(id: number) {
  const s = await db.sleep.get(id);
  await db.sleep.delete(id);
  if (s) { await notify('recovery', `Sleep record for ${s.date} removed.`, { persist: false }); await syncAndNotify(s.date); }
}

// ─── Statistics ───────────────────────────────────────────────────────────

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
export const stdev = (xs: number[]) => { if (xs.length < 2) return NaN; const m = mean(xs); return Math.sqrt(mean(xs.map((x) => (x - m) ** 2))); };
export const median = (xs: number[]) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); const mid = Math.floor(s.length / 2); return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2; };

/** Circular mean of clock times (minutes), e.g. bedtimes around midnight. */
export function meanClock(mins: number[]): number {
  if (!mins.length) return NaN;
  const a = mins.map((m) => (m / 1440) * 2 * Math.PI);
  const ang = Math.atan2(mean(a.map(Math.sin)), mean(a.map(Math.cos)));
  return (((ang / (2 * Math.PI)) * 1440) + 1440) % 1440;
}

export interface SleepStats {
  count: number;
  avgDuration: number; sdDuration: number;
  avgQuality: number; avgEnergy: number; avgFatigue: number;
  avgBedtime: number; avgWake: number;
  qualityCount: number; energyCount: number; fatigueCount: number;
}

export function sleepStats(logs: SleepLog[]): SleepStats {
  const q = logs.map((l) => l.quality).filter((x): x is Level5 => x !== null);
  const e = logs.map((l) => l.energy).filter((x): x is Level5 => x !== null);
  const f = logs.map((l) => l.fatigue).filter((x): x is Level5 => x !== null);
  return {
    count: logs.length,
    avgDuration: mean(logs.map((l) => l.durationMin)), sdDuration: stdev(logs.map((l) => l.durationMin)),
    avgQuality: mean(q), avgEnergy: mean(e), avgFatigue: mean(f),
    avgBedtime: meanClock(logs.filter((l) => l.bedtime).map((l) => toMinutes(l.bedtime!))),
    avgWake: meanClock(logs.filter((l) => l.wakeTime).map((l) => toMinutes(l.wakeTime!))),
    qualityCount: q.length, energyCount: e.length, fatigueCount: f.length,
  };
}

export const fmtHours = (min: number) => (Number.isFinite(min) ? `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m` : '—');

/** Ratio of planned sets completed in a session (0..1). */
export function sessionCompletion(s: WorkoutSession): number {
  const total = s.exercises.reduce((n, e) => n + e.sets.length, 0);
  return total ? s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0) / total : 0;
}

export interface SleepTrainingComparison {
  sufficient: boolean;
  thresholdMin: number;
  shorter: { n: number; completion: number; modifiedRate: number };
  typical: { n: number; completion: number; modifiedRate: number };
  statement: string;
  pairs: { date: string; sleepMin: number; completion: number; modified: boolean }[];
}

/**
 * Pairs each completed training session with the sleep logged that morning and
 * compares sessions after shorter-than-usual sleep with the rest. Describes
 * co-occurrence only — never causation.
 */
export function compareSleepWithTraining(logs: SleepLog[], sessions: WorkoutSession[], minPerGroup = 3): SleepTrainingComparison {
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const pairs = sessions
    .filter((s) => s.status === 'completed' && s.kind === 'workout' && byDate.has(s.date))
    .map((s) => ({ date: s.date, sleepMin: byDate.get(s.date)!.durationMin, completion: sessionCompletion(s), modified: !!s.modification }));
  const thresholdMin = median(logs.map((l) => l.durationMin)) - 45;
  const short = pairs.filter((p) => p.sleepMin < thresholdMin);
  const typ = pairs.filter((p) => p.sleepMin >= thresholdMin);
  const agg = (ps: typeof pairs) => ({ n: ps.length, completion: mean(ps.map((p) => p.completion)), modifiedRate: mean(ps.map((p) => (p.modified ? 1 : 0))) });
  const shorter = agg(short), typical = agg(typ);
  const sufficient = short.length >= minPerGroup && typ.length >= minPerGroup;
  let statement: string;
  if (!sufficient) {
    statement = `Not enough paired records yet (${short.length} session${short.length === 1 ? '' : 's'} after shorter sleep, ${typ.length} after typical sleep; at least ${minPerGroup} of each are needed).`;
  } else {
    const diff = (typical.completion - shorter.completion) * 100;
    const modDiff = (shorter.modifiedRate - typical.modifiedRate) * 100;
    if (diff >= 10 || modDiff >= 20) statement = `Lower sleep duration coincided with reduced training completion in several recorded sessions (${Math.round(shorter.completion * 100)}% vs ${Math.round(typical.completion * 100)}% of planned sets). This shows co-occurrence only, not cause.`;
    else if (diff <= -10) statement = `In your records, sessions after shorter sleep were completed at a similar or higher rate (${Math.round(shorter.completion * 100)}% vs ${Math.round(typical.completion * 100)}%).`;
    else statement = `Training completion was similar after shorter and typical sleep in your recorded sessions (${Math.round(shorter.completion * 100)}% vs ${Math.round(typical.completion * 100)}%).`;
  }
  return { sufficient, thresholdMin, shorter, typical, statement, pairs };
}
