/**
 * CONTINUOUS FITNESS ANALYSIS
 *
 * Five independent dimensions, each comparing the user's current period with
 * their OWN previous period. Never compares with other people, never produces
 * a health score, and reports "not enough data" instead of guessing.
 */
import type { ActivityLog, HydrationEntry, ModificationReason, NoteEntry, ScheduleDay, SleepLog, WorkoutSession } from '../types';
import { addDays, monthBounds, shiftMonth } from '../lib/date';
import { GENERAL_ACTIVITY, MODIFICATION_LABELS } from '../data/labels';
import { epley } from './records';
import { rangeCompletion, hydrationTotals } from './stats';
import { fmtHours, sleepStats } from './sleep';

export type DimensionId = 'progression' | 'consistency' | 'recovery' | 'activity' | 'wellness';
export type DimensionStatus = 'insufficient' | 'baseline' | 'improved' | 'stable' | 'declined' | 'mixed';

export interface Metric { label: string; current: string; baseline: string | null }
export interface DimensionResult {
  id: DimensionId;
  title: string;
  status: DimensionStatus;
  headline: string;
  details: string[];
  metrics: Metric[];
  /** what data the evaluation is based on */
  basis: string;
}

export interface Range { start: string; end: string; label: string }
export interface AnalysisInput {
  sessions: WorkoutSession[];
  activities: ActivityLog[];
  sleep: SleepLog[];
  hydration: HydrationEntry[];
  notes: NoteEntry[];
  schedule: ScheduleDay[];
  hydrationGoalMl: number;
  now: string;
  trackingStart?: string;
  exerciseName: (id: string) => string;
}

export const STATUS_LABELS: Record<DimensionStatus, string> = {
  insufficient: 'Not enough data', baseline: 'Building baseline', improved: 'Improving', stable: 'Stable', declined: 'Below your baseline', mixed: 'Mixed',
};

export function rollingWindows(now: string, days = 28): { current: Range; baseline: Range } {
  return {
    current: { start: addDays(now, -(days - 1)), end: now, label: `last ${days} days` },
    baseline: { start: addDays(now, -(2 * days - 1)), end: addDays(now, -days), label: `previous ${days} days` },
  };
}
export function monthWindows(month: string): { current: Range; baseline: Range } {
  const c = monthBounds(month), p = monthBounds(shiftMonth(month, -1));
  return { current: { start: c.start, end: c.end, label: 'this month' }, baseline: { start: p.start, end: p.end, label: 'last month' } };
}

const inRange = <T extends { date: string }>(r: Range) => (x: T) => x.date >= r.start && x.date <= r.end;
const pct = (n: number) => `${Math.round(n)}%`;
const signed = (n: number, unit = '') => `${n > 0 ? '+' : ''}${Math.round(n)}${unit}`;
/** Number of days in the window that were actually tracked (from tracking start, up to today). */
export function trackedDays(r: Range, now: string, start?: string): number {
  const from = start && start > r.start ? start : r.start;
  const to = r.end < now ? r.end : now;
  return from > to ? 0 : Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
}
/** Was the user tracking for (most of) this window? */
const tracked = (r: Range, start?: string) => !start || start <= addDays(r.start, 3);

// ── 1. Training progression ───────────────────────────────────────────────
function bestByExercise(sessions: WorkoutSession[]) {
  const m = new Map<string, { e1rm: number; reps: number }>();
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    for (const ex of s.exercises) {
      for (const set of ex.sets) {
        if (!set.done || !set.reps) continue;
        const cur = m.get(ex.exerciseId) ?? { e1rm: 0, reps: 0 };
        m.set(ex.exerciseId, { e1rm: Math.max(cur.e1rm, set.weight ? epley(set.weight, set.reps) : 0), reps: Math.max(cur.reps, set.reps) });
      }
    }
  }
  return m;
}

