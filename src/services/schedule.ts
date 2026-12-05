import type { ActivityLog, DayKind, ScheduleDay, WorkoutSession } from '../types';
import { isoWeek, parseISODate, toISODate as toLocalISO, today as todayISO } from '../lib/date';

export interface ResolvedDay {
  date: string;
  day: ScheduleDay;
  /** The template to use on this date (A/B alternation resolved) */
  templateId: string | null;
}

/** Resolve the schedule entry for a date. Multiple templates alternate by ISO week. */
export function resolveDay(date: string, schedule: ScheduleDay[]): ResolvedDay {
  const weekday = parseISODate(date).getDay();
  const day =
    schedule.find((d) => d.weekday === weekday) ??
    ({ weekday, kind: 'rest', title: 'Rest Day', templateIds: [], notes: '' } satisfies ScheduleDay);
  let templateId: string | null = null;
  if (day.templateIds.length === 1) templateId = day.templateIds[0];
  else if (day.templateIds.length > 1) templateId = day.templateIds[isoWeek(date) % day.templateIds.length];
  return { date, day, templateId };
}

/** Kinds that count toward completion percentage. Rest and optional days never count against you. */
export const REQUIRED_KINDS: DayKind[] = ['workout', 'recovery', 'mobility'];

/** 'inactive' = before the user started tracking; never counts as missed. */
export type DayStatus = 'done' | 'modified' | 'missed' | 'pending' | 'rest' | 'optional' | 'future' | 'bonus' | 'inactive';

export function isDayFulfilled(kind: DayKind, sessions: WorkoutSession[], activities: ActivityLog[]): boolean {
  const completed = sessions.filter((s) => s.status === 'completed');
  switch (kind) {
    case 'workout':
      return completed.some((s) => s.kind === 'workout');
    case 'recovery':
    case 'mobility':
      return completed.length > 0 || activities.some((a) => a.kind !== 'rest');
    case 'optional':
      return completed.length > 0 || activities.some((a) => a.kind !== 'rest');
    case 'rest':
      return activities.some((a) => a.kind === 'rest');
  }
}

export function dayStatus(
  date: string,
  kind: DayKind,
  sessions: WorkoutSession[],
  activities: ActivityLog[],
  now = todayISO(),
  trackingStart?: string,
): DayStatus {
  const fulfilled = isDayFulfilled(kind, sessions, activities);
  if (trackingStart && date < trackingStart && !fulfilled) return 'inactive';
  if (kind === 'rest') return sessions.some((s) => s.status === 'completed') ? 'bonus' : 'rest';
  if (kind === 'optional') return fulfilled ? 'bonus' : date > now ? 'future' : 'optional';
  if (fulfilled) return sessions.some((s) => s.status === 'completed' && s.modification) ? 'modified' : 'done';
  if (date > now) return 'future';
  if (date === now) return 'pending';
  return 'missed';
}

/** First day the user should be held to their schedule: the earlier of
 *  profile creation and the oldest logged session/activity (covers imports). */
export function computeTrackingStart(createdAt: number | undefined, dates: string[]): string | undefined {
  const candidates = [...dates];
  if (createdAt) candidates.push(toLocalISO(new Date(createdAt)));
  return candidates.length ? candidates.sort()[0] : undefined;
}
