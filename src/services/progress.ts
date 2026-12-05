/**
 * PROGRESSION ENGINE — daily quests, weekly missions and achievements.
 * Quest/mission evaluation is pure; `syncProgress` persists results through
 * the XP service. Daily & weekly XP is reconciled (awarded or revoked to
 * match the data); achievements are permanent once unlocked.
 */
import { db } from '../db/db';
import type { ActivityLog, HydrationEntry, NoteEntry, ScheduleDay, Settings, WorkoutSession, XpEvent } from '../types';
import { addDays, monthKey, weekDates, weekStart } from '../lib/date';
import { computeTrackingStart, isDayFulfilled, resolveDay } from './schedule';
import { hydrationTotals, computeMonthStats, groupByDate } from './stats';
import { completedExerciseCount, sessionVolume, strengthSeries } from './records';
import { awardXp, levelFromXp, reconcileXp, sumXp, workoutXp, XP_RULES } from './xp';

// ─── Daily quests ───────────────────────────────────────────────────────────

export interface Quest {
  id: string;
  label: string;
  description: string;
  xp: number;
  done: boolean;
  progress?: { value: number; target: number; unit?: string };
}

export interface DayContext {
  date: string;
  day: ScheduleDay;
  sessions: WorkoutSession[];
  activities: ActivityLog[];
  hydrationMl: number;
  hydrationGoalMl: number;
  notes: NoteEntry[];
}

export function evaluateDailyQuests(ctx: DayContext): Quest[] {
  const { day } = ctx;
  const restLogged = ctx.activities.some((a) => a.kind === 'rest');
  const scheduledDone = day.kind === 'optional' ? isDayFulfilled('optional', ctx.sessions, ctx.activities) || restLogged : isDayFulfilled(day.kind, ctx.sessions, ctx.activities);

  const scheduledLabel: Record<ScheduleDay['kind'], [string, string]> = {
    workout: [`Complete ${day.title}`, 'Finish today’s training session.'],
    recovery: ['Active recovery', 'Log a light recovery session or easy walk.'],
    mobility: ['Mobility & light cardio', 'Complete the mobility session or log mobility work.'],
    optional: ['Move or recover', 'Enjoy a recreational activity — or check in a rest day.'],
    rest: ['Rest & recover', 'Check in your rest day. Recovery builds strength.'],
  };
  const [label, description] = scheduledLabel[day.kind];
  const sessionNotes = ctx.sessions.some((s) => s.notes.trim() || s.exercises.some((e) => e.notes.trim()));

  const quests: Quest[] = [
    { id: 'scheduled', label, description, xp: 20, done: scheduledDone },
    {
      id: 'hydrate', label: 'Reach hydration goal', description: 'Drink steadily through the day.', xp: XP_RULES.hydrationGoal,
      done: ctx.hydrationMl >= ctx.hydrationGoalMl,
      progress: { value: ctx.hydrationMl, target: ctx.hydrationGoalMl, unit: 'ml' },
    },
    { id: 'reflect', label: 'Log a reflection', description: 'Write a note about training, energy or recovery.', xp: XP_RULES.dailyQuest, done: ctx.notes.length > 0 || sessionNotes },
  ];
  return quests;
}

// ─── Weekly missions ────────────────────────────────────────────────────────

export interface WeekContext {
  weekStart: string;
  sessions: WorkoutSession[];
  activities: ActivityLog[];
  hydration: HydrationEntry[];
  hydrationGoalMl: number;
  schedule: ScheduleDay[];
}

