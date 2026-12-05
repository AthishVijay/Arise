import { beforeEach, describe, expect, it } from 'vitest';
import { db, AriseDB } from '../db/db';
import { ensureSeeded } from '../db/seed';
import { awardXp, levelFromXp, totalXp, workoutXp, xpForLevel, xpToNext } from '../services/xp';
import { syncProgress, evaluateDailyQuests } from '../services/progress';
import { startSession, completeSession, deleteSession, moveItem, replaceExercise, volumeWarning } from '../services/workout';
import { addWater, removeWater, validateAmount, validateGoal } from '../services/hydration';
import { logActivity } from '../services/journal';
import { exportData, importData, validateBackup, resetAllData } from '../services/backup';
import { computeMonthStats } from '../services/stats';
import { resolveDay, dayStatus } from '../services/schedule';
import { epley, personalRecords } from '../services/records';
import { addDays, isoWeek, monthBounds, shiftMonth, weekStart } from '../lib/date';
import { DEFAULT_TEMPLATES } from '../data/defaults';
import { EXERCISES } from '../data/exercises';

const MON = '2026-11-30'; // a Monday
const SUN = '2026-12-06';

beforeEach(async () => {
  await resetAllData();
});

async function doWorkout(date: string, sets = 1) {
  const id = await startSession(date, 'full-body-a');
  const s = (await db.sessions.get(id))!;
  s.exercises = s.exercises.map((e, i) => (i < sets ? { ...e, sets: e.sets.map((x) => ({ ...x, done: true, reps: 10, weight: 20 })) } : e));
  await completeSession(s);
  return id;
}

describe('date helpers', () => {
  it('computes week start, month bounds and shifts', () => {
    expect(weekStart('2026-12-03')).toBe(MON);
    expect(monthBounds('2026-02').days).toBe(28);
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(isoWeek('2026-01-01')).toBe(1);
  });
});

describe('XP & levels', () => {
  it('level curve is consistent', () => {
    expect(xpToNext(1)).toBe(100);
    expect(xpForLevel(3)).toBe(250);
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
    const l = levelFromXp(260);
    expect(l.level).toBe(3);
    expect(l.intoLevel).toBe(10);
    expect(l.needed).toBe(200);
  });
  it('caps workout XP so excessive volume is not rewarded', () => {
    expect(workoutXp(6)).toBe(80);
    expect(workoutXp(20)).toBe(workoutXp(8));
  });
  it('prevents duplicate awards', async () => {
    const a = { key: 'test:1', date: MON, amount: 10, source: 'quest' as const, label: 't' };
    expect(await awardXp(a)).toBe(true);
    expect(await awardXp(a)).toBe(false);
    expect(await totalXp()).toBe(10);
  });
});

describe('schedule', () => {
  it('alternates A/B on Fridays by ISO week', async () => {
    const schedule = await db.schedule.toArray();
    const f1 = resolveDay('2026-12-04', schedule).templateId;
    const f2 = resolveDay('2026-12-11', schedule).templateId;
    expect(new Set([f1, f2])).toEqual(new Set(['full-body-a', 'full-body-b']));
    expect(resolveDay(SUN, schedule).day.kind).toBe('rest');
  });
  it('rest days are never "missed"', () => {
    expect(dayStatus('2026-01-04', 'rest', [], [], '2026-02-01')).toBe('rest');
    expect(dayStatus('2026-01-05', 'workout', [], [], '2026-02-01')).toBe('missed');
  });
});

describe('workout flow + progression', () => {
  it('awards workout XP once per day, even with multiple sessions', async () => {
    await doWorkout(MON, 2);
    const first = await db.xp.where('key').equals(`workout:${MON}`).toArray();
    expect(first).toHaveLength(1);
    expect(first[0].amount).toBe(workoutXp(2));
    await doWorkout(MON, 1);
    expect(await db.xp.where('key').equals(`workout:${MON}`).count()).toBe(1);
    // re-running sync is idempotent
    const before = await totalXp();
    await syncProgress(MON);
    await syncProgress(MON);
    expect(await totalXp()).toBe(before);
  });

  it('unlocks the first-workout achievement exactly once', async () => {
    await doWorkout(MON);
    await doWorkout(addDays(MON, 2));
    expect(await db.achievements.where('achievementId').equals('awakening').count()).toBe(1);
    expect(await db.xp.where('key').equals('achievement:awakening').count()).toBe(1);
  });

  it('revokes daily XP when the session is deleted', async () => {
    const id = await doWorkout(MON);
    expect(await db.xp.where('key').equals(`workout:${MON}`).count()).toBe(1);
    await deleteSession(id);
    expect(await db.xp.where('key').equals(`workout:${MON}`).count()).toBe(0);
    expect(await db.xp.where('key').equals(`quest:${MON}:scheduled`).count()).toBe(0);
  });

  it('refuses to complete an empty session', async () => {
    const id = await startSession(MON, 'full-body-a');
    await expect(completeSession((await db.sessions.get(id))!)).rejects.toThrow();
  });

  it('rewards rest-day check-ins and completes the rest quest', async () => {
    await logActivity(SUN, 'rest', 0, '');
    expect(await db.xp.where('key').equals(`rest:${SUN}`).count()).toBe(1);
    expect(await db.xp.where('key').equals(`quest:${SUN}:scheduled`).count()).toBe(1);
    await expect(logActivity(SUN, 'rest', 0, '')).rejects.toThrow();
  });

  it('weekly workout mission caps at the planned count', async () => {
    for (const d of [0, 2, 4, 5]) await doWorkout(addDays(MON, d));
    const m = await db.xp.where('key').equals(`mission:${MON}:workouts`).toArray();
    expect(m).toHaveLength(1);
    expect(m[0].amount).toBe(75);
  });
});

