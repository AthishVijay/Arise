/**
 * PLAN PROPOSALS — initial personalised plans and monthly re-evaluations.
 * Nothing changes the active plan until the user approves it. Difficulty is
 * never raised automatically: volume increases are always opt-in suggestions.
 */
import { db } from '../db/db';
import type { PlanProposal, PlanSuggestion, ScheduleDay, WorkoutSession, WorkoutTemplate } from '../types';
import { monthBounds, monthKey, shiftMonth, today as todayISO } from '../lib/date';
import { EXERCISE_MAP } from '../data/exercises';
import { generatePlan, SLOT_CANDIDATES, availableEquipment } from './planGenerator';
import { loadAssessment, isMinor } from './assessment';
import { analyzeAll, monthWindows, type AnalysisInput, type DimensionResult } from './analysis';
import { loadTrackingStart, resyncDates } from './progress';
import { rangeCompletion } from './stats';
import { sleepStats } from './sleep';
import { notify } from './notifications';

const shortId = () => Math.random().toString(36).slice(2, 8);

// ─── Data loading ─────────────────────────────────────────────────────────
export async function loadAnalysisInput(now = todayISO()): Promise<AnalysisInput> {
  const [sessions, activities, sleep, hydration, notes, schedule, settings, exercises, trackingStart] = await Promise.all([
    db.sessions.toArray(), db.activities.toArray(), db.sleep.toArray(), db.hydration.toArray(), db.notes.toArray(),
    db.schedule.toArray(), db.settings.get('app'), db.exercises.toArray(), loadTrackingStart(),
  ]);
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  return {
    sessions, activities, sleep, hydration, notes, schedule, hydrationGoalMl: settings?.hydrationGoalMl ?? 2500, now, trackingStart,
    exerciseName: (id) => names.get(id) ?? EXERCISE_MAP.get(id)?.name ?? id,
  };
}

// ─── Initial plan ─────────────────────────────────────────────────────────
export async function createInitialProposal(): Promise<string> {
  const [assessment, profile, exercises] = await Promise.all([loadAssessment(), db.profile.get('me'), db.exercises.toArray()]);
  if (!profile) throw new Error('Profile missing');
  const id = `initial-${Date.now().toString(36)}`;
  const plan = generatePlan({ assessment, profile, exercises }, `gen-${shortId()}`);
  await db.transaction('rw', db.proposals, async () => {
    // supersede older pending initial proposals
    await db.proposals.where('kind').equals('initial').filter((p) => p.status === 'pending').modify({ status: 'dismissed', decidedAt: Date.now() });
    await db.proposals.put({ id, kind: 'initial', month: monthKey(todayISO()), createdAt: Date.now(), status: 'pending', ...plan, suggestions: [] });
  });
  return id;
}

export async function saveProposal(p: PlanProposal) {
  if (p.status !== 'pending') throw new Error('Only pending proposals can be edited.');
  for (const d of p.schedule) if (!d.title.trim()) throw new Error('Every day needs a title.');
  await db.proposals.put(p);
}

// ─── Suggestions ──────────────────────────────────────────────────────────
export function applySuggestions(schedule: ScheduleDay[], templates: WorkoutTemplate[], suggestions: PlanSuggestion[]): { schedule: ScheduleDay[]; templates: WorkoutTemplate[] } {
  let tpls = templates.map((t) => ({ ...t, exercises: t.exercises.map((e) => ({ ...e })) }));
  let sched = schedule.map((d) => ({ ...d, templateIds: [...d.templateIds] }));
  for (const s of suggestions.filter((x) => x.accepted)) {
    for (const r of s.replacements ?? []) {
      tpls = tpls.map((t) => (t.id !== r.templateId ? t : { ...t, exercises: t.exercises.map((e) => (e.uid === r.uid ? { ...e, exerciseId: r.exerciseId, reps: EXERCISE_MAP.get(r.exerciseId)?.reps ?? e.reps } : e)) }));
    }
    if (s.setDelta) {
      tpls = tpls.map((t) => (t.kind !== 'workout' ? t : {
        ...t,
        exercises: t.exercises.map((e) => {
          const compound = EXERCISE_MAP.get(e.exerciseId)?.type === 'compound';
          if (s.setDelta! > 0 && !compound) return e;
          return { ...e, sets: Math.max(1, Math.min(4, e.sets + s.setDelta!)) };
        }),
      }));
    }
    for (const c of s.scheduleChanges ?? []) sched = sched.map((d) => (d.weekday === c.weekday ? { ...d, kind: c.kind, title: c.title, templateIds: c.templateIds } : d));
  }
  return { schedule: sched, templates: tpls };
}

