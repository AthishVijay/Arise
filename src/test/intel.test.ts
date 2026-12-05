import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/db';
import type { Assessment, PlanProposal, SleepLog, UserProfile, WorkoutSession } from '../types';
import { resetAllData, exportData, importData, validateBackup, deleteEverything } from '../services/backup';
import { ensureSeeded } from '../db/seed';
import { EMPTY_ASSESSMENT, isMinor, loadAssessment, saveAssessment, validateAssessment, validateProfileBasics } from '../services/assessment';
import { generatePlan, spreadDays, availableEquipment, RESTRICTION_AVOID } from '../services/planGenerator';
import { applySuggestions, approveProposal, createInitialProposal, deriveSuggestions, dismissProposal, ensureMonthlyEvaluation, type SuggestionContext } from '../services/proposals';
import { compareSleepWithTraining, deleteSleep, logSleep, meanClock, sleepDuration, sleepStats, validateSleep, fromMinutes } from '../services/sleep';
import { analyzeActivity, analyzeAll, analyzeConsistency, analyzeProgression, analyzeRecovery, analyzeWellness, monthWindows, rollingWindows, type AnalysisInput } from '../services/analysis';
import { buildMonthlyReport, reportToMarkdown, type ReportInput } from '../services/report';
import { HEADLINES, notify, markAllRead } from '../services/notifications';
import { startSession, completeSession, detectDeviation } from '../services/workout';
import { logActivity, updateActivity, addNote, updateNote } from '../services/journal';
import { addWater, updateWater } from '../services/hydration';
import { addSupplementNote, updateSupplementNote, validateSupplementNote } from '../services/supplements';
import { dayStatus } from '../services/schedule';
import { rangeCompletion } from '../services/stats';
import { EXERCISES, EXERCISE_MAP } from '../data/exercises';
import { DEFAULT_PROFILE, DEFAULT_SCHEDULE, DEFAULT_TEMPLATES } from '../data/defaults';
import { addDays, datesInRange } from '../lib/date';
import { fromDisplayWeight, toDisplayWeight, formatWeight } from '../lib/units';

beforeEach(async () => {
  await resetAllData();
});

const profile = (p: Partial<UserProfile> = {}): UserProfile => ({ ...DEFAULT_PROFILE, createdAt: Date.now(), ...p });
const assess = (a: Partial<Assessment> = {}): Assessment => ({ ...EMPTY_ASSESSMENT, ...a });
let sid = 1;
function session(date: string, ex: { id: string; weight?: number | null; reps: number; done?: boolean; sets?: number }[], extra: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: sid++, date, templateId: null, title: 'Test', kind: 'workout', startedAt: Date.parse(date), endedAt: Date.parse(date) + 3600e3, elapsedSeconds: 3600, status: 'completed', notes: '',
    exercises: ex.map((e, i) => ({ uid: `u${i}`, notes: '', exerciseId: e.id, targetSets: e.sets ?? 3, targetReps: '10', restSeconds: 60, sets: Array.from({ length: e.sets ?? 3 }, () => ({ reps: e.reps, weight: e.weight ?? null, done: e.done ?? true })) })),
    ...extra,
  };
}
const sleepLog = (date: string, durationMin: number, extra: Partial<SleepLog> = {}): SleepLog => ({ date, bedtime: null, wakeTime: null, durationMin, quality: null, energy: null, fatigue: null, note: '', at: Date.parse(date), ...extra });
const baseInput = (over: Partial<AnalysisInput> = {}): AnalysisInput => ({
  sessions: [], activities: [], sleep: [], hydration: [], notes: [], schedule: DEFAULT_SCHEDULE, hydrationGoalMl: 2500, now: '2026-12-31', trackingStart: '2026-10-01',
  exerciseName: (id) => EXERCISE_MAP.get(id)?.name ?? id, ...over,
});