export function analyzeProgression(d: AnalysisInput, cur: Range, base: Range): DimensionResult {
  const c = bestByExercise(d.sessions.filter(inRange(cur)));
  const b = bestByExercise(d.sessions.filter(inRange(base)));
  const shared = [...c.keys()].filter((id) => b.has(id));
  const changes = shared.map((id) => {
    const cv = c.get(id)!, bv = b.get(id)!;
    const weighted = cv.e1rm > 0 && bv.e1rm > 0;
    const from = weighted ? bv.e1rm : bv.reps, to = weighted ? cv.e1rm : cv.reps;
    return { id, weighted, from, to, change: from ? ((to - from) / from) * 100 : 0 };
  });
  const improved = changes.filter((x) => x.change > 2.5), declined = changes.filter((x) => x.change < -2.5);
  const stable = changes.length - improved.length - declined.length;
  const base_: Omit<DimensionResult, 'status' | 'headline' | 'details'> = {
    id: 'progression', title: 'Training progression',
    metrics: [
      { label: 'Exercises compared', current: String(changes.length), baseline: null },
      { label: 'Improved / stable / lower', current: `${improved.length} / ${stable} / ${declined.length}`, baseline: null },
    ],
    basis: `Best logged set per exercise (estimated 1RM for weighted sets, repetitions otherwise), ${cur.label} vs ${base.label}.`,
  };
  if (c.size === 0) return { ...base_, status: 'insufficient', headline: 'No completed sets with repetitions logged in this period.', details: ['Log reps (and weights where relevant) during sessions to track progression.'] };
  if (changes.length < 2) return { ...base_, status: 'baseline', headline: `${c.size} exercise${c.size === 1 ? '' : 's'} logged — comparisons start once the same exercises appear in both periods.`, details: [] };

  const n = changes.length;
  let status: DimensionStatus = 'stable';
  if (improved.length >= Math.max(1, n * 0.3) && declined.length >= Math.max(1, n * 0.3)) status = 'mixed';
  else if (improved.length > declined.length && improved.length >= Math.max(1, n * 0.3)) status = 'improved';
  else if (declined.length > improved.length && declined.length >= Math.max(1, n * 0.3)) status = 'declined';
  const headline = {
    improved: `Your exercise performance has improved on ${improved.length} of ${n} exercises compared with the ${base.label}.`,
    stable: 'Your exercise performance has remained stable.',
    declined: `Performance was lower on ${declined.length} of ${n} exercises than in the ${base.label}.`,
    mixed: `Results were mixed: ${improved.length} exercises improved and ${declined.length} were lower.`,
  }[status as 'improved' | 'stable' | 'declined' | 'mixed'];
  const details = [...changes].sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 4).map((x) =>
    `${d.exerciseName(x.id)}: ${x.weighted ? `est. 1RM ${x.from.toFixed(1)} → ${x.to.toFixed(1)} kg` : `best reps ${x.from} → ${x.to}`} (${signed(x.change, '%')}).`);
  if (status === 'declined') details.push('Short-term dips are common (sleep, stress, technique changes). Look for a sustained trend before changing your plan.');
  return { ...base_, status, headline, details };
}