export function evaluateWeeklyMissions(ctx: WeekContext): Quest[] {
  const dates = weekDates(ctx.weekStart);
  const inWeek = <T extends { date: string }>(r: T) => dates.includes(r.date);
  const workoutDays = new Set(ctx.sessions.filter((s) => inWeek(s) && s.status === 'completed' && s.kind === 'workout').map((s) => s.date)).size;
  const scheduledWorkouts = Math.max(1, Math.min(3, ctx.schedule.filter((d) => d.kind === 'workout').length));
  const hyd = hydrationTotals(ctx.hydration.filter(inWeek));
  const hydDays = dates.filter((d) => (hyd.get(d) ?? 0) >= ctx.hydrationGoalMl).length;
  const recoveryDays = new Set([
    ...ctx.activities.filter((a) => inWeek(a) && (a.kind === 'recovery' || a.kind === 'mobility')).map((a) => a.date),
    ...ctx.sessions.filter((s) => inWeek(s) && s.status === 'completed' && (s.kind === 'recovery' || s.kind === 'mobility')).map((s) => s.date),
  ]).size;

  return [
    {
      id: 'workouts', label: `Complete ${scheduledWorkouts} workouts`, description: 'Hit your planned training days. Extra sessions earn nothing extra — recover instead.',
      xp: 75, done: workoutDays >= scheduledWorkouts, progress: { value: Math.min(workoutDays, scheduledWorkouts), target: scheduledWorkouts },
    },
    {
      id: 'hydration', label: 'Hydration on 5 days', description: 'Reach your hydration goal on five days this week.',
      xp: 50, done: hydDays >= 5, progress: { value: Math.min(hydDays, 5), target: 5 },
    },
    {
      id: 'recovery', label: 'Prioritise recovery', description: 'Complete at least one recovery or mobility session.',
      xp: 30, done: recoveryDays >= 1, progress: { value: Math.min(recoveryDays, 1), target: 1 },
    },
  ];
}

// ─── Achievements ───────────────────────────────────────────────────────────

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';
export interface AchievementContext {
  sessions: WorkoutSession[]; // completed only
  activities: ActivityLog[];
  hydrationByDate: Map<string, number>;
  hydrationGoalMl: number;
  notes: NoteEntry[];
  totalXp: number;
  schedule: ScheduleDay[];
  allHydration: HydrationEntry[];
  allSessions: WorkoutSession[];
  xp: XpEvent[];
  trackingStart?: string;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string; // lucide icon name key (see AchievementIcon)
  tier: AchievementTier;
  xp: number;
  monthly?: boolean;
  /** For monthly: evaluated with the month key */
  check: (ctx: AchievementContext, month?: string) => boolean;
  progress?: (ctx: AchievementContext, month?: string) => { value: number; target: number; unit?: string };
}

const workoutCount = (c: AchievementContext) => c.sessions.filter((s) => s.kind === 'workout').length;

function maxConsecutiveHydration(c: AchievementContext): number {
  const dates = [...c.hydrationByDate.entries()].filter(([, ml]) => ml >= c.hydrationGoalMl).map(([d]) => d).sort();
  let best = 0, run = 0, prev = '';
  for (const d of dates) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

function consistentWeeks(c: AchievementContext): number {
  const perWeek = new Map<string, Set<string>>();
  for (const s of c.sessions) {
    if (s.kind !== 'workout') continue;
    const w = weekStart(s.date);
    if (!perWeek.has(w)) perWeek.set(w, new Set());
    perWeek.get(w)!.add(s.date);
  }
  const good = [...perWeek.entries()].filter(([, d]) => d.size >= 2).map(([w]) => w).sort();
  let best = 0, run = 0, prev = '';
  for (const w of good) {
    run = prev && addDays(prev, 7) === w ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  return best;
}

function bestStrengthGainPct(c: AchievementContext): number {
  const ids = new Set(c.sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId)));
  let best = 0;
  for (const id of ids) {
    const series = strengthSeries(c.sessions, id);
    if (series.length < 2) continue;
    const first = series[0].e1rm;
    const top = Math.max(...series.map((p) => p.e1rm));
    if (first > 0) best = Math.max(best, ((top - first) / first) * 100);
  }
  return best;
}

