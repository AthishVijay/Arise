import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { levelFromXp, sumXp } from '../services/xp';
import { today as todayISO } from '../lib/date';
import { EXERCISE_MAP } from '../data/exercises';
import type { Exercise } from '../types';

export const useSettings = () => useLiveQuery(() => db.settings.get('app'));
export const useProfile = () => useLiveQuery(() => db.profile.get('me'));
export const useSchedule = () => useLiveQuery(() => db.schedule.toArray());
export const useTemplates = () => useLiveQuery(() => db.templates.toArray());
export const useExercises = () => useLiveQuery(() => db.exercises.orderBy('primaryMuscle').toArray());

export function useExerciseMap(): Map<string, Exercise> {
  const list = useExercises();
  return list ? new Map(list.map((e) => [e.id, e])) : EXERCISE_MAP;
}

export function useLevel() {
  return useLiveQuery(async () => levelFromXp(sumXp(await db.xp.toArray())));
}

/** Current local date; updates after midnight. */
export function useToday(): string {
  const [d, setD] = useState(todayISO);
  useEffect(() => {
    const t = setInterval(() => setD(todayISO()), 30_000);
    return () => clearInterval(t);
  }, []);
  return d;
}

export function useHydrationTotal(date: string) {
  return useLiveQuery(async () => (await db.hydration.where('date').equals(date).toArray()).reduce((a, e) => a + e.amountMl, 0), [date]);
}