// ── 2. Training consistency ───────────────────────────────────────────────
export function analyzeConsistency(d: AnalysisInput, cur: Range, base: Range): DimensionResult {
  const c = rangeCompletion(cur.start, cur.end, d.schedule, d.sessions, d.activities, d.now, d.trackingStart);
  const b = rangeCompletion(base.start, base.end, d.schedule, d.sessions, d.activities, d.now, d.trackingStart);
  const reasons = new Map<ModificationReason, number>();
  for (const s of d.sessions.filter(inRange(cur))) if (s.status === 'completed' && s.modification) reasons.set(s.modification.reason, (reasons.get(s.modification.reason) ?? 0) + 1);
  const details: string[] = [];
  if (c.modified) details.push(`${c.modified} planned session${c.modified === 1 ? ' was' : 's were'} completed in a modified form.`);
  const fat = reasons.get('fatigue') ?? 0;
  if (fat >= 2) details.push(`Several training sessions were modified because of fatigue (${fat}).`);
  for (const [r, n] of reasons) if (r !== 'fatigue' && n >= 2) details.push(`${n} sessions were modified due to: ${MODIFICATION_LABELS[r].toLowerCase()}.`);
  details.push(`${c.restDays} planned rest day${c.restDays === 1 ? '' : 's'} — rest days are never counted as missed.`);
  const metrics: Metric[] = [
    { label: 'Planned days completed', current: `${c.completed}/${c.required}`, baseline: b.required ? `${b.completed}/${b.required}` : null },
    { label: 'Completion', current: c.required ? pct(c.pct) : '—', baseline: b.required ? pct(b.pct) : null },
    { label: 'Missed', current: String(c.missed), baseline: b.required ? String(b.missed) : null },
  ];
  const basis = `Planned training, recovery and mobility days (${cur.label} vs ${base.label}).`;
  if (c.required < 3) return { id: 'consistency', title: 'Training consistency', status: 'insufficient', headline: 'Fewer than 3 planned days have passed in this period.', details, metrics, basis };
  if (b.required < 4 || !tracked(base, d.trackingStart)) return { id: 'consistency', title: 'Training consistency', status: 'baseline', headline: `You completed ${c.pct}% of planned days. A comparison will appear once there is a previous period to compare with.`, details, metrics, basis };
  const diff = c.pct - b.pct;
  const status: DimensionStatus = diff >= 10 ? 'improved' : diff <= -10 ? 'declined' : 'stable';
  const headline = status === 'improved' ? `Workout consistency has improved compared with the ${base.label} (${pct(b.pct)} → ${pct(c.pct)}).`
    : status === 'declined' ? `Consistency was lower than in the ${base.label} (${pct(b.pct)} → ${pct(c.pct)}).`
    : `Consistency has been similar to the ${base.label} (${pct(c.pct)}).`;
  return { id: 'consistency', title: 'Training consistency', status, headline, details, metrics, basis };
}

// ── 3. Recovery patterns ──────────────────────────────────────────────────
export function analyzeRecovery(d: AnalysisInput, cur: Range, base: Range): DimensionResult {
  const c = sleepStats(d.sleep.filter(inRange(cur)));
  const b = sleepStats(d.sleep.filter(inRange(base)));
  const metrics: Metric[] = [
    { label: 'Sleep records', current: String(c.count), baseline: b.count ? String(b.count) : null },
    { label: 'Average sleep', current: fmtHours(c.avgDuration), baseline: b.count ? fmtHours(b.avgDuration) : null },
    { label: 'Night-to-night variation', current: fmtHours(c.sdDuration), baseline: b.count >= 2 ? fmtHours(b.sdDuration) : null },
    { label: 'Sleep quality (1–5)', current: c.qualityCount ? c.avgQuality.toFixed(1) : '—', baseline: b.qualityCount ? b.avgQuality.toFixed(1) : null },
    { label: 'Fatigue (1–5)', current: c.fatigueCount ? c.avgFatigue.toFixed(1) : '—', baseline: b.fatigueCount ? b.avgFatigue.toFixed(1) : null },
  ];
  const basis = `Self-reported sleep logs (${cur.label} vs ${base.label}). Subjective records — not a medical assessment.`;
  if (c.count < 4) return { id: 'recovery', title: 'Recovery patterns', status: 'insufficient', headline: `${c.count} sleep record${c.count === 1 ? '' : 's'} in this period — at least 4 are needed to describe a pattern.`, details: ['Log sleep each morning in Sleep & Recovery or the Daily Log.'], metrics, basis };
  const details: string[] = [];
  if (c.sdDuration >= 75) details.push('Your sleep records show inconsistent sleep duration from night to night.');
  else if (c.count >= 4) details.push('Sleep duration was fairly regular across recorded nights.');
  if (c.fatigueCount >= 3 && c.avgFatigue >= 3.5) details.push('Reported fatigue was frequently moderate to high.');
  if (b.count < 4) return { id: 'recovery', title: 'Recovery patterns', status: 'baseline', headline: `Average recorded sleep: ${fmtHours(c.avgDuration)}. Comparisons begin once the previous period has at least 4 records.`, details, metrics, basis };
  const dDur = c.avgDuration - b.avgDuration;
  const dQ = c.qualityCount >= 3 && b.qualityCount >= 3 ? c.avgQuality - b.avgQuality : 0;
  const up = (dDur >= 30 ? 1 : 0) + (dQ >= 0.5 ? 1 : 0), down = (dDur <= -30 ? 1 : 0) + (dQ <= -0.5 ? 1 : 0);
  const status: DimensionStatus = up && down ? 'mixed' : up ? 'improved' : down ? 'declined' : 'stable';
  if (Math.abs(dDur) >= 30) details.unshift(`Average recorded sleep changed by ${signed(dDur, ' min')} compared with the ${base.label}.`);
  if (Math.abs(dQ) >= 0.5) details.push(`Self-rated sleep quality changed by ${dQ > 0 ? '+' : ''}${dQ.toFixed(1)} points.`);
  const headline = { improved: 'Recorded sleep has improved compared with your previous period.', declined: 'Recorded sleep was shorter or rated lower than in your previous period.', mixed: 'Sleep records show mixed changes.', stable: 'Recorded sleep has been similar to your previous period.' }[status as 'improved'];
  return { id: 'recovery', title: 'Recovery patterns', status, headline, details, metrics, basis };
}