// ─── Onboarding persistence ────────────────────────────────────────────────
describe('onboarding & profile', () => {
  it('persists a partial assessment and reloads it with defaults for skipped answers', async () => {
    await saveAssessment(assess({ goals: ['strength'], availableDays: [1, 3], sleepHours: 7 }));
    const a = await loadAssessment();
    expect(a.goals).toEqual(['strength']);
    expect(a.availableDays).toEqual([1, 3]);
    expect(a.gymExperience).toBeNull(); // skipped
    expect(a.restrictions).toEqual([]);
    expect(a.updatedAt).toBeGreaterThan(0);
  });
  it('allows every question to be skipped', () => {
    expect(validateAssessment(EMPTY_ASSESSMENT)).toEqual([]);
  });
  it('rejects implausible values', async () => {
    expect(validateAssessment(assess({ sleepHours: 30 }))).not.toEqual([]);
    expect(validateAssessment(assess({ bedtime: '25:00' }))).not.toEqual([]);
    await expect(saveAssessment(assess({ currentFrequency: 99 }))).rejects.toThrow();
  });
  it('validates profile basics and edits persist', async () => {
    expect(validateProfileBasics({ name: '', heightCm: null, bodyweightKg: null })).not.toEqual([]);
    expect(validateProfileBasics({ name: 'A', heightCm: 300 })).not.toEqual([]);
    expect(validateProfileBasics({ name: 'Jin', heightCm: 175, bodyweightKg: 70 })).toEqual([]);
    await db.profile.update('me', { ageRange: '16-17', units: 'imperial' });
    const p = await db.profile.get('me');
    expect(p?.ageRange).toBe('16-17');
    expect(isMinor(p?.ageRange)).toBe(true);
    expect(isMinor('18-24')).toBe(false);
  });
  it('new profiles start with onboarding pending', async () => {
    expect((await db.profile.get('me'))?.onboardingComplete).toBe(false);
  });
  it('converts weights without losing the stored kg value', () => {
    expect(toDisplayWeight(100, 'imperial')).toBe(220.5);
    expect(fromDisplayWeight(220.5, 'imperial')).toBeCloseTo(100, 1);
    expect(formatWeight(20, 'metric')).toBe('20 kg');
  });
});