export interface SuggestionContext {
  month: string; // month being reviewed
  schedule: ScheduleDay[];
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  dimensions: DimensionResult[];
  completion: { required: number; completed: number; pct: number };
  fatigueModified: number;
  sleep: { count: number; avgDuration: number; avgFatigue: number; fatigueCount: number };
  disliked: string[];
  availableEquipment: string[];
  minor: boolean;
}

function alternativeFor(exerciseId: string, avoid: Set<string>, equipment: Set<string>): string | null {
  const slot = (Object.keys(SLOT_CANDIDATES) as (keyof typeof SLOT_CANDIDATES)[]).find((k) => SLOT_CANDIDATES[k].includes(exerciseId));
  const pool = slot ? SLOT_CANDIDATES[slot] : [...EXERCISE_MAP.values()].filter((e) => e.primaryMuscle === EXERCISE_MAP.get(exerciseId)?.primaryMuscle).map((e) => e.id);
  return pool.find((id) => id !== exerciseId && !avoid.has(id) && (EXERCISE_MAP.get(id)?.equipment ?? []).every((q) => equipment.has(q) || q === 'bodyweight' || q === 'mat')) ?? null;
}

/** Pure: derive next-month suggestions from the reviewed month. */
export function deriveSuggestions(c: SuggestionContext): PlanSuggestion[] {
  const out: PlanSuggestion[] = [];
  const equipment = new Set(c.availableEquipment);
  const disliked = new Set(c.disliked);
  const name = (id: string) => EXERCISE_MAP.get(id)?.name ?? id;
  const sug = (s: Omit<PlanSuggestion, 'id'>) => out.push({ id: `${s.type}-${out.length}`, ...s });

  // Disliked exercises still in the plan
  const dislikedRepl = c.templates.flatMap((t) => t.exercises.filter((e) => disliked.has(e.exerciseId)).map((e) => ({ t, e })))
    .map(({ t, e }) => ({ templateId: t.id, uid: e.uid, from: e.exerciseId, exerciseId: alternativeFor(e.exerciseId, disliked, equipment) }))
    .filter((r): r is { templateId: string; uid: string; from: string; exerciseId: string } => !!r.exerciseId);
  if (dislikedRepl.length) sug({
    type: 'replace-disliked', title: 'Replace exercises you dislike', accepted: true,
    explanation: 'Your profile lists these as disliked. Alternatives train the same movement pattern.',
    evidence: dislikedRepl.map((r) => `${name(r.from)} → ${name(r.exerciseId)}`),
    replacements: dislikedRepl.map(({ templateId, uid, exerciseId }) => ({ templateId, uid, exerciseId })),
  });

  // Frequently skipped exercises (≤50% of sets completed in ≥2 sessions)
  const skip = new Map<string, { low: number; total: number }>();
  for (const s of c.sessions) {
    if (s.status !== 'completed') continue;
    for (const ex of s.exercises) {
      const r = skip.get(ex.exerciseId) ?? { low: 0, total: 0 };
      r.total++;
      if (ex.sets.length && ex.sets.filter((x) => x.done).length / ex.sets.length <= 0.5) r.low++;
      skip.set(ex.exerciseId, r);
    }
  }
  const skipped = [...skip.entries()].filter(([id, r]) => r.low >= 2 && r.low / r.total >= 0.6 && !disliked.has(id)).map(([id]) => id);
  const skipRepl = c.templates.flatMap((t) => t.exercises.filter((e) => skipped.includes(e.exerciseId)).map((e) => ({ templateId: t.id, uid: e.uid, from: e.exerciseId, exerciseId: alternativeFor(e.exerciseId, new Set([...disliked, e.exerciseId]), equipment) })))
    .filter((r): r is { templateId: string; uid: string; from: string; exerciseId: string } => !!r.exerciseId);
  if (skipRepl.length) sug({
    type: 'replace-skipped', title: 'Swap frequently skipped exercises', accepted: true,
    explanation: 'These exercises were usually left mostly incomplete. A different variation may suit you better.',
    evidence: skipRepl.map((r) => `${name(r.from)} (often incomplete) → ${name(r.exerciseId)}`),
    replacements: skipRepl.map(({ templateId, uid, exerciseId }) => ({ templateId, uid, exerciseId })),
  });

  const trainingDays = c.schedule.filter((d) => d.kind === 'workout');
  const fatigueSignals: string[] = [];
  if (c.fatigueModified >= 2) fatigueSignals.push(`${c.fatigueModified} sessions were modified because of fatigue.`);
  if (c.sleep.count >= 7 && c.sleep.avgDuration < 390) fatigueSignals.push(`Average recorded sleep was ${(c.sleep.avgDuration / 60).toFixed(1)} h across ${c.sleep.count} nights.`);
  if (c.sleep.fatigueCount >= 5 && c.sleep.avgFatigue >= 3.5) fatigueSignals.push(`Self-reported fatigue averaged ${c.sleep.avgFatigue.toFixed(1)}/5.`);

  if (fatigueSignals.length) {
    if (trainingDays.length > 2) {
      const day = trainingDays[trainingDays.length - 1];
      sug({
        type: 'add-recovery', title: 'Add more recovery time', accepted: true,
        explanation: `Convert ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day.weekday]} to an active-recovery day for the coming month.`,
        evidence: fatigueSignals,
        scheduleChanges: [{ weekday: day.weekday, kind: 'recovery', title: 'Active Recovery', templateIds: c.templates.filter((t) => t.kind === 'recovery').slice(0, 1).map((t) => t.id) }],
      });
    } else {
      sug({ type: 'reduce-volume', title: 'Reduce workout volume slightly', accepted: true, explanation: 'Remove one set from each exercise for the coming month.', evidence: fatigueSignals, setDelta: -1 });
    }
  } else if (c.completion.required >= 6 && c.completion.pct < 60 && trainingDays.length > 2) {
    const day = trainingDays[trainingDays.length - 1];
    sug({
      type: 'consistency', title: 'Improve schedule consistency', accepted: true,
      explanation: 'Fewer, more achievable sessions often improve consistency. This turns one training day into a rest day.',
      evidence: [`${c.completion.completed} of ${c.completion.required} planned days completed (${c.completion.pct}%).`],
      scheduleChanges: [{ weekday: day.weekday, kind: 'rest', title: 'Rest Day', templateIds: [] }],
    });
  } else {
    const prog = c.dimensions.find((d) => d.id === 'progression');
    if (!c.minor && c.completion.required >= 6 && c.completion.pct >= 85 && prog?.status === 'improved') {
      sug({
        type: 'increase-volume', title: 'Optional: add one set to main lifts', accepted: false,
        explanation: 'Only if sessions have felt manageable. This is not applied unless you choose it — difficulty never increases automatically.',
        evidence: [`${c.completion.pct}% of planned days completed.`, prog.headline],
        setDelta: 1,
      });
    }
  }

  if (!out.some((s) => ['add-recovery', 'reduce-volume', 'consistency', 'increase-volume'].includes(s.type))) {
    const cons = c.dimensions.find((d) => d.id === 'consistency');
    sug({
      type: 'maintain', title: 'Maintain current training difficulty', accepted: true,
      explanation: 'No change to sets, reps or frequency is recommended for next month.',
      evidence: [cons && cons.status !== 'insufficient' ? cons.headline : 'Limited data was recorded last month, so no changes are recommended.'],
    });
  }
  return out;
}