// ── 4. General physical activity ──────────────────────────────────────────
export function analyzeActivity(d: AnalysisInput, cur: Range, base: Range): DimensionResult {
  const general = (r: Range) => d.activities.filter(inRange(r)).filter((a) => GENERAL_ACTIVITY.includes(a.kind));
  const c = general(cur), b = general(base);
  const mins = (xs: ActivityLog[]) => xs.reduce((n, a) => n + a.minutes, 0);
  const days = (xs: ActivityLog[]) => new Set(xs.map((a) => a.date)).size;
  const weeks = (r: Range) => Math.max(1, trackedDays(r, d.now, d.trackingStart) / 7);
  const cw = mins(c) / weeks(cur), bw = mins(b) / weeks(base);
  const byKind = new Map<string, number>();
  for (const a of c) byKind.set(a.kind, (byKind.get(a.kind) ?? 0) + a.minutes);
  const metrics: Metric[] = [
    { label: 'Minutes per week', current: String(Math.round(cw)), baseline: b.length || tracked(base, d.trackingStart) ? String(Math.round(bw)) : null },
    { label: 'Active days', current: String(days(c)), baseline: b.length || tracked(base, d.trackingStart) ? String(days(b)) : null },
  ];
  const basis = `Logged walking, cycling, recreation and general movement (${cur.label} vs ${base.label}). Training sessions are evaluated separately.`;
  const details = [...byKind.entries()].sort((x, y) => y[1] - x[1]).map(([k, m]) => `${k[0].toUpperCase()}${k.slice(1)}: ${m} min.`);
  if (!c.length) return { id: 'activity', title: 'General physical activity', status: 'insufficient', headline: 'No walking, cycling or other general activity logged in this period.', details: ['Log activities in the Daily Log to include them here.'], metrics, basis };
  if (!b.length && !tracked(base, d.trackingStart)) return { id: 'activity', title: 'General physical activity', status: 'baseline', headline: trackedDays(cur, d.now, d.trackingStart) < 7 ? `${mins(c)} minutes of general activity logged so far.` : `About ${Math.round(cw)} minutes per week of general activity logged.`, details, metrics, basis };
  const change = bw ? ((cw - bw) / bw) * 100 : 100;
  const status: DimensionStatus = change >= 20 ? 'improved' : change <= -20 ? 'declined' : 'stable';
  const headline = status === 'improved' ? `General activity increased compared with the ${base.label} (${Math.round(bw)} → ${Math.round(cw)} min/week).`
    : status === 'declined' ? `Less general activity was logged than in the ${base.label} (${Math.round(bw)} → ${Math.round(cw)} min/week).`
    : `General activity has been similar to the ${base.label} (~${Math.round(cw)} min/week).`;
  return { id: 'activity', title: 'General physical activity', status, headline, details, metrics, basis };
}