// ─── Plan generation ───────────────────────────────────────────────────────
describe('personalised plan generator', () => {
  const ctx = (a: Partial<Assessment>, p: Partial<UserProfile> = {}) => ({ assessment: assess(a), profile: profile(p), exercises: EXERCISES });

  it('only schedules workouts on available days and keeps a full rest day', () => {
    const plan = generatePlan(ctx({ gymExperience: '6-24m', availableDays: [1, 2, 4, 5], equipment: ['dumbbell', 'machine', 'cable', 'bench'] }));
    const workoutDays = plan.schedule.filter((d) => d.kind === 'workout').map((d) => d.weekday);
    expect(workoutDays.every((d) => [1, 2, 4, 5].includes(d))).toBe(true);
    expect(workoutDays.length).toBe(4);
    expect(plan.schedule.some((d) => d.kind === 'rest')).toBe(true);
    expect(plan.schedule).toHaveLength(7);
  });
  it('only uses exercises possible with the selected equipment', () => {
    const a = assess({ equipment: ['dumbbell', 'bench'] });
    const plan = generatePlan({ assessment: a, profile: profile(), exercises: EXERCISES });
    const allowed = new Set(availableEquipment(a, profile()));
    for (const t of plan.templates) for (const e of t.exercises) expect(EXERCISE_MAP.get(e.exerciseId)!.equipment.every((q) => allowed.has(q))).toBe(true);
  });
  it('excludes disliked exercises and avoids flagged areas', () => {
    const plan = generatePlan(ctx({ dislikedExercises: ['goblet-squat', 'lat-pulldown'], restrictions: ['knee', 'shoulder'] }));
    const ids = plan.templates.flatMap((t) => t.exercises.map((e) => e.exerciseId));
    expect(ids).not.toContain('goblet-squat');
    expect(ids).not.toContain('lat-pulldown');
    for (const id of [...RESTRICTION_AVOID.knee, ...RESTRICTION_AVOID.shoulder]) expect(ids).not.toContain(id);
    expect(plan.rationale.some((r) => r.type === 'recommendation' && /qualified professional/.test(r.text))).toBe(true);
  });
  it('applies under-18 safeguards', () => {
    const plan = generatePlan(ctx({ gymExperience: '2y+', availableDays: [0, 1, 2, 3, 4, 5, 6] }, { ageRange: '13-15' }));
    expect(plan.schedule.filter((d) => d.kind === 'workout').length).toBeLessThanOrEqual(3);
    const ids = plan.templates.flatMap((t) => t.exercises.map((e) => e.exerciseId));
    expect(ids).not.toContain('barbell-back-squat');
    const text = plan.rationale.map((r) => r.text).join(' ');
    expect(text).toMatch(/does not provide weight-loss, body-composition, calorie or supplement guidance/);
    expect(text).not.toMatch(/calorie target|lose weight|fat loss/i);
  });
  it('reduces frequency when the user reports poor recovery', () => {
    const base = generatePlan(ctx({ gymExperience: '6-24m', availableDays: [1, 2, 3, 4, 5] }));
    const tired = generatePlan(ctx({ gymExperience: '6-24m', availableDays: [1, 2, 3, 4, 5], sleepHours: 5 }));
    const n = (p: typeof base) => p.schedule.filter((d) => d.kind === 'workout').length;
    expect(n(tired)).toBe(n(base) - 1);
  });
  it('separates facts from recommendations and invents no facts', () => {
    const empty = generatePlan(ctx({}));
    const facts = empty.rationale.filter((r) => r.type === 'fact');
    expect(facts).toHaveLength(1);
    expect(facts[0].text).toMatch(/Few assessment answers/);
    const full = generatePlan(ctx({ goals: ['endurance'], sessionMinutes: 30 }));
    expect(full.rationale.filter((r) => r.type === 'fact').map((r) => r.text).join(' ')).toMatch(/Endurance.*30 minutes/s);
  });
  it('fits volume to the preferred session length', () => {
    const short = generatePlan(ctx({ sessionMinutes: 30 }));
    for (const t of short.templates.filter((x) => x.kind === 'workout')) expect(t.exercises.reduce((n, e) => n + e.sets, 0)).toBeLessThanOrEqual(10);
  });
  it('spreads training days to avoid back-to-back sessions', () => {
    expect(spreadDays([1, 2, 3, 4, 5], 3)).toEqual([1, 3, 5]);
    expect(spreadDays([1, 2], 3)).toEqual([1, 2]);
  });
  it('initial proposal needs approval before replacing the plan', async () => {
    await saveAssessment(assess({ availableDays: [2, 4, 6] }));
    const before = await db.schedule.toArray();
    const id = await createInitialProposal();
    expect(await db.schedule.toArray()).toEqual(before); // untouched
    await approveProposal(id);
    const after = await db.schedule.toArray();
    expect(after.filter((d) => d.kind === 'workout').map((d) => d.weekday).sort()).toEqual([2, 4, 6]);
    expect((await db.proposals.get(id))?.status).toBe('approved');
    expect((await db.profile.get('me'))?.onboardingComplete).toBe(true);
  });
  it('dismissing keeps the current plan', async () => {
    const before = await db.schedule.toArray();
    const id = await createInitialProposal();
    await dismissProposal(id);
    expect(await db.schedule.toArray()).toEqual(before);
    expect((await db.proposals.get(id))?.status).toBe('dismissed');
  });
});

