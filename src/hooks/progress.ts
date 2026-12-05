import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { evaluateDailyQuests, evaluateWeeklyMissions, loadDayContext, loadTrackingStart, loadWeekContext } from '../services/progress';
import { resolveDay, dayStatus } from '../services/schedule';
import { weekDates } from '../lib/date';
import { groupByDate } from '../services/stats';

export function useDailyQuests(date: string) {
  return useLiveQuery(async () => {
    if (!(await db.settings.get('app'))) return undefined;
    return evaluateDailyQuests(await loadDayContext(date));
  }, [date]);
}

export function useWeeklyMissions(date: string) {
  return useLiveQuery(async () => {
    if (!(await db.settings.get('app'))) return undefined;
    return evaluateWeeklyMissions(await loadWeekContext(date));
  }, [date]);
}

export function useWeekOverview(date: string) {
  return useLiveQuery(async () => {
    const dates = weekDates(date);
    const [schedule, sessions, activities, start] = await Promise.all([
      db.schedule.toArray(),
      db.sessions.where('date').between(dates[0], dates[6], true, true).toArray(),
      db.activities.where('date').between(dates[0], dates[6], true, true).toArray(),
      loadTrackingStart(),
    ]);
    const s = groupByDate(sessions);
    const a = groupByDate(activities);
    return dates.map((d) => {
      const r = resolveDay(d, schedule);
      return { ...r, status: dayStatus(d, r.day.kind, s.get(d) ?? [], a.get(d) ?? [], date, start), sessions: s.get(d) ?? [] };
    });
  }, [date]);
}