// ─── Monthly evaluation ───────────────────────────────────────────────────
/** Create next month's proposal once per month (idempotent). Returns the id if created. */
export async function ensureMonthlyEvaluation(today = todayISO()): Promise<string | null> {
  const month = monthKey(today);
  const profile = await db.profile.get('me');
  if (!profile?.onboardingComplete) return null;
  const existing = await db.proposals.where('month').equals(month).filter((p) => p.kind === 'monthly').first();
  if (existing) return null;
  const reviewed = shiftMonth(month, -1);
  const { end: reviewedEnd, start: reviewedStart } = monthBounds(reviewed);
  const trackingStart = await loadTrackingStart();
  if (!trackingStart || trackingStart > reviewedEnd) return null; // nothing to review yet

  const proposal = await buildMonthlyProposal(reviewed, month, today);
  const id = `monthly-${month}`;
  try {
    await db.proposals.add({ ...proposal, id });
  } catch {
    return null; // created concurrently — keep the first one
  }
  await notify('evaluation', `Your ${new Date(reviewedStart + 'T00:00').toLocaleDateString(undefined, { month: 'long' })} review and next-month suggestions are ready.`);
  return id;
}

export async function buildMonthlyProposal(reviewed: string, forMonth: string, now: string): Promise<Omit<PlanProposal, 'id'>> {
  const [input, templates, assessment, profile] = await Promise.all([loadAnalysisInput(now), db.templates.toArray(), loadAssessment(), db.profile.get('me')]);
  const { current, baseline } = monthWindows(reviewed);
  const dimensions = analyzeAll(input, current, baseline);
  const comp = rangeCompletion(current.start, current.end, input.schedule, input.sessions, input.activities, now, input.trackingStart);
  const monthSessions = input.sessions.filter((s) => s.date >= current.start && s.date <= current.end);
  const st = sleepStats(input.sleep.filter((s) => s.date >= current.start && s.date <= current.end));
  const suggestions = deriveSuggestions({
    month: reviewed, schedule: input.schedule, templates, sessions: monthSessions, dimensions,
    completion: { required: comp.required, completed: comp.completed, pct: comp.pct },
    fatigueModified: monthSessions.filter((s) => s.status === 'completed' && s.modification?.reason === 'fatigue').length,
    sleep: { count: st.count, avgDuration: st.avgDuration, avgFatigue: st.avgFatigue, fatigueCount: st.fatigueCount },
    disliked: assessment.dislikedExercises,
    availableEquipment: profile ? availableEquipment(assessment, profile) : [],
    minor: isMinor(profile?.ageRange),
  });
  const rationale = [
    { type: 'fact' as const, text: `${comp.completed} of ${comp.required} planned days completed in the reviewed month${comp.modified ? ` (${comp.modified} modified)` : ''}.` },
    ...dimensions.filter((d) => d.status !== 'insufficient').map((d) => ({ type: 'fact' as const, text: `${d.title}: ${d.headline}` })),
    { type: 'recommendation' as const, text: 'Suggestions are based only on what you recorded. Accept, reject or edit each one before approving.' },
  ];
  return { kind: 'monthly', month: forMonth, createdAt: Date.now(), status: 'pending', schedule: input.schedule, templates, rationale, suggestions };
}

