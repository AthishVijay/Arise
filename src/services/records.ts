import type { PersonalRecord, WorkoutSession } from '../types';

/** Epley estimated one-rep max */
export function epley(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

/** Best set (by e1RM) per exercise across completed sessions. */
export function personalRecords(sessions: WorkoutSession[]): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    for (const ex of s.exercises) {
      for (const set of ex.sets) {
        if (!set.done || !set.weight || !set.reps) continue;
        const e1rm = epley(set.weight, set.reps);
        const cur = best.get(ex.exerciseId);
        if (!cur || e1rm > cur.e1rm) best.set(ex.exerciseId, { exerciseId: ex.exerciseId, weight: set.weight, reps: set.reps, date: s.date, e1rm });
      }
    }
  }
  return [...best.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** Best e1RM per session date for one exercise (strength progression). */
export function strengthSeries(sessions: WorkoutSession[], exerciseId: string): { date: string; e1rm: number; weight: number; reps: number }[] {
  const out: { date: string; e1rm: number; weight: number; reps: number }[] = [];
  for (const s of [...sessions].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    if (s.status !== 'completed') continue;
    let top: { e1rm: number; weight: number; reps: number } | null = null;
    for (const ex of s.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const set of ex.sets) {
        if (!set.done || !set.weight || !set.reps) continue;
        const e1rm = epley(set.weight, set.reps);
        if (!top || e1rm > top.e1rm) top = { e1rm, weight: set.weight, reps: set.reps };
      }
    }
    if (top) out.push({ date: s.date, ...top });
  }
  return out;
}

export function sessionVolume(s: WorkoutSession): number {
  return s.exercises.reduce((sum, ex) => sum + ex.sets.reduce((a, set) => a + (set.done && set.weight && set.reps ? set.weight * set.reps : 0), 0), 0);
}

export function completedExerciseCount(s: WorkoutSession): number {
  return s.exercises.filter((ex) => ex.sets.length > 0 && ex.sets.every((set) => set.done)).length;
}

export function completedSetCount(s: WorkoutSession): number {
  return s.exercises.reduce((n, ex) => n + ex.sets.filter((x) => x.done).length, 0);
}
