import { db } from '../db/db';
import type { AgeRange, Assessment } from '../types';

export const EMPTY_ASSESSMENT: Assessment = {
  id: 'me', background: '', goals: [], gymExperience: null, currentFrequency: null, familiarExercises: [], dislikedExercises: [],
  sessionMinutes: null, equipment: [], gymAccess: null, availableDays: [], environment: null, trainerAvailable: null,
  bedtime: null, wakeTime: null, sleepHours: null, sleepQuality: null, morningEnergy: null, fatigue: null, restPreference: null,
  activityLevel: null, walking: null, schedule: null, activityPreferences: [], routine: '',
  restrictions: [], injuries: '', limitations: '', professionalGuidance: '', updatedAt: 0,
};

export const isMinor = (age: AgeRange | null | undefined) => age === '13-15' || age === '16-17';

export async function loadAssessment(): Promise<Assessment> {
  return { ...EMPTY_ASSESSMENT, ...((await db.assessment.get('me')) ?? {}) };
}

/** Validate and persist a (partial) assessment. Returns list of problems. */
export function validateAssessment(a: Assessment): string[] {
  const e: string[] = [];
  if (a.sleepHours !== null && (a.sleepHours < 2 || a.sleepHours > 14)) e.push('Average sleep must be between 2 and 14 hours.');
  if (a.currentFrequency !== null && (a.currentFrequency < 0 || a.currentFrequency > 14)) e.push('Training frequency must be 0–14 sessions per week.');
  if (a.availableDays.some((d) => d < 0 || d > 6)) e.push('Invalid training day.');
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (a.bedtime && !time.test(a.bedtime)) e.push('Bedtime must be HH:MM.');
  if (a.wakeTime && !time.test(a.wakeTime)) e.push('Wake time must be HH:MM.');
  for (const [k, max] of [['injuries', 2000], ['limitations', 2000], ['professionalGuidance', 2000], ['routine', 2000], ['background', 2000]] as const) {
    if (a[k].length > max) e.push(`${k} is too long.`);
  }
  return e;
}

export async function saveAssessment(a: Assessment): Promise<void> {
  const errs = validateAssessment(a);
  if (errs.length) throw new Error(errs.join(' '));
  await db.assessment.put({ ...a, id: 'me', updatedAt: Date.now() });
}

export function validateProfileBasics(p: { heightCm?: number | null; bodyweightKg?: number | null; name?: string }): string[] {
  const e: string[] = [];
  if (p.name !== undefined && (!p.name.trim() || p.name.length > 40)) e.push('Name must be 1–40 characters.');
  if (p.heightCm != null && (p.heightCm < 100 || p.heightCm > 250)) e.push('Height must be 100–250 cm.');
  if (p.bodyweightKg != null && (p.bodyweightKg < 25 || p.bodyweightKg > 350)) e.push('Weight must be 25–350 kg.');
  return e;
}
