import type { ActivityLog, HydrationEntry, ScheduleDay, WorkoutSession, XpEvent } from '../types';
import { datesInRange, monthBounds, today as todayISO } from '../lib/date';
import { dayStatus, REQUIRED_KINDS, resolveDay, type DayStatus } from './schedule';
import { completedExerciseCount, completedSetCount, sessionVolume } from './records';

export function groupByDate<T extends { date: string }>(rows: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const r of rows) {
    const list = m.get(r.date);
    if (list) list.push(r);
    else m.set(r.date, [r]);
  }
  return m;
}

export function hydrationTotals(entries: HydrationEntry[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of entries) m.set(e.date, (m.get(e.date) ?? 0) + e.amountMl);
  return m;
}

export interface CalendarDay {
  date: string;
  status: DayStatus;
  title: string;
  kind: ScheduleDay['kind'];
}

export interface MonthStats {
  calendar: CalendarDay[];
  requiredDays: number;
  completedRequired: number;
  completionPct: number;
  workoutsCompleted: number;
  exercisesCompleted: number;
  setsCompleted: number;
  volumeKg: number;
  activeMinutes: number;
  xpEarned: number;
  xpByDay: { date: string; xp: number }[];
  hydrationByDay: { date: string; ml: number }[];
  hydrationGoalDays: number;
  avgHydrationMl: number;
  longestStreak: number;
}

export interface StatsInput {
  monthKey: string;
  schedule: ScheduleDay[];
  sessions: WorkoutSession[];
  activities: ActivityLog[];
  hydration: HydrationEntry[];
  xp: XpEvent[];
  hydrationGoalMl: number;
  now?: string;
  /** days before this are neutral (see computeTrackingStart) */
  trackingStart?: string;
}

/** Pure monthly statistics calculation. Completion % only counts required days up to today. */
export function computeMonthStats(input: StatsInput): MonthStats {
  const now = input.now ?? todayISO();
  const { start, end } = monthBounds(input.monthKey);
  const dates = datesInRange(start, end);
  const inMonth = <T extends { date: string }>(r: T) => r.date >= start && r.date <= end;

  const sessions = input.sessions.filter(inMonth);
  const activities = input.activities.filter(inMonth);
  const sessionsByDate = groupByDate(sessions);
  const actsByDate = groupByDate(activities);
  const hyd = hydrationTotals(input.hydration.filter(inMonth));
  const xpByDate = new Map<string, number>();
  for (const e of input.xp.filter(inMonth)) xpByDate.set(e.date, (xpByDate.get(e.date) ?? 0) + e.amount);

  let requiredDays = 0;
  let completedRequired = 0;
  let streak = 0;
  let longestStreak = 0;
  const calendar: CalendarDay[] = dates.map((date) => {
    const { day } = resolveDay(date, input.schedule);
    const status = dayStatus(date, day.kind, sessionsByDate.get(date) ?? [], actsByDate.get(date) ?? [], now, input.trackingStart);
    if (REQUIRED_KINDS.includes(day.kind) && date <= now && status !== 'inactive') {
      // today counts only once fulfilled, so the % isn't penalised mid-day
      const ok = status === 'done' || status === 'modified';
      if (date < now || ok) requiredDays++;
      if (ok) completedRequired++;
    }
    // streak: consecutive days that are not "missed" (rest days keep the streak alive)
    if (date <= now) {
      if (status === 'done' || status === 'modified' || status === 'bonus') streak++;
      else if (status === 'missed') streak = 0;
      longestStreak = Math.max(longestStreak, streak);
    }
    return { date, status, title: day.title, kind: day.kind };
  });

  const completed = sessions.filter((s) => s.status === 'completed');
  const hydrationByDay = dates.map((date) => ({ date, ml: hyd.get(date) ?? 0 }));
  const loggedHydDays = hydrationByDay.filter((d) => d.ml > 0);

  return {
    calendar,
    requiredDays,
    completedRequired,
    completionPct: requiredDays === 0 ? 0 : Math.round((completedRequired / requiredDays) * 100),
    workoutsCompleted: completed.length,
    exercisesCompleted: completed.reduce((n, s) => n + completedExerciseCount(s), 0),
    setsCompleted: completed.reduce((n, s) => n + completedSetCount(s), 0),
    volumeKg: Math.round(completed.reduce((n, s) => n + sessionVolume(s), 0)),
    activeMinutes:
      Math.round(completed.reduce((n, s) => n + s.elapsedSeconds, 0) / 60) +
      activities.filter((a) => a.kind !== 'rest').reduce((n, a) => n + a.minutes, 0),
    xpEarned: [...xpByDate.values()].reduce((a, b) => a + b, 0),
    xpByDay: dates.map((date) => ({ date, xp: xpByDate.get(date) ?? 0 })),
    hydrationByDay,
    hydrationGoalDays: hydrationByDay.filter((d) => d.ml >= input.hydrationGoalMl).length,
    avgHydrationMl: loggedHydDays.length ? Math.round(loggedHydDays.reduce((a, d) => a + d.ml, 0) / loggedHydDays.length) : 0,
    longestStreak,
  };
}

export interface RangeCompletion {
  days: CalendarDay[];
  required: number;
  completed: number;
  modified: number;
  missed: number;
  restDays: number;
  pct: number;
}

/** Completion over an arbitrary date range (planned rest days are never missed). */
export function rangeCompletion(
  start: string, end: string, schedule: ScheduleDay[], sessions: WorkoutSession[], activities: ActivityLog[], now: string, trackingStart?: string,
): RangeCompletion {
  const s = groupByDate(sessions.filter((x) => x.date >= start && x.date <= end));
  const a = groupByDate(activities.filter((x) => x.date >= start && x.date <= end));
  let required = 0, completed = 0, modified = 0, missed = 0, restDays = 0;
  const days = datesInRange(start, end).map((date) => {
    const { day } = resolveDay(date, schedule);
    const status = dayStatus(date, day.kind, s.get(date) ?? [], a.get(date) ?? [], now, trackingStart);
    if (day.kind === 'rest' && date <= now && status !== 'inactive') restDays++;
    if (REQUIRED_KINDS.includes(day.kind) && date <= now && status !== 'inactive') {
      const ok = status === 'done' || status === 'modified';
      if (date < now || ok) required++;
      if (ok) completed++;
      if (status === 'modified') modified++;
      if (status === 'missed') missed++;
    }
    return { date, status, title: day.title, kind: day.kind };
  });
  return { days, required, completed, modified, missed, restDays, pct: required ? Math.round((completed / required) * 100) : 0 };
}