describe('hydration', () => {
  it('validates amounts and goals', () => {
    expect(validateAmount(0)).not.toBeNull();
    expect(validateAmount(1500)).not.toBeNull();
    expect(validateAmount(250)).toBeNull();
    expect(validateGoal(6000)).not.toBeNull();
    expect(validateGoal(2500)).toBeNull();
  });
  it('awards the hydration quest at goal and revokes when removed', async () => {
    for (let i = 0; i < 5; i++) await addWater(MON, 500);
    expect(await db.xp.where('key').equals(`quest:${MON}:hydrate`).count()).toBe(1);
    const last = (await db.hydration.toArray()).pop()!;
    await removeWater(last.id!);
    expect(await db.xp.where('key').equals(`quest:${MON}:hydrate`).count()).toBe(0);
  });
  it('blocks excessive logging', async () => {
    for (let i = 0; i < 6; i++) await addWater(MON, 1000);
    await expect(addWater(MON, 1000)).rejects.toThrow();
  });
});

describe('statistics', () => {
  it('computes completion only over required, elapsed days', async () => {
    await doWorkout(MON); // Monday Full Body A
    const stats = computeMonthStats({
      monthKey: '2026-11', schedule: await db.schedule.toArray(), sessions: await db.sessions.toArray(),
      activities: [], hydration: [], xp: await db.xp.toArray(), hydrationGoalMl: 2500, now: '2026-11-30',
    });
    expect(stats.workoutsCompleted).toBe(1);
    expect(stats.completedRequired).toBe(1);
    expect(stats.requiredDays).toBeGreaterThan(1);
    expect(stats.completionPct).toBe(Math.round((1 / stats.requiredDays) * 100));
    expect(stats.volumeKg).toBe(20 * 10 * DEFAULT_TEMPLATES[0].exercises[0].sets);
  });
  it('days before tracking start are neutral, not missed', async () => {
    const stats = computeMonthStats({
      monthKey: '2026-12', schedule: await db.schedule.toArray(), sessions: [], activities: [], hydration: [], xp: [],
      hydrationGoalMl: 2500, now: '2026-12-05', trackingStart: '2026-12-05',
    });
    expect(stats.requiredDays).toBe(0);
    expect(stats.calendar.filter((d) => d.status === 'missed')).toHaveLength(0);
    expect(stats.calendar.find((d) => d.date === '2026-12-02')!.status).toBe('inactive');
  });
  it('quest evaluation for optional days accepts rest', () => {
    const q = evaluateDailyQuests({
      date: '2026-12-05', day: { weekday: 6, kind: 'optional', title: 'x', templateIds: [], notes: '' },
      sessions: [], activities: [{ date: '2026-12-05', kind: 'rest', minutes: 0, note: '', at: 0 }], hydrationMl: 0, hydrationGoalMl: 2000, notes: [],
    });
    expect(q.find((x) => x.id === 'scheduled')!.done).toBe(true);
  });
  it('epley and PRs', async () => {
    expect(epley(100, 1)).toBe(100);
    expect(epley(100, 10)).toBeCloseTo(133.3, 1);
    await doWorkout(MON);
    expect(personalRecords(await db.sessions.toArray())).toHaveLength(1);
  });
});

describe('planner helpers', () => {
  it('reorders and replaces exercises', () => {
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    const t = DEFAULT_TEMPLATES[0];
    const r = replaceExercise(t, t.exercises[0].uid, 'leg-press');
    expect(r.exercises[0].exerciseId).toBe('leg-press');
    expect(r.exercises[0].uid).toBe(t.exercises[0].uid);
  });
  it('default templates respect beginner volume', () => {
    for (const t of DEFAULT_TEMPLATES) expect(volumeWarning(t, 'beginner')).toBeNull();
  });
  it('exercise database is complete', () => {
    const muscles = new Set(EXERCISES.map((e) => e.primaryMuscle));
    expect(muscles.size).toBe(10);
    for (const e of EXERCISES) {
      expect(e.instructions.length).toBeGreaterThan(0);
      expect(e.safety.length).toBeGreaterThan(0);
      expect(e.tutorialRef).toBeTruthy();
    }
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
  });
});

describe('persistence & backup', () => {
  it('data survives reconnecting to the database', async () => {
    await doWorkout(MON);
    await addWater(MON, 500);
    const other = new AriseDB();
    await other.open();
    expect(await other.sessions.count()).toBe(1);
    expect(await other.hydration.count()).toBe(1);
    other.close();
  });
  it('seeding is idempotent and does not overwrite edits', async () => {
    await db.profile.update('me', { name: 'Jin' });
    await ensureSeeded();
    expect((await db.profile.get('me'))!.name).toBe('Jin');
    expect(await db.exercises.count()).toBe(EXERCISES.length);
  });
  it('export → reset → import round-trips', async () => {
    await doWorkout(MON);
    await addWater(MON, 750);
    const backup = JSON.parse(JSON.stringify(await exportData()));
    const xpBefore = await totalXp();
    await resetAllData();
    expect(await db.sessions.count()).toBe(0);
    await importData(backup);
    expect(await db.sessions.count()).toBe(1);
    expect(await totalXp()).toBe(xpBefore);
  });
  it('rejects invalid backups', async () => {
    expect(validateBackup({ foo: 1 }).length).toBeGreaterThan(0);
    await expect(importData({ format: 'nope' })).rejects.toThrow();
  });
});
