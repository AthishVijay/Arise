// ─── Domain types for Project Arise ─────────────────────────────────────────

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quadriceps'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'bench'
  | 'kettlebell'
  | 'cardio-machine'
  | 'mat';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type ExerciseType = 'compound' | 'isolation' | 'cardio' | 'mobility';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
export type EquipmentAccess = 'full-gym' | 'home-dumbbells' | 'bodyweight';

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  muscles: MuscleGroup[];
  equipment: Equipment[];
  difficulty: Difficulty;
  type: ExerciseType;
  /** Default prescription */
  sets: number;
  reps: string; // e.g. "8–10" or "30 s"
  restSeconds: number;
  instructions: string[];
  safety: string[];
  /** Key used by the tutorial animation system (2nd spec). */
  tutorialRef: string;
  /** Whether load (kg) is tracked for this movement */
  tracksWeight: boolean;
  custom?: boolean;
}

export type DayKind = 'workout' | 'recovery' | 'mobility' | 'optional' | 'rest';

export interface PlannedExercise {
  /** stable id for ordering within a template */
  uid: string;
  exerciseId: string;
  sets: number;
  reps: string;
  restSeconds: number;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  description: string;
  /** What kind of session this template produces */
  kind: 'workout' | 'recovery' | 'mobility';
  exercises: PlannedExercise[];
}

export interface ScheduleDay {
  weekday: number; // 0 = Sunday … 6 = Saturday
  kind: DayKind;
  title: string;
  /** Template ids; if 2+, they alternate week-to-week */
  templateIds: string[];
  notes: string;
}

export interface SetLog {
  reps: number | null;
  weight: number | null; // kg
  done: boolean;
}

export interface ExerciseLog {
  uid: string;
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  restSeconds: number;
  sets: SetLog[];
  notes: string;
}

export interface WorkoutSession {
  id?: number;
  date: string; // YYYY-MM-DD
  templateId: string | null;
  title: string;
  kind: DayKind;
  startedAt: number;
  endedAt: number | null;
  /** accumulated active seconds (timer can pause) */
  elapsedSeconds: number;
  status: 'active' | 'completed' | 'abandoned';
  exercises: ExerciseLog[];
  notes: string;
  /** Set when the user reports the session deviated from the plan */
  modification?: SessionModification | null;
  updatedAt?: number;
}

export type ModificationReason = 'fatigue' | 'time' | 'discomfort' | 'equipment' | 'preference' | 'other';
export interface SessionModification {
  reason: ModificationReason;
  note: string;
}

export interface HydrationEntry {
  id?: number;
  date: string;
  amountMl: number;
  at: number;
}

export interface ActivityLog {
  id?: number;
  date: string;
  kind: ActivityKind;
  minutes: number;
  note: string;
  at: number;
  distanceKm?: number | null;
  updatedAt?: number;
}

export type ActivityKind = 'walking' | 'cycling' | 'recreation' | 'movement' | 'recovery' | 'mobility' | 'rest';

export interface NoteEntry {
  id?: number;
  date: string;
  text: string;
  at: number;
  /** reflection (training) or wellness (general wellbeing) */
  category?: 'reflection' | 'wellness';
  updatedAt?: number;
}

export type XpSource =
  | 'workout'
  | 'exercise'
  | 'activity'
  | 'hydration'
  | 'quest'
  | 'mission'
  | 'achievement'
  | 'rest';

export interface XpEvent {
  id?: number;
  /** Unique key that prevents duplicate awards, e.g. "workout:2026-12-05" */
  key: string;
  date: string;
  amount: number;
  source: XpSource;
  label: string;
  at: number;
}

export interface UnlockedAchievement {
  id: string; // achievement definition id (+ period suffix for monthly)
  achievementId: string;
  unlockedAt: number;
  period?: string; // e.g. "2026-12" for monthly achievements
}

export interface UserProfile {
  id: 'me';
  name: string;
  experience: ExperienceLevel;
  equipment: EquipmentAccess;
  bodyweightKg: number | null;
  createdAt: number;
  heightCm?: number | null;
  ageRange?: AgeRange | null;
  units?: UnitSystem;
  onboardingComplete?: boolean;
}