// ─── Logging & editing ─────────────────────────────────────────────────────
describe('daily logging', () => {
  it('records a modified session and classifies the day as modified', async () => {
    const id = await startSession('2026-11-30', 'full-body-a');
    const s = (await db.sessions.get(id))!;
    s.exercises[0].sets = s.exercises[0].sets.map((x) => ({ ...x, done: true, reps: 8, weight: 20 }));
    expect(detectDeviation(s, DEFAULT_TEMPLATES.find((t) => t.id === 'full-body-a')).length).toBeGreaterThan(0);
    await completeSession(s, { reason: 'fatigue', note: 'slept badly' });
    const saved = (await db.sessions.get(id))!;
    expect(saved.modification?.reason).toBe('fatigue');
    expect(saved.updatedAt).toBeGreaterThan(0);
    expect(dayStatus('2026-11-30', 'workout', [saved], [], '2026-12-01')).toBe('modified');
    const r = rangeCompletion('2026-11-30', '2026-11-30', DEFAULT_SCHEDULE, [saved], [], '2026-12-01');
    expect(r.completed).toBe(1);
    expect(r.modified).toBe(1);
  });
  it('planned rest days are never missed', () => {
    const r = rangeCompletion('2026-11-30', '2026-12-06', DEFAULT_SCHEDULE, [], [], '2026-12-10', '2026-11-01');
    expect(r.days.find((d) => d.date === '2026-12-06')?.status).toBe('rest');
    expect(r.restDays).toBe(1);
    expect(r.missed).toBe(5); // 3 workouts + recovery + mobility
  });
  it('edits activities with timestamps and keeps rest check-ins unique', async () => {
    await logActivity('2026-12-01', 'walking', 30, 'park', 2.5);
    const a = (await db.activities.toArray())[0];
    expect(a.distanceKm).toBe(2.5);
    expect(a.at).toBeGreaterThan(0);
    await updateActivity(a.id!, { kind: 'cycling', minutes: 45, note: 'bike', distanceKm: 12 });
    const e = (await db.activities.get(a.id!))!;
    expect(e.kind).toBe('cycling');
    expect(e.updatedAt).toBeGreaterThan(0);
    await logActivity('2026-12-01', 'rest', 0, '');
    await expect(logActivity('2026-12-01', 'rest', 0, '')).rejects.toThrow(/already/);
    await expect(updateActivity(a.id!, { kind: 'rest', minutes: 0, note: '' })).rejects.toThrow(/already/);
    await expect(updateActivity(a.id!, { kind: 'walking', minutes: 0, note: '' })).rejects.toThrow();
  });
  it('edits notes and water entries', async () => {
    await addNote('2026-12-01', 'felt good', 'wellness');
    const n = (await db.notes.toArray())[0];
    expect(n.category).toBe('wellness');
    await updateNote(n.id!, 'felt great');
    expect((await db.notes.get(n.id!))?.text).toBe('felt great');
    expect((await db.notes.get(n.id!))?.updatedAt).toBeGreaterThan(0);
    await addWater('2026-12-01', 250);
    const w = (await db.hydration.toArray())[0];
    await updateWater(w.id!, 500);
    expect((await db.hydration.get(w.id!))?.amountMl).toBe(500);
    await expect(updateWater(w.id!, -1)).rejects.toThrow();
  });
});