const monthStats = (c: AchievementContext, month: string) =>
  computeMonthStats({ monthKey: month, schedule: c.schedule, sessions: c.allSessions, activities: c.activities, hydration: c.allHydration, xp: c.xp, hydrationGoalMl: c.hydrationGoalMl, trackingStart: c.trackingStart });

const countTo = (target: number, fn: (c: AchievementContext) => number) => ({
  check: (c: AchievementContext) => fn(c) >= target,
  progress: (c: AchievementContext) => ({ value: Math.min(fn(c), target), target }),
});

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'awakening', name: 'Awakening', description: 'Complete your first workout.', icon: 'sparkles', tier: 'bronze', xp: 50, ...countTo(1, workoutCount) },
  { id: 'workouts-5', name: 'Initiate', description: 'Complete 5 workouts.', icon: 'dumbbell', tier: 'bronze', xp: 50, ...countTo(5, workoutCount) },
  { id: 'workouts-10', name: 'Dedicated', description: 'Complete 10 workouts.', icon: 'dumbbell', tier: 'silver', xp: 75, ...countTo(10, workoutCount) },
  { id: 'workouts-25', name: 'Iron Will', description: 'Complete 25 workouts.', icon: 'shield', tier: 'gold', xp: 150, ...countTo(25, workoutCount) },
  { id: 'workouts-50', name: 'Unbreakable', description: 'Complete 50 workouts.', icon: 'crown', tier: 'platinum', xp: 250, ...countTo(50, workoutCount) },
  { id: 'consistency-3w', name: 'Steady Rhythm', description: 'Train at least twice a week for 3 consecutive weeks.', icon: 'calendar-check', tier: 'silver', xp: 100, ...countTo(3, consistentWeeks) },
  { id: 'consistency-8w', name: 'Habit Forged', description: 'Train at least twice a week for 8 consecutive weeks.', icon: 'flame', tier: 'gold', xp: 200, ...countTo(8, consistentWeeks) },
  { id: 'hydration-7', name: 'Tidal Discipline', description: 'Reach your hydration goal 7 days in a row.', icon: 'droplets', tier: 'silver', xp: 75, ...countTo(7, maxConsecutiveHydration) },
  {
    id: 'recovery-5', name: 'Mindful Recovery', description: 'Complete 5 recovery or mobility sessions.', icon: 'heart-pulse', tier: 'bronze', xp: 50,
    ...countTo(5, (c) => c.activities.filter((a) => a.kind === 'recovery' || a.kind === 'mobility').length + c.sessions.filter((s) => s.kind === 'recovery' || s.kind === 'mobility').length),
  },
  { id: 'rest-4', name: 'Balanced Hunter', description: 'Honour 4 rest days with a check-in.', icon: 'moon', tier: 'bronze', xp: 40, ...countTo(4, (c) => c.activities.filter((a) => a.kind === 'rest').length) },
  { id: 'strength-10', name: 'Rising Power', description: 'Improve estimated 1RM on any lift by 10%.', icon: 'trending-up', tier: 'silver', xp: 100, ...countTo(10, (c) => Math.floor(bestStrengthGainPct(c))) },
  { id: 'volume-10k', name: 'Ten Thousand', description: 'Lift a cumulative 10,000 kg.', icon: 'weight', tier: 'silver', xp: 100, ...countTo(10000, (c) => Math.round(c.sessions.reduce((n, s) => n + sessionVolume(s), 0))) },
  { id: 'chronicler', name: 'Chronicler', description: 'Write 10 reflection notes.', icon: 'notebook-pen', tier: 'bronze', xp: 40, ...countTo(10, (c) => c.notes.length) },
  { id: 'level-5', name: 'D-Rank Hunter', description: 'Reach Hunter level 5.', icon: 'star', tier: 'silver', xp: 0, ...countTo(5, (c) => levelFromXp(c.totalXp).level) },
  { id: 'level-12', name: 'C-Rank Hunter', description: 'Reach Hunter level 12.', icon: 'star', tier: 'gold', xp: 0, ...countTo(12, (c) => levelFromXp(c.totalXp).level) },
  // Monthly
  {
    id: 'monthly-consistency', name: 'Monthly Consistency', description: 'Finish a month with ≥80% schedule completion (min. 8 planned days).', icon: 'calendar-range', tier: 'gold', xp: 150, monthly: true,
    check: (c, m) => { const s = monthStats(c, m!); return s.requiredDays >= 8 && s.completionPct >= 80; },
    progress: (c, m) => { const s = monthStats(c, m!); return { value: Math.min(s.completionPct, 80), target: 80, unit: '%' }; },
  },
  {
    id: 'monthly-workouts', name: 'Monthly Grinder', description: 'Complete 8 workouts in a month.', icon: 'swords', tier: 'silver', xp: 100, monthly: true,
    check: (c, m) => c.sessions.filter((s) => s.kind === 'workout' && monthKey(s.date) === m).length >= 8,
    progress: (c, m) => ({ value: Math.min(c.sessions.filter((s) => s.kind === 'workout' && monthKey(s.date) === m).length, 8), target: 8 }),
  },
  {
    id: 'monthly-hydration', name: 'Monthly Hydration', description: 'Reach your hydration goal on 20 days in a month.', icon: 'glass-water', tier: 'silver', xp: 100, monthly: true,
    check: (c, m) => [...c.hydrationByDate.entries()].filter(([d, ml]) => monthKey(d) === m && ml >= c.hydrationGoalMl).length >= 20,
    progress: (c, m) => ({ value: Math.min([...c.hydrationByDate.entries()].filter(([d, ml]) => monthKey(d) === m && ml >= c.hydrationGoalMl).length, 20), target: 20 }),
  },
];