// ─── Decisions ────────────────────────────────────────────────────────────
export async function approveProposal(id: string) {
  const p = await db.proposals.get(id);
  if (!p || p.status !== 'pending') throw new Error('Proposal is not pending.');
  await db.transaction('rw', [db.proposals, db.templates, db.schedule, db.profile], async () => {
    if (p.kind === 'initial') {
      await db.templates.bulkPut(p.templates);
      await db.schedule.clear();
      await db.schedule.bulkPut(p.schedule);
      await db.profile.update('me', { onboardingComplete: true });
    } else {
      // apply onto the CURRENT plan so edits made since the evaluation are kept
      const [schedule, templates] = await Promise.all([db.schedule.toArray(), db.templates.toArray()]);
      const next = applySuggestions(schedule, templates, p.suggestions);
      await db.templates.bulkPut(next.templates);
      await db.schedule.bulkPut(next.schedule);
    }
    await db.proposals.update(id, { status: 'approved', decidedAt: Date.now() });
  });
  await resyncDates([todayISO()]);
  await notify('training', p.kind === 'initial' ? 'Personalised plan activated.' : 'Next-month plan changes applied.');
}

export async function dismissProposal(id: string) {
  const p = await db.proposals.get(id);
  if (!p || p.status !== 'pending') return;
  await db.proposals.update(id, { status: 'dismissed', decidedAt: Date.now() });
  if (p.kind === 'initial') await db.profile.update('me', { onboardingComplete: true });
}