export type UnitSystem = 'metric' | 'imperial';
export type AgeRange = '13-15' | '16-17' | '18-24' | '25-34' | '35-44' | '45-54' | '55-64' | '65+' | 'undisclosed';
export type FitnessGoal = 'general' | 'strength' | 'endurance' | 'sports' | 'wellness';
export type Level5 = 1 | 2 | 3 | 4 | 5;
export type Restriction = 'knee' | 'lower-back' | 'shoulder' | 'wrist' | 'hip' | 'neck';

/** Onboarding answers. Every field is optional; null/empty = skipped. */
export interface Assessment {
  id: 'me';
  // basic
  background: string;
  // goals
  goals: FitnessGoal[];
  // experience
  gymExperience: 'none' | 'under-6m' | '6-24m' | '2y+' | null;
  currentFrequency: number | null; // sessions/week now
  familiarExercises: string[];
  dislikedExercises: string[];
  sessionMinutes: 30 | 45 | 60 | 75 | null;
  // gym
  equipment: Equipment[];
  gymAccess: 'commercial' | 'home' | 'school' | 'outdoor' | null;
  availableDays: number[]; // weekdays 0-6
  environment: 'busy' | 'quiet' | 'varies' | null;
  trainerAvailable: boolean | null;
  // sleep & recovery
  bedtime: string | null; // HH:MM
  wakeTime: string | null;
  sleepHours: number | null;
  sleepQuality: Level5 | null;
  morningEnergy: Level5 | null;
  fatigue: Level5 | null;
  restPreference: 'complete' | 'active' | 'mixed' | null;
  // lifestyle
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | null;
  walking: 'rarely' | 'some' | 'daily' | null;
  schedule: 'day' | 'evening' | 'shift' | 'variable' | null;
  activityPreferences: string[];
  routine: string;
  // health (all optional)
  restrictions: Restriction[];
  injuries: string;
  limitations: string;
  professionalGuidance: string;
  updatedAt: number;
}

export interface SleepLog {
  id?: number;
  /** the date of the morning you woke up */
  date: string;
  bedtime: string | null; // HH:MM
  wakeTime: string | null;
  durationMin: number;
  quality: Level5 | null;
  energy: Level5 | null;
  fatigue: Level5 | null;
  note: string;
  at: number;
  updatedAt?: number;
}

export interface PlanRationale {
  type: 'fact' | 'recommendation';
  text: string;
}

export type SuggestionType = 'maintain' | 'reduce-volume' | 'increase-volume' | 'add-recovery' | 'replace-disliked' | 'replace-skipped' | 'consistency';
export interface PlanSuggestion {
  id: string;
  type: SuggestionType;
  title: string;
  explanation: string;
  evidence: string[];
  accepted: boolean;
  /** exercise replacements: uid → new exercise id */
  replacements?: { templateId: string; uid: string; exerciseId: string }[];
  /** set deltas applied to all exercises of affected templates */
  setDelta?: number;
  /** schedule changes: weekday → new kind/title/templates */
  scheduleChanges?: { weekday: number; kind: DayKind; title: string; templateIds: string[] }[];
}

export interface PlanProposal {
  id: string;
  kind: 'initial' | 'monthly';
  /** month the plan is for (YYYY-MM) */
  month: string;
  createdAt: number;
  status: 'pending' | 'approved' | 'dismissed';
  decidedAt?: number;
  schedule: ScheduleDay[];
  templates: WorkoutTemplate[];
  rationale: PlanRationale[];
  suggestions: PlanSuggestion[];
}

export type NotificationKind = 'quest' | 'evaluation' | 'training' | 'recovery' | 'achievement' | 'info';
export interface SystemNotification {
  id?: number;
  kind: NotificationKind;
  title: string;
  message: string;
  at: number;
  read: boolean;
}

export interface SupplementNote {
  id?: number;
  product: string;
  note: string;
  source: 'personal' | 'professional';
  at: number;
  updatedAt?: number;
}

export interface Settings {
  id: 'app';
  hydrationGoalMl: number;
  quickAddMl: number[];
  remindersEnabled: boolean;
  reminderIntervalMin: number;
  reminderStartHour: number;
  reminderEndHour: number;
  weightUnit: 'kg' | 'lb';
  sidebarCollapsed: boolean;
  defaultRestSeconds: number;
  reducedMotion: 'system' | 'on' | 'off';
}

export interface PersonalRecord {
  exerciseId: string;
  weight: number;
  reps: number;
  date: string;
  /** estimated 1RM via Epley */
  e1rm: number;
}