// ─── Sleep analytics ───────────────────────────────────────────────────────
describe('sleep', () => {
  it('computes duration across midnight', () => {
    expect(sleepDuration('23:30', '07:00')).toBe(450);
    expect(sleepDuration('01:00', '08:15')).toBe(435);
    expect(validateSleep({ date: '2026-12-01', bedtime: '23:00', wakeTime: '23:30', quality: null, energy: null, fatigue: null, note: '' }).errors).not.toEqual([]);
    expect(validateSleep({ date: '2026-12-01', bedtime: null, wakeTime: null, durationMin: null, quality: null, energy: null, fatigue: null, note: '' }).errors).not.toEqual([]);
  });
  it('keeps one record per morning (logging again updates it)', async () => {
    await logSleep({ date: '2026-12-01', bedtime: '23:00', wakeTime: '07:00', quality: 3, energy: 3, fatigue: 2, note: '' });
    await logSleep({ date: '2026-12-01', bedtime: '22:30', wakeTime: '07:00', quality: 4, energy: 4, fatigue: 1, note: 'better' });
    const all = await db.sleep.toArray();
    expect(all).toHaveLength(1);
    expect(all[0].durationMin).toBe(510);
    expect(all[0].updatedAt).toBeGreaterThan(0);
    await deleteSleep(all[0].id!);
    expect(await db.sleep.count()).toBe(0);
  });
  it('averages bedtimes around midnight correctly', () => {
    expect(fromMinutes(meanClock([23 * 60 + 30, 30]))).toBe('00:00');
    const st = sleepStats([sleepLog('2026-12-01', 420, { quality: 4 }), sleepLog('2026-12-02', 480)]);
    expect(st.avgDuration).toBe(450);
    expect(st.qualityCount).toBe(1);
  });
  it('requires enough paired records before comparing with training', () => {
    const r = compareSleepWithTraining([sleepLog('2026-12-01', 300)], [session('2026-12-01', [{ id: 'goblet-squat', reps: 10 }])]);
    expect(r.sufficient).toBe(false);
    expect(r.statement).toMatch(/Not enough paired records/);
  });
  it('uses correlational wording and never claims causation', () => {
    const logs: SleepLog[] = [], sessions: WorkoutSession[] = [];
    datesInRange('2026-11-01', '2026-11-12').forEach((d, i) => {
      const short = i % 2 === 0;
      logs.push(sleepLog(d, short ? 330 : 480));
      sessions.push(session(d, [{ id: 'goblet-squat', reps: 10, sets: 4 }]));
      if (short) sessions[sessions.length - 1].exercises[0].sets = sessions[sessions.length - 1].exercises[0].sets.map((x, j) => ({ ...x, done: j < 2 }));
    });
    const r = compareSleepWithTraining(logs, sessions);
    expect(r.sufficient).toBe(true);
    expect(r.statement).toMatch(/coincided with reduced training/);
    expect(r.statement).toMatch(/not cause/);
    expect(r.statement).not.toMatch(/\bcaused\b|because of/i);
  });
});

// ─── Continuous analysis ───────────────────────────────────────────────────
describe('analysis', () => {
  const w = monthWindows('2026-12');
  it('reports insufficient data instead of guessing', () => {
    const dims = analyzeAll(baseInput({ trackingStart: '2026-12-20', now: '2026-12-21' }), w.current, w.baseline);
    expect(dims).toHaveLength(5);
    expect(dims.find((d) => d.id === 'progression')!.status).toBe('insufficient');
    expect(dims.find((d) => d.id === 'recovery')!.status).toBe('insufficient');
    expect(dims.find((d) => d.id === 'wellness')!.status).toBe('insufficient');
    expect(dims.find((d) => d.id === 'activity')!.status).toBe('insufficient');
    for (const d of dims) { expect(d.headline.length).toBeGreaterThan(10); expect(d.basis).toBeTruthy(); }
  });
  it('detects improved progression against the user\'s own baseline', () => {
    const sessions = [
      session('2026-11-10', [{ id: 'goblet-squat', weight: 20, reps: 10 }, { id: 'lat-pulldown', weight: 40, reps: 10 }]),
      session('2026-12-10', [{ id: 'goblet-squat', weight: 24, reps: 10 }, { id: 'lat-pulldown', weight: 45, reps: 10 }]),
    ];
    const r = analyzeProgression(baseInput({ sessions }), w.current, w.baseline);
    expect(r.status).toBe('improved');
    expect(r.headline).toMatch(/improved on 2 of 2/);
    expect(r.details.join(' ')).toMatch(/Goblet Squat/i);
  });
  it('stable progression produces the stable explanation', () => {
    const sessions = [session('2026-11-10', [{ id: 'goblet-squat', weight: 20, reps: 10 }, { id: 'push-up', reps: 12 }]), session('2026-12-10', [{ id: 'goblet-squat', weight: 20, reps: 10 }, { id: 'push-up', reps: 12 }])];
    expect(analyzeProgression(baseInput({ sessions }), w.current, w.baseline).headline).toBe('Your exercise performance has remained stable.');
  });
  it('flags fatigue-related modifications in consistency', () => {
    const sessions = ['2026-12-07', '2026-12-09', '2026-12-14'].map((d) => session(d, [{ id: 'goblet-squat', reps: 10 }], { modification: { reason: 'fatigue', note: '' } }));
    const r = analyzeConsistency(baseInput({ sessions }), w.current, w.baseline);
    expect(r.details.join(' ')).toMatch(/Several training sessions were modified because of fatigue/);
    expect(r.details.join(' ')).toMatch(/never counted as missed/);
  });
  it('describes inconsistent sleep from records', () => {
    const sleep = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map((d, i) => sleepLog(d, i % 2 ? 300 : 540));
    const r = analyzeRecovery(baseInput({ sleep }), w.current, w.baseline);
    expect(r.status).toBe('baseline');
    expect(r.details.join(' ')).toMatch(/inconsistent sleep duration/);
  });
  it('general activity counts walking/cycling only, not recovery work', () => {
    const activities = [
      { date: '2026-12-02', kind: 'walking' as const, minutes: 40, note: '', at: 1 },
      { date: '2026-12-03', kind: 'mobility' as const, minutes: 30, note: '', at: 1 },
      { date: '2026-11-02', kind: 'walking' as const, minutes: 20, note: '', at: 1 },
    ];
    const r = analyzeActivity(baseInput({ activities }), w.current, w.baseline);
    expect(r.details.join(' ')).not.toMatch(/Mobility/);
    expect(r.status).toBe('improved');
  });
  it('wellness reports habits, not a health score', () => {
    const hydration = datesInRange('2026-12-01', '2026-12-05').map((d, i) => ({ id: i, date: d, amountMl: 2600, at: 1 }));
    const r = analyzeWellness(baseInput({ hydration }), w.current, w.baseline);
    expect(r.basis).toMatch(/not a health score/);
    expect(JSON.stringify(r)).not.toMatch(/score:\s*\d/);
  });
  it('rolling windows are adjacent and equal length', () => {
    const r = rollingWindows('2026-12-31', 28);
    expect(addDays(r.baseline.end, 1)).toBe(r.current.start);
  });
});

