import Dexie, { type Table } from 'dexie';
import type {
  ActivityLog, Assessment, PlanProposal, SleepLog, SupplementNote, SystemNotification, Exercise, HydrationEntry, NoteEntry, ScheduleDay, Settings, UnlockedAchievement,
  UserProfile, WorkoutSession, WorkoutTemplate, XpEvent,
} from '../types';

export class AriseDB extends Dexie {
  profile!: Table<UserProfile, string>;
  settings!: Table<Settings, string>;
  exercises!: Table<Exercise, string>;
  templates!: Table<WorkoutTemplate, string>;
  schedule!: Table<ScheduleDay, number>;
  sessions!: Table<WorkoutSession, number>;
  hydration!: Table<HydrationEntry, number>;
  activities!: Table<ActivityLog, number>;
  notes!: Table<NoteEntry, number>;
  xp!: Table<XpEvent, number>;
  achievements!: Table<UnlockedAchievement, string>;
  assessment!: Table<Assessment, string>;
  sleep!: Table<SleepLog, number>;
  proposals!: Table<PlanProposal, string>;
  notifications!: Table<SystemNotification, number>;
  supplementNotes!: Table<SupplementNote, number>;

  constructor(name = 'project-arise') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      settings: 'id',
      exercises: 'id, primaryMuscle, difficulty, type',
      templates: 'id',
      schedule: 'weekday',
      sessions: '++id, date, status, templateId',
      hydration: '++id, date',
      activities: '++id, date, kind',
      notes: '++id, date',
      xp: '++id, &key, date, source',
      achievements: 'id, achievementId, unlockedAt',
    });
    // v2: index session start time for history ordering
    this.version(2).stores({
      sessions: '++id, date, status, templateId, startedAt',
      xp: '++id, &key, date, source, at',
    });
    // v3: intelligence layer — assessment, sleep, plan proposals, notifications, supplement notes
    this.version(3)
      .stores({
        assessment: 'id',
        sleep: '++id, &date',
        proposals: 'id, kind, month, status, createdAt',
        notifications: '++id, at, kind',
        supplementNotes: '++id, at',
      })
      .upgrade(async (tx) => {
        // Existing users predate onboarding: keep their data, mark profile so they are offered (not forced) the assessment.
        await tx.table('profile').toCollection().modify((p: { onboardingComplete?: boolean; units?: string }) => {
          if (p.onboardingComplete === undefined) p.onboardingComplete = false;
          if (!p.units) p.units = 'metric';
        });
      });
  }
}

export const db = new AriseDB();

export const ALL_TABLES = [
  'profile', 'settings', 'exercises', 'templates', 'schedule', 'sessions',
  'hydration', 'activities', 'notes', 'xp', 'achievements',
  'assessment', 'sleep', 'proposals', 'notifications', 'supplementNotes',
] as const;
export type TableName = (typeof ALL_TABLES)[number];
