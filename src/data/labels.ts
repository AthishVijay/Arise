import type { ActivityKind, AgeRange, DayKind, Difficulty, Equipment, ExerciseType, FitnessGoal, ModificationReason, MuscleGroup, Restriction } from '../types';

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps',
  quadriceps: 'Quadriceps', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', core: 'Core',
};
export const MUSCLES = Object.keys(MUSCLE_LABELS) as MuscleGroup[];

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell', dumbbell: 'Dumbbell', machine: 'Machine', cable: 'Cable', bodyweight: 'Bodyweight',
  bench: 'Bench', kettlebell: 'Kettlebell', 'cardio-machine': 'Cardio Machine', mat: 'Mat',
};
export const EQUIPMENT = Object.keys(EQUIPMENT_LABELS) as Equipment[];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
export const TYPE_LABELS: Record<ExerciseType, string> = { compound: 'Compound', isolation: 'Isolation', cardio: 'Cardio', mobility: 'Mobility' };

export const DAY_KIND_LABELS: Record<DayKind, string> = {
  workout: 'Training', recovery: 'Active Recovery', mobility: 'Mobility', optional: 'Optional', rest: 'Rest',
};


export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  walking: 'Walking', cycling: 'Cycling', recreation: 'Recreation / sport', movement: 'General movement',
  recovery: 'Active recovery', mobility: 'Mobility', rest: 'Rest day',
};
/** Activity kinds counted as general physical activity (vs. recovery work) */
export const GENERAL_ACTIVITY: ActivityKind[] = ['walking', 'cycling', 'recreation', 'movement'];

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  general: 'General fitness', strength: 'Strength development', endurance: 'Endurance', sports: 'Sports performance', wellness: 'General wellness',
};
export const AGE_LABELS: Record<AgeRange, string> = {
  '13-15': '13–15', '16-17': '16–17', '18-24': '18–24', '25-34': '25–34', '35-44': '35–44', '45-54': '45–54', '55-64': '55–64', '65+': '65+', undisclosed: 'Prefer not to say',
};
export const RESTRICTION_LABELS: Record<Restriction, string> = {
  knee: 'Knees', 'lower-back': 'Lower back', shoulder: 'Shoulders', wrist: 'Wrists', hip: 'Hips', neck: 'Neck',
};
export const MODIFICATION_LABELS: Record<ModificationReason, string> = {
  fatigue: 'Fatigue', time: 'Time constraints', discomfort: 'Discomfort', equipment: 'Equipment unavailable', preference: 'Preference', other: 'Other',
};
export const LEVEL5_LABELS = ['Very low', 'Low', 'Moderate', 'Good', 'Very good'] as const;
export const FATIGUE_LABELS = ['None', 'Mild', 'Moderate', 'High', 'Very high'] as const;