// ─── Monthly planning ──────────────────────────────────────────────────────
describe('monthly planning', () => {
  const ctxBase = (over: Partial<SuggestionContext> = {}): SuggestionContext => ({
    month: '2026-11', schedule: DEFAULT_SCHEDULE, templates: DEFAULT_TEMPLATES, sessions: [], dimensions: [],
    completion: { required: 10, completed: 8, pct: 80 }, fatigueModified: 0, sleep: { count: 0, avgDuration: NaN, avgFatigue: NaN, fatigueCount: 0 },
    disliked: [], availableEquipment: ['barbell', 'dumbbell', 'machine', 'cable', 'bench', 'bodyweight', 'mat', 'cardio-machine'], minor: false, ...over,
  });
  it('maintains difficulty by default', () => {
    const s = deriveSuggestions(ctxBase());
    expect(s.map((x) => x.type)).toEqual(['maintain']);
  });
  it('suggests more recovery when fatigue was reported', () => {
    const s = deriveSuggestions(ctxBase({ fatigueModified: 3 }));
    const rec = s.find((x) => x.type === 'add-recovery')!;
    expect(rec.accepted).toBe(true);
    expect(rec.evidence.join(' ')).toMatch(/3 sessions were modified because of fatigue/);
  });
  it('replaces disliked exercises with same-pattern alternatives', () => {
    const s = deriveSuggestions(ctxBase({ disliked: ['goblet-squat'] }));
    const rep = s.find((x) => x.type === 'replace-disliked')!;
    expect(rep.replacements!.length).toBeGreaterThan(0);
    expect(rep.replacements!.every((r) => r.exerciseId !== 'goblet-squat')).toBe(true);
  });
  it('a volume increase is only ever an opt-in suggestion, never for minors', () => {
    const dims = [{ id: 'progression' as const, title: '', status: 'improved' as const, headline: 'better', details: [], metrics: [], basis: '' }];
    const s = deriveSuggestions(ctxBase({ completion: { required: 12, completed: 12, pct: 100 }, dimensions: dims }));
    const inc = s.find((x) => x.type === 'increase-volume')!;
    expect(inc.accepted).toBe(false);
    expect(deriveSuggestions(ctxBase({ completion: { required: 12, completed: 12, pct: 100 }, dimensions: dims, minor: true })).some((x) => x.type === 'increase-volume')).toBe(false);
  });
  it('applies only accepted suggestions', () => {
    const s = deriveSuggestions(ctxBase({ fatigueModified: 3 }));
    const rejected = applySuggestions(DEFAULT_SCHEDULE, DEFAULT_TEMPLATES, s.map((x) => ({ ...x, accepted: false })));
    expect(rejected.schedule).toEqual(DEFAULT_SCHEDULE);
    const accepted = applySuggestions(DEFAULT_SCHEDULE, DEFAULT_TEMPLATES, s);
    expect(accepted.schedule.filter((d) => d.kind === 'workout').length).toBe(DEFAULT_SCHEDULE.filter((d) => d.kind === 'workout').length - 1);
  });
  it('creates one evaluation per month and never changes the plan by itself', async () => {
    await db.profile.update('me', { onboardingComplete: true, createdAt: Date.parse('2026-10-01T12:00:00') });
    const tplBefore = await db.templates.toArray();
    const schedBefore = await db.schedule.toArray();
    const id = await ensureMonthlyEvaluation('2026-12-02');
    expect(id).toBe('monthly-2026-12');
    expect(await ensureMonthlyEvaluation('2026-12-15')).toBeNull(); // duplicate prevented
    expect(await db.proposals.count()).toBe(1);
    expect(await db.templates.toArray()).toEqual(tplBefore);
    expect(await db.schedule.toArray()).toEqual(schedBefore);
    const n = await db.notifications.toArray();
    expect(n.some((x) => x.title === 'MONTHLY EVALUATION AVAILABLE.')).toBe(true);
    // approving with default (maintain) changes no sets
    await approveProposal(id!);
    const after = await db.templates.toArray();
    const sets = (ts: typeof after) => ts.flatMap((t) => t.exercises.map((e) => e.sets));
    expect(sets(after)).toEqual(sets(tplBefore));
  });
  it('skips the evaluation when there is no previous month to review', async () => {
    await db.profile.update('me', { onboardingComplete: true, createdAt: Date.parse('2026-12-01T12:00:00') });
    expect(await ensureMonthlyEvaluation('2026-12-05')).toBeNull();
  });
});