export const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export const achievementKey = (a: AchievementDef, month?: string) => (a.monthly && month ? `${a.id}:${month}` : a.id);

// ─── Loading helpers ────────────────────────────────────────────────────────

/** See computeTrackingStart: days before this never count as missed. */
export async function loadTrackingStart(): Promise<string | undefined> {
  const [profile, firstSession, firstActivity] = await Promise.all([
    db.profile.get('me'), db.sessions.orderBy('date').first(), db.activities.orderBy('date').first(),
  ]);
  return computeTrackingStart(profile?.createdAt, [firstSession?.date, firstActivity?.date].filter((d): d is string => !!d));
}

async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('app');
  if (!s) throw new Error('Settings missing — database not seeded');
  return s;
}

export async function loadDayContext(date: string): Promise<DayContext> {
  const [settings, schedule, sessions, activities, hyd, notes] = await Promise.all([
    getSettings(), db.schedule.toArray(), db.sessions.where('date').equals(date).toArray(),
    db.activities.where('date').equals(date).toArray(), db.hydration.where('date').equals(date).toArray(), db.notes.where('date').equals(date).toArray(),
  ]);
  return {
    date, day: resolveDay(date, schedule).day, sessions, activities,
    hydrationMl: hyd.reduce((a, e) => a + e.amountMl, 0), hydrationGoalMl: settings.hydrationGoalMl, notes,
  };
}

export async function loadWeekContext(date: string): Promise<WeekContext> {
  const ws = weekStart(date);
  const we = addDays(ws, 6);
  const [settings, schedule, sessions, activities, hydration] = await Promise.all([
    getSettings(), db.schedule.toArray(), db.sessions.where('date').between(ws, we, true, true).toArray(),
    db.activities.where('date').between(ws, we, true, true).toArray(), db.hydration.where('date').between(ws, we, true, true).toArray(),
  ]);
  return { weekStart: ws, sessions, activities, hydration, hydrationGoalMl: settings.hydrationGoalMl, schedule };
}

