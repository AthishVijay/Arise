/**
 * PERSONALISED PLAN GENERATOR (pure). Turns onboarding answers into a proposed
 * weekly schedule + templates, with rationale that separates what the user
 * told us (facts) from what ARISE recommends.
 */
import type { Assessment, DayKind, Equipment, Exercise, FitnessGoal, PlanRationale, PlannedExercise, Restriction, ScheduleDay, UserProfile, WorkoutTemplate } from '../types';
import { GOAL_LABELS, RESTRICTION_LABELS } from '../data/labels';
import { WEEKDAY_NAMES } from '../lib/date';
import { isMinor } from './assessment';

type Slot = 'squat' | 'hinge' | 'hpush' | 'vpull' | 'hpull' | 'vpush' | 'hamstring' | 'quadIso' | 'calves' | 'biceps' | 'triceps' | 'rearDelt' | 'core' | 'glute' | 'unilateral' | 'cardio' | 'mobility';

export const SLOT_CANDIDATES: Record<Slot, string[]> = {
  squat: ['goblet-squat', 'leg-press', 'split-squat', 'barbell-back-squat'],
  hinge: ['db-rdl', 'hip-thrust', 'glute-bridge'],
  hpush: ['machine-chest-press', 'db-bench-press', 'push-up', 'incline-db-press'],
  vpull: ['lat-pulldown', 'assisted-pull-up'],
  hpull: ['seated-cable-row', 'chest-supported-row', 'one-arm-db-row'],
  vpush: ['db-shoulder-press', 'machine-shoulder-press'],
  hamstring: ['seated-leg-curl', 'lying-leg-curl', 'glute-bridge'],
  quadIso: ['leg-extension', 'split-squat', 'goblet-squat'],
  calves: ['standing-calf-raise', 'seated-calf-raise'],
  biceps: ['db-curl', 'hammer-curl', 'cable-curl'],
  triceps: ['triceps-pushdown', 'overhead-triceps-ext', 'bench-dip'],
  rearDelt: ['face-pull', 'chest-supported-row'],
  core: ['dead-bug', 'plank', 'bird-dog', 'cable-pallof-press'],
  glute: ['glute-bridge', 'hip-thrust', 'cable-kickback'],
  unilateral: ['split-squat', 'one-arm-db-row'],
  cardio: ['stationary-bike', 'incline-walk'],
  mobility: ['cat-cow', 'thoracic-rotation', 'hip-flexor-stretch', 'bird-dog'],
};

/** Exercises that commonly load a reported restricted area; avoided where alternatives exist. */
export const RESTRICTION_AVOID: Record<Restriction, string[]> = {
  knee: ['barbell-back-squat', 'split-squat', 'leg-extension'],
  'lower-back': ['barbell-back-squat', 'db-rdl', 'hip-thrust'],
  shoulder: ['db-shoulder-press', 'machine-shoulder-press', 'bench-dip', 'overhead-triceps-ext', 'incline-db-press'],
  wrist: ['push-up', 'bench-dip'],
  hip: ['split-squat', 'barbell-back-squat'],
  neck: ['barbell-back-squat'],
};

const ALWAYS: Equipment[] = ['bodyweight', 'mat'];
export function availableEquipment(a: Assessment, profile: UserProfile): Equipment[] {
  if (a.equipment.length) return [...new Set([...a.equipment, ...ALWAYS])];
  if (profile.equipment === 'home-dumbbells') return ['dumbbell', 'bench', 'kettlebell', ...ALWAYS];
  if (profile.equipment === 'bodyweight') return [...ALWAYS];
  return ['barbell', 'dumbbell', 'machine', 'cable', 'bench', 'kettlebell', 'cardio-machine', ...ALWAYS];
}

export interface GenContext {
  assessment: Assessment;
  profile: UserProfile;
  exercises: Exercise[];
}

export interface GeneratedPlan {
  schedule: ScheduleDay[];
  templates: WorkoutTemplate[];
  rationale: PlanRationale[];
}

interface Scheme { compound: string; isolation: string; restCompound: number; restIso: number }
function scheme(goal: FitnessGoal, beginner: boolean, minor: boolean): Scheme {
  if (minor) return { compound: '10–12', isolation: '12–15', restCompound: 90, restIso: 60 };
  switch (goal) {
    case 'strength': return beginner ? { compound: '6–10', isolation: '10–12', restCompound: 120, restIso: 75 } : { compound: '5–8', isolation: '8–12', restCompound: 150, restIso: 90 };
    case 'endurance': return { compound: '12–15', isolation: '15–20', restCompound: 60, restIso: 45 };
    case 'sports': return { compound: '6–10', isolation: '10–12', restCompound: 90, restIso: 60 };
    case 'wellness': return { compound: '10–15', isolation: '12–15', restCompound: 75, restIso: 60 };
    default: return { compound: '8–12', isolation: '10–15', restCompound: 90, restIso: 60 };
  }
}