// ─── Monthly report ────────────────────────────────────────────────────────
describe('monthly report', () => {
  const input = (over: Partial<ReportInput> = {}): ReportInput => ({ ...baseInput({ now: '2026-12-31' }), xp: [], achievements: [], proposal: null, ...over });
  it('summarises the month with records and sleep', () => {
    const r = buildMonthlyReport('2026-12', input({
      sessions: [session('2026-11-09', [{ id: 'goblet-squat', weight: 20, reps: 10 }]), session('2026-12-07', [{ id: 'goblet-squat', weight: 26, reps: 8 }])],
      sleep: [sleepLog('2026-12-01', 420), sleepLog('2026-12-02', 480)],
    }));
    expect(r.hasData).toBe(true);
    expect(r.records).toHaveLength(1);
    expect(r.records[0].previousBest).toBeCloseTo(26.67, 1);
    expect(r.sleep.count).toBe(2);
    expect(r.completion.restDays).toBeGreaterThan(0);
    const md = reportToMarkdown(r);
    for (const h of ['## Summary', '## Strength records', '## Sleep', '## Hydration', '## Achievements', '## Improvements since last month', '## Areas to focus on', '## Suggested plan for next month']) expect(md).toContain(h);
    expect(md).toMatch(/Not medical advice/);
  });
  it('states clearly when nothing was recorded', () => {
    const r = buildMonthlyReport('2026-12', input());
    expect(r.hasData).toBe(false);
    expect(reportToMarkdown(r)).toMatch(/No sleep was logged this month/);
  });
});