// ── 5. Wellness habits ────────────────────────────────────────────────────
export function analyzeWellness(d: AnalysisInput, cur: Range, base: Range): DimensionResult {
  const daysIn = (r: Range) => trackedDays(r, d.now, d.trackingStart);
  const stat = (r: Range) => {
    const h = hydrationTotals(d.hydration.filter(inRange(r)));
    const logged = [...h.values()].filter((v) => v > 0).length;
    const goal = [...h.values()].filter((v) => v >= d.hydrationGoalMl).length;
    const notes = d.notes.filter(inRange(r)).length;
    const sleepDays = d.sleep.filter(inRange(r)).length;
    const n = daysIn(r);
    return { logged, goal, notes, sleepDays, n, goalRate: n ? (goal / n) * 100 : 0 };
  };
  const c = stat(cur), b = stat(base);
  const hasBase = b.logged >= 3 && tracked(base, d.trackingStart);
  const metrics: Metric[] = [
    { label: 'Hydration goal days', current: `${c.goal}/${c.n}`, baseline: hasBase ? `${b.goal}/${b.n}` : null },
    { label: 'Days with water logged', current: String(c.logged), baseline: hasBase ? String(b.logged) : null },
    { label: 'Notes written', current: String(c.notes), baseline: hasBase ? String(b.notes) : null },
    { label: 'Sleep logged (days)', current: String(c.sleepDays), baseline: hasBase ? String(b.sleepDays) : null },
  ];
  const basis = `Hydration entries, notes and logging habits (${cur.label} vs ${base.label}). Describes habits only — not a health score.`;
  if (c.logged < 3) return { id: 'wellness', title: 'Wellness habits', status: 'insufficient', headline: 'Fewer than 3 days of hydration logged in this period.', details: ['Quick-add water from the Dashboard or Hydration page.'], metrics, basis };
  const details = [`Hydration goal reached on ${c.goal} of ${c.n} days.`];
  if (c.notes) details.push(`${c.notes} reflection or wellness note${c.notes === 1 ? '' : 's'} recorded.`);
  if (!hasBase) return { id: 'wellness', title: 'Wellness habits', status: 'baseline', headline: `Hydration goal reached on ${Math.round(c.goalRate)}% of days so far.`, details, metrics, basis };
  const diff = c.goalRate - b.goalRate;
  const status: DimensionStatus = diff >= 15 ? 'improved' : diff <= -15 ? 'declined' : 'stable';
  const headline = status === 'improved' ? `Hydration habits improved compared with the ${base.label} (${pct(b.goalRate)} → ${pct(c.goalRate)} of days at goal).`
    : status === 'declined' ? `Hydration goal was reached on fewer days than in the ${base.label} (${pct(b.goalRate)} → ${pct(c.goalRate)}).`
    : `Hydration habits have been similar to the ${base.label}.`;
  return { id: 'wellness', title: 'Wellness habits', status, headline, details, metrics, basis };
}

export function analyzeAll(d: AnalysisInput, cur: Range, base: Range): DimensionResult[] {
  return [analyzeProgression(d, cur, base), analyzeConsistency(d, cur, base), analyzeRecovery(d, cur, base), analyzeActivity(d, cur, base), analyzeWellness(d, cur, base)];
}
