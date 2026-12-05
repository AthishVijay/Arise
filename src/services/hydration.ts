import { db } from '../db/db';
import { HYDRATION_LIMITS } from '../data/defaults';
import { syncAndNotify } from './sync';

export function validateAmount(ml: number): string | null {
  if (!Number.isFinite(ml) || ml <= 0) return 'Enter a positive amount.';
  if (ml > HYDRATION_LIMITS.maxSingleEntry) return `Single entries are limited to ${HYDRATION_LIMITS.maxSingleEntry} ml. Sip steadily instead.`;
  return null;
}

export function validateGoal(ml: number): string | null {
  if (!Number.isFinite(ml)) return 'Enter a number.';
  if (ml < HYDRATION_LIMITS.minGoal || ml > HYDRATION_LIMITS.maxGoal) return `Goal must be between ${HYDRATION_LIMITS.minGoal} and ${HYDRATION_LIMITS.maxGoal} ml.`;
  return null;
}

/** Returns a caution message when the day's total is very high. */
export function intakeCaution(totalMl: number): string | null {
  return totalMl >= HYDRATION_LIMITS.dailyCaution
    ? 'You have logged a lot of water today. More is not better — drink to thirst and pause additional intake.'
    : null;
}

export async function addWater(date: string, ml: number) {
  const err = validateAmount(ml);
  if (err) throw new Error(err);
  const total = (await db.hydration.where('date').equals(date).toArray()).reduce((a, e) => a + e.amountMl, 0);
  if (total + ml > HYDRATION_LIMITS.dailyCaution + HYDRATION_LIMITS.maxSingleEntry) {
    throw new Error('Daily logging limit reached. Excessive water intake can be harmful.');
  }
  await db.hydration.add({ date, amountMl: Math.round(ml), at: Date.now() });
  await syncAndNotify(date);
}

export async function updateWater(id: number, ml: number) {
  const err = validateAmount(ml);
  if (err) throw new Error(err);
  const e = await db.hydration.get(id);
  if (!e) throw new Error('Entry not found');
  await db.hydration.update(id, { amountMl: Math.round(ml) });
  await syncAndNotify(e.date);
}

export async function removeWater(id: number) {
  const e = await db.hydration.get(id);
  await db.hydration.delete(id);
  if (e) await syncAndNotify(e.date);
}
