import type { PlannedExercise, ScheduleDay, Settings, UserProfile, WorkoutTemplate } from '../types';
import { EXERCISE_MAP } from './exercises';

let uidCounter = 0;
export const newUid = () => `${Date.now().toString(36)}-${(uidCounter++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export function plan(exerciseId: string): PlannedExercise {
  const ex = EXERCISE_MAP.get(exerciseId);
  if (!ex) throw new Error(`Unknown exercise ${exerciseId}`);
  return { uid: newUid(), exerciseId, sets: ex.sets, reps: ex.reps, restSeconds: ex.restSeconds };
}

/** Beginner full-body templates: 6 movements, ~14–16 working sets, ~45–60 min. */
export const DEFAULT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'full-body-a',
    name: 'Full Body A',
    description: 'Squat pattern, horizontal press, vertical pull, hinge, core.',
    kind: 'workout',
    exercises: ['goblet-squat', 'machine-chest-press', 'lat-pulldown', 'db-rdl', 'face-pull', 'plank'].map(plan),
  },
  {
    id: 'full-body-b',
    name: 'Full Body B',
    description: 'Leg press, overhead press, horizontal row, hamstrings, arms, core.',
    kind: 'workout',
    exercises: ['leg-press', 'db-shoulder-press', 'seated-cable-row', 'seated-leg-curl', 'triceps-pushdown', 'dead-bug'].map(plan),
  },
  {
    id: 'mobility-light-cardio',
    name: 'Mobility & Light Cardio',
    description: 'Easy cardio followed by gentle mobility work.',
    kind: 'mobility',
    exercises: ['stationary-bike', 'cat-cow', 'thoracic-rotation', 'hip-flexor-stretch', 'bird-dog'].map(plan),
  },
  {
    id: 'active-recovery',
    name: 'Active Recovery',
    description: 'Low-intensity walking and light mobility.',
    kind: 'recovery',
    exercises: ['incline-walk', 'cat-cow', 'hip-flexor-stretch'].map(plan),
  },
];

export const DEFAULT_SCHEDULE: ScheduleDay[] = [
  { weekday: 1, kind: 'workout', title: 'Full Body A', templateIds: ['full-body-a'], notes: '' },
  { weekday: 2, kind: 'recovery', title: 'Active Recovery', templateIds: ['active-recovery'], notes: '20–30 min easy walk.' },
  { weekday: 3, kind: 'workout', title: 'Full Body B', templateIds: ['full-body-b'], notes: '' },
  { weekday: 4, kind: 'mobility', title: 'Mobility & Light Cardio', templateIds: ['mobility-light-cardio'], notes: '' },
  { weekday: 5, kind: 'workout', title: 'Full Body A / B', templateIds: ['full-body-a', 'full-body-b'], notes: 'Alternates each week.' },
  { weekday: 6, kind: 'optional', title: 'Optional Recreation', templateIds: [], notes: 'Hiking, sport, swimming — anything fun.' },
  { weekday: 0, kind: 'rest', title: 'Rest Day', templateIds: [], notes: 'Recovery is part of training.' },
];

export const DEFAULT_PROFILE: UserProfile = {
  id: 'me',
  name: 'Hunter',
  experience: 'beginner',
  equipment: 'full-gym',
  bodyweightKg: null,
  createdAt: Date.now(),
  heightCm: null,
  ageRange: null,
  units: 'metric',
  onboardingComplete: false,
};

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  hydrationGoalMl: 2500,
  quickAddMl: [250, 500, 750],
  remindersEnabled: false,
  reminderIntervalMin: 90,
  reminderStartHour: 9,
  reminderEndHour: 21,
  weightUnit: 'kg',
  sidebarCollapsed: false,
  defaultRestSeconds: 90,
  reducedMotion: 'system',
};

/** Safety bounds for hydration */
export const HYDRATION_LIMITS = { minGoal: 1000, maxGoal: 4000, maxSingleEntry: 1000, dailyCaution: 5000 };