// ─── Notifications ─────────────────────────────────────────────────────────
describe('notifications', () => {
  it('uses the exact System headlines', () => {
    expect(HEADLINES.quest).toBe('DAILY QUEST COMPLETED.');
    expect(HEADLINES.evaluation).toBe('MONTHLY EVALUATION AVAILABLE.');
    expect(HEADLINES.training).toBe('TRAINING HISTORY UPDATED.');
    expect(HEADLINES.recovery).toBe('RECOVERY DATA UPDATED.');
    expect(HEADLINES.achievement).toBe('NEW ACHIEVEMENT UNLOCKED.');
  });
  it('persists notifications from real events and marks them read', async () => {
    await logSleep({ date: '2026-12-01', bedtime: '23:00', wakeTime: '07:00', quality: null, energy: null, fatigue: null, note: '' });
    await notify('info', 'x');
    const all = await db.notifications.toArray();
    expect(all.some((n) => n.title === 'RECOVERY DATA UPDATED.')).toBe(true);
    expect(all.every((n) => !n.read)).toBe(true);
    await markAllRead();
    expect((await db.notifications.toArray()).every((n) => n.read)).toBe(true);
  });
});

// ─── Supplements ───────────────────────────────────────────────────────────
describe('supplement notes', () => {
  it('stores and edits notes with validation', async () => {
    expect(validateSupplementNote({ product: '', note: '' })).toBeTruthy();
    const id = await addSupplementNote({ product: 'Vitamin D', note: 'GP said to check levels', source: 'professional' });
    await updateSupplementNote(id as number, { product: 'Vitamin D', note: 'rechecked', source: 'professional' });
    expect((await db.supplementNotes.get(id as number))?.note).toBe('rechecked');
  });
});

// ─── Backup & privacy ──────────────────────────────────────────────────────
describe('backup with new data', () => {
  it('round-trips assessment, sleep, proposals and supplement notes', async () => {
    await saveAssessment(assess({ goals: ['wellness'], injuries: 'old ankle sprain' }));
    await logSleep({ date: '2026-12-01', bedtime: '23:00', wakeTime: '07:00', quality: 4, energy: null, fatigue: null, note: '' });
    await createInitialProposal();
    await addSupplementNote({ product: 'Protein', note: '', source: 'personal' });
    const backup = await exportData();
    expect(validateBackup(backup)).toEqual([]);
    await resetAllData();
    expect(await db.sleep.count()).toBe(0);
    await importData(backup);
    expect((await loadAssessment()).injuries).toBe('old ankle sprain');
    expect(await db.sleep.count()).toBe(1);
    expect(await db.proposals.count()).toBe(1);
    expect(await db.supplementNotes.count()).toBe(1);
  });
  it('rejects duplicate sleep dates and malformed proposals', () => {
    const base = { format: 'project-arise-backup', version: 2, exportedAt: '', data: {} as Record<string, unknown[]> };
    expect(validateBackup({ ...base, data: { sleep: [sleepLog('2026-12-01', 400), sleepLog('2026-12-01', 420)] } })).toContain('Duplicate sleep records for the same date.');
    expect(validateBackup({ ...base, data: { proposals: [{ id: 'x' } as unknown as PlanProposal] } })).toContain('Invalid plan proposal rows.');
    expect(validateBackup({ ...base, version: 1, data: {} })).toEqual([]); // older backups still import
  });
  it('complete deletion erases the whole local database', async () => {
    await saveAssessment(assess({ injuries: 'secret' }));
    await logSleep({ date: '2026-12-01', bedtime: '23:00', wakeTime: '07:00', quality: null, energy: null, fatigue: null, note: '' });
    await deleteEverything();
    await db.open();
    expect(await db.assessment.count()).toBe(0);
    expect(await db.sleep.count()).toBe(0);
    expect(await db.profile.count()).toBe(0);
    await ensureSeeded();
  });
});
