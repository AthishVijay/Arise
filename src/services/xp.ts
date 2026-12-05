/**
 * XP SERVICE — the single source of truth for XP amounts, level math and
 * XP persistence. Every award goes through `awardXp`, which is idempotent
 * by `key` (unique index), so duplicate awards are impossible.
 */
import { db } from '../db/db';
import type { XpEvent, XpSource } from '../types';

export const XP_RULES = {
  workoutBase: 50,
  perExercise: 5,
  /** cap exercises counted so longer sessions are not rewarded */
  maxExercisesCounted: 8,
  activity: 25,
  restCheckIn: 15,
  hydrationGoal: 20,
  dailyQuest: 10,
  allDailyQuestsBonus: 20,
  /** minimum minutes for an activity to count */
  minActivityMinutes: 10,
} as const;

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return 100 + (level - 1) * 50;
}

/** Total XP needed to *reach* `level` (level 1 = 0). */
export function xpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
}

export interface LevelInfo {
  level: number;
  totalXp: number;
  intoLevel: number;
  needed: number;
  progress: number; // 0..1
  rank: HunterRank;
}

export type HunterRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export function rankForLevel(level: number): HunterRank {
  if (level >= 40) return 'S';
  if (level >= 30) return 'A';
  if (level >= 20) return 'B';
  if (level >= 12) return 'C';
  if (level >= 5) return 'D';
  return 'E';
}

export function levelFromXp(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let floor = 0;
  while (xp >= floor + xpToNext(level)) {
    floor += xpToNext(level);
    level++;
  }
  const needed = xpToNext(level);
  const intoLevel = xp - floor;
  return { level, totalXp: xp, intoLevel, needed, progress: intoLevel / needed, rank: rankForLevel(level) };
}

/** XP for completing a workout with `completedExercises` finished exercises. */
export function workoutXp(completedExercises: number): number {
  const counted = Math.min(Math.max(0, completedExercises), XP_RULES.maxExercisesCounted);
  return XP_RULES.workoutBase + counted * XP_RULES.perExercise;
}

// ─── Persistence ────────────────────────────────────────────────────────────

export interface AwardInput {
  key: string;
  date: string;
  amount: number;
  source: XpSource;
  label: string;
}

/** Award XP once per key. Returns true when a new award was written. If the
 *  key exists with a different amount it is updated (e.g. workout re-scored). */
export async function awardXp(input: AwardInput): Promise<boolean> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) return false;
  return db.transaction('rw', db.xp, async () => {
    const existing = await db.xp.where('key').equals(input.key).first();
    if (existing) {
      if (existing.amount !== input.amount || existing.label !== input.label) {
        await db.xp.update(existing.id!, { amount: input.amount, label: input.label });
      }
      return false;
    }
    await db.xp.add({ ...input, at: Date.now() });
    return true;
  });
}

export async function revokeXp(key: string): Promise<boolean> {
  const n = await db.xp.where('key').equals(key).delete();
  return n > 0;
}

/** Award when `condition` holds, revoke otherwise. Returns true if newly awarded. */
export async function reconcileXp(condition: boolean, input: AwardInput): Promise<boolean> {
  if (condition) return awardXp(input);
  await revokeXp(input.key);
  return false;
}

export function sumXp(events: Pick<XpEvent, 'amount'>[]): number {
  return events.reduce((s, e) => s + e.amount, 0);
}

export async function totalXp(): Promise<number> {
  return sumXp(await db.xp.toArray());
}