/** Choose `k` days from `avail` minimising back-to-back training (week wraps). */
export function spreadDays(avail: number[], k: number): number[] {
  const days = [...new Set(avail)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (k >= days.length) return days;
  let best: number[] = days.slice(0, k);
  let bestScore = Infinity;
  const combo = (start: number, acc: number[]) => {
    if (acc.length === k) {
      const set = new Set(acc);
      const adj = acc.filter((d) => set.has((d + 1) % 7)).length;
      // prefer even spacing: penalise adjacency, then large gaps
      const order = [...acc].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => (d + 6) % 7);
      const gaps = order.map((d, i) => ((order[(i + 1) % order.length] - d + 7) % 7) || 7);
      const score = adj * 100 + Math.max(...gaps) - Math.min(...gaps);
      if (score < bestScore) { bestScore = score; best = [...acc]; }
      return;
    }
    for (let i = start; i < days.length; i++) combo(i + 1, [...acc, days[i]]);
  };
  combo(0, []);
  return best.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
}

let seq = 0;
const uid = () => `g${Date.now().toString(36)}${(seq++).toString(36)}`;

export function generatePlan(ctx: GenContext, idPrefix = 'gen'): GeneratedPlan {
  const { assessment: a, profile, exercises } = ctx;
  const facts: PlanRationale[] = [];
  const recs: PlanRationale[] = [];
  const fact = (text: string) => facts.push({ type: 'fact', text });
  const rec = (text: string) => recs.push({ type: 'recommendation', text });

  const minor = isMinor(profile.ageRange);
  const exp = a.gymExperience ?? (profile.experience === 'beginner' ? 'none' : profile.experience === 'intermediate' ? '6-24m' : '2y+');
  const beginner = exp === 'none' || exp === 'under-6m';
  const goal: FitnessGoal = a.goals[0] ?? 'general';
  const equip = new Set(availableEquipment(a, profile));
  const avoid = new Set<string>([...a.dislikedExercises, ...a.restrictions.flatMap((r) => RESTRICTION_AVOID[r])]);
  if (minor) ['barbell-back-squat'].forEach((x) => avoid.add(x));
  const familiar = new Set(a.familiarExercises);
  const byId = new Map(exercises.map((e) => [e.id, e]));

  // ── Facts (only what the user actually entered) ──
  if (a.goals.length) fact(`Goal${a.goals.length > 1 ? 's' : ''}: ${a.goals.map((g) => GOAL_LABELS[g]).join(', ')}${a.goals.length > 1 ? ` (primary: ${GOAL_LABELS[goal]})` : ''}.`);
  if (a.gymExperience) fact(`Gym experience: ${{ none: 'none yet', 'under-6m': 'under 6 months', '6-24m': '6–24 months', '2y+': 'over 2 years' }[a.gymExperience]}.`);
  if (a.availableDays.length) fact(`Available days: ${a.availableDays.map((d) => WEEKDAY_NAMES[d]).join(', ')}.`);
  if (a.sessionMinutes) fact(`Preferred session length: ${a.sessionMinutes} minutes.`);
  if (a.equipment.length) fact(`Equipment available: ${a.equipment.length} types selected.`);
  if (a.sleepHours !== null) fact(`Typical sleep: about ${a.sleepHours} hours per night.`);
  if (a.dislikedExercises.length) fact(`Exercises you dislike: ${a.dislikedExercises.map((id) => byId.get(id)?.name ?? id).join(', ')}.`);
  if (a.restrictions.length) fact(`Areas you flagged: ${a.restrictions.map((r) => RESTRICTION_LABELS[r]).join(', ')}.`);
  if (!a.goals.length && !a.availableDays.length && !a.gymExperience) fact('Few assessment answers were provided, so ARISE used conservative defaults.');

  // ── Frequency ──
  let sessions = exp === '2y+' ? 5 : exp === '6-24m' ? 4 : 3;
  const avail = a.availableDays.length ? a.availableDays : [1, 3, 5];
  if (!a.availableDays.length) rec('No training days were selected, so Monday, Wednesday and Friday are suggested — change them freely.');
  const poorRecovery = (a.sleepHours !== null && a.sleepHours < 6) || (a.sleepQuality !== null && a.sleepQuality <= 2) || (a.fatigue !== null && a.fatigue >= 4);
  if (poorRecovery) { sessions -= 1; rec('Because you reported limited sleep or high fatigue, one fewer training day is suggested to leave more recovery time.'); }
  if (minor) { sessions = Math.min(sessions, 3); rec('For users under 18 the plan emphasises technique, moderate repetitions and supervision, with no maximal lifting. ARISE does not provide weight-loss, body-composition, calorie or supplement guidance.'); }
  if (a.currentFrequency !== null && a.currentFrequency <= 1 && sessions > 3) { sessions = 3; rec('You currently train 0–1 times per week, so the plan starts at 3 sessions to build the habit gradually.'); }
  sessions = Math.max(2, Math.min(sessions, avail.length));
  const trainingDays = spreadDays(avail, sessions);
  rec(`${sessions} training sessions per week, spread to avoid back-to-back days where possible.`);

  // ── Volume ──
  const minutes = a.sessionMinutes ?? 45;
  const perSession = { 30: 4, 45: 5, 60: 6, 75: 7 }[minutes] ?? 5;
  const setCap = { 30: 10, 45: 14, 60: 18, 75: 22 }[minutes] ?? 14;
  const cap = beginner || minor ? Math.min(setCap, 18) : setCap;
  const sc = scheme(goal, beginner, minor);
  rec(`About ${perSession} exercises and ≤${cap} working sets per session to fit ~${minutes} minutes${beginner ? ' while keeping beginner volume moderate' : ''}.`);
  rec(`Repetition ranges (${sc.compound} for main lifts) chosen for ${GOAL_LABELS[goal].toLowerCase()}. Leave 1–3 reps in reserve.`);

  // ── Exercise selection ──
  const usable = (id: string) => {
    const e = byId.get(id);
    return !!e && !avoid.has(id) && e.equipment.every((q) => equip.has(q)) && (!beginner || e.difficulty === 'beginner' || e.difficulty === 'intermediate');
  };
  const rank = (id: string) => (familiar.has(id) ? 0 : 1) + (beginner && byId.get(id)?.difficulty !== 'beginner' ? 2 : 0);
  const pick = (slot: Slot, used: Set<string>): string | null => {
    const list = SLOT_CANDIDATES[slot].filter(usable).sort((x, y) => rank(x) - rank(y));
    return list.find((id) => !used.has(id)) ?? list[0] ?? null;
  };
  const build = (id: string, name: string, kind: WorkoutTemplate['kind'], slots: Slot[], description: string, used: Set<string>): WorkoutTemplate => {
    const ex: PlannedExercise[] = [];
    let total = 0;
    for (const slot of slots) {
      if (ex.length >= (kind === 'workout' ? perSession : 6)) break;
      const exId = pick(slot, new Set([...used, ...ex.map((e) => e.exerciseId)]));
      if (!exId || ex.some((e) => e.exerciseId === exId)) continue;
      const e = byId.get(exId)!;
      const compound = e.type === 'compound';
      let sets = kind !== 'workout' ? e.sets : compound ? (beginner || minor ? 3 : 3) : 2;
      if (total + sets > cap) sets = Math.max(1, cap - total);
      if (sets <= 0) break;
      total += sets;
      const reps = kind !== 'workout' || e.type === 'cardio' || e.type === 'mobility' || /s\b|min|side|leg/.test(e.reps) ? e.reps : compound ? sc.compound : sc.isolation;
      ex.push({ uid: uid(), exerciseId: exId, sets, reps, restSeconds: kind !== 'workout' ? e.restSeconds : compound ? sc.restCompound : sc.restIso });
    }
    ex.forEach((e) => used.add(e.exerciseId));
    return { id, name, description, kind, exercises: ex };
  };

  const used = new Set<string>();
  const templates: WorkoutTemplate[] = [];
  const extra: Slot[] = goal === 'endurance' ? ['cardio'] : goal === 'wellness' ? ['mobility'] : goal === 'sports' ? ['unilateral'] : [];
  if (sessions <= 3) {
    templates.push(build(`${idPrefix}-fb-a`, 'Full Body A', 'workout', ['squat', 'hpush', 'vpull', 'hinge', ...extra, 'rearDelt', 'core', 'calves'], 'Squat, push, pull, hinge and core.', used));
    templates.push(build(`${idPrefix}-fb-b`, 'Full Body B', 'workout', ['squat', 'vpush', 'hpull', 'hamstring', ...extra, 'triceps', 'biceps', 'core'], 'Legs, overhead press, row, hamstrings, arms and core.', new Set([...used].filter((x) => !SLOT_CANDIDATES.core.includes(x)))));
  } else {
    templates.push(build(`${idPrefix}-upper-a`, 'Upper A', 'workout', ['hpush', 'vpull', 'vpush', 'hpull', 'triceps', 'biceps', 'rearDelt'], 'Chest, back, shoulders and arms.', used));
    templates.push(build(`${idPrefix}-lower-a`, 'Lower A', 'workout', ['squat', 'hinge', ...extra, 'hamstring', 'calves', 'core'], 'Squat, hinge, hamstrings, calves and core.', used));
    templates.push(build(`${idPrefix}-upper-b`, 'Upper B', 'workout', ['hpull', 'hpush', 'vpull', 'vpush', 'biceps', 'triceps', 'rearDelt'], 'Pull-focused upper body.', new Set()));
    templates.push(build(`${idPrefix}-lower-b`, 'Lower B', 'workout', ['squat', 'glute', 'quadIso', 'hamstring', 'calves', 'core'], 'Leg variation with glute focus.', new Set([templates[1].exercises[0]?.exerciseId ?? ''])));
    if (sessions >= 5) templates.push(build(`${idPrefix}-fb`, 'Full Body', 'workout', ['squat', 'hpush', 'hpull', 'hinge', 'core'], 'Lighter full-body session.', new Set()));
  }
  const recovery = build(`${idPrefix}-recovery`, 'Active Recovery', 'recovery', ['cardio', 'mobility', 'mobility'], 'Easy movement and gentle mobility.', new Set());
  const mobility = build(`${idPrefix}-mobility`, 'Mobility & Light Cardio', 'mobility', ['cardio', 'mobility', 'mobility', 'mobility', 'core'], 'Light cardio followed by mobility work.', new Set());
  if (recovery.exercises.length) templates.push(recovery);
  if (mobility.exercises.length) templates.push(mobility);
  if (avoid.size && a.restrictions.length) rec('ARISE cannot assess injuries. Exercises that commonly load the areas you flagged were avoided where alternatives exist — please follow guidance from a qualified professional.');
  if (a.dislikedExercises.length) rec('Exercises you dislike were excluded and replaced with alternatives for the same movement pattern.');
  if (a.trainerAvailable) rec('Since a trainer is available, ask them to check your technique on the main lifts during the first weeks.');

  // ── Weekly schedule ──
  const workoutTemplates = templates.filter((t) => t.kind === 'workout');
  const schedule: ScheduleDay[] = [];
  const restPref = a.restPreference ?? 'mixed';
  const lowActivity = a.activityLevel === 'sedentary' || a.walking === 'rarely';
  let wi = 0, ri = 0;
  const nonTraining = [1, 2, 3, 4, 5, 6, 0].filter((d) => !trainingDays.includes(d));
  const fullRestDay = nonTraining.includes(0) ? 0 : nonTraining[nonTraining.length - 1];
  for (const wd of [1, 2, 3, 4, 5, 6, 0]) {
    if (trainingDays.includes(wd)) {
      const t = workoutTemplates[wi++ % workoutTemplates.length];
      schedule.push({ weekday: wd, kind: 'workout', title: t.name, templateIds: [t.id], notes: '' });
      continue;
    }
    let kind: DayKind = 'rest';
    if (wd !== fullRestDay) {
      if (restPref === 'active') kind = ri % 2 === 0 ? 'recovery' : 'mobility';
      else if (restPref === 'mixed') kind = ri % 3 === 0 ? 'recovery' : ri % 3 === 1 ? 'mobility' : 'rest';
      else kind = goal === 'wellness' && ri === 0 ? 'mobility' : 'rest';
      ri++;
    }
    const tpl = kind === 'recovery' ? recovery : kind === 'mobility' ? mobility : null;
    const hasTpl = tpl && tpl.exercises.length > 0;
    schedule.push({
      weekday: wd, kind: hasTpl || kind === 'rest' ? kind : 'optional',
      title: kind === 'rest' ? 'Rest Day' : hasTpl ? tpl!.name : 'Easy Movement',
      templateIds: hasTpl ? [tpl!.id] : [],
      notes: kind === 'rest' ? 'Recovery is part of training.' : lowActivity ? 'A 20–30 minute walk counts.' : '',
    });
  }
  rec(`At least one full rest day (${WEEKDAY_NAMES[fullRestDay]}). Rest days are never counted as missed.`);
  if (lowActivity) rec('You reported a mostly inactive day, so short walks are suggested on recovery days.');

  return { schedule, templates, rationale: [...facts, ...recs] };
}