export async function loadAchievementContext(): Promise<AchievementContext> {
  const [settings, schedule, allSessions, activities, allHydration, notes, xp, trackingStart] = await Promise.all([
    getSettings(), db.schedule.toArray(), db.sessions.toArray(), db.activities.toArray(), db.hydration.toArray(), db.notes.toArray(), db.xp.toArray(), loadTrackingStart(),
  ]);
  return {
    sessions: allSessions.filter((s) => s.status === 'completed'), allSessions, activities,
    hydrationByDate: hydrationTotals(allHydration), hydrationGoalMl: settings.hydrationGoalMl,
    notes, totalXp: sumXp(xp), schedule, allHydration, xp, trackingStart,
  };
}

// ─── Sync ───────────────────────────────────────────────────────────────────

export interface SyncResult {
  awarded: { label: string; amount: number }[];
  unlocked: AchievementDef[];
}

/** Reconcile all XP derived from activity on `date`, its week, and achievements. */
export async function syncProgress(date: string): Promise<SyncResult> {
  const result: SyncResult = { awarded: [], unlocked: [] };
  const track = async (cond: boolean, key: string, amount: number, source: XpEvent['source'], label: string, d = date) => {
    if (await reconcileXp(cond, { key, date: d, amount, source, label })) result.awarded.push({ label, amount });
  };

  const ctx = await loadDayContext(date);
  const completed = ctx.sessions.filter((s) => s.status === 'completed');

  // 1. Workout XP — once per day, best session counts (no reward for extra sessions)
  const bestExercises = completed.length ? Math.max(...completed.map(completedExerciseCount)) : 0;
  await track(completed.length > 0, `workout:${date}`, workoutXp(bestExercises), 'workout', 'Session completed');

  // 2. Activity XP — once per day
  const actMinutes = ctx.activities.filter((a) => a.kind !== 'rest').reduce((n, a) => n + a.minutes, 0);
  await track(actMinutes >= XP_RULES.minActivityMinutes, `activity:${date}`, XP_RULES.activity, 'activity', 'Activity logged');

  // 3. Rest check-in — rewarded, never penalised; not stacked on a training day
  const rested = ctx.activities.some((a) => a.kind === 'rest');
  await track(rested && completed.length === 0, `rest:${date}`, XP_RULES.restCheckIn, 'rest', 'Rest day honoured');

  // 4. Daily quests
  const quests = evaluateDailyQuests(ctx);
  for (const q of quests) await track(q.done, `quest:${date}:${q.id}`, q.xp, 'quest', `Quest: ${q.label}`);
  await track(quests.every((q) => q.done), `quest:${date}:all`, XP_RULES.allDailyQuestsBonus, 'quest', 'All daily quests cleared');

  // 5. Weekly missions (dated to the week start)
  const wctx = await loadWeekContext(date);
  for (const m of evaluateWeeklyMissions(wctx)) await track(m.done, `mission:${wctx.weekStart}:${m.id}`, m.xp, 'mission', `Mission: ${m.label}`, wctx.weekStart);

  // 6. Achievements (permanent). Two passes so level-based badges see new XP.
  for (let pass = 0; pass < 2; pass++) {
    const actx = await loadAchievementContext();
    const month = monthKey(date);
    for (const a of ACHIEVEMENTS) {
      const id = achievementKey(a, month);
      if (await db.achievements.get(id)) continue;
      if (!a.check(actx, month)) continue;
      await db.achievements.put({ id, achievementId: a.id, unlockedAt: Date.now(), period: a.monthly ? month : undefined });
      if (a.xp > 0) await awardXp({ key: `achievement:${id}`, date, amount: a.xp, source: 'achievement', label: `Achievement: ${a.name}` });
      result.unlocked.push(a);
    }
  }
  return result;
}

/** Re-sync a set of dates (used after imports or schedule edits). */
export async function resyncDates(dates: string[]): Promise<void> {
  for (const d of [...new Set(dates)].sort()) await syncProgress(d);
}

export { groupByDate };
