/**
 * MONTHLY HUNTER REPORT — a pure summary of one calendar month built only from
 * what the user recorded. Every section states when data is missing.
 */
import type { ActivityLog, PlanProposal, UnlockedAchievement, XpEvent } from '../types';
import { datesInRange, monthBounds, monthLabel, shiftMonth, weekStart } from '../lib/date';
import { epley } from './records';
import { computeMonthStats, rangeCompletion, type MonthStats, type RangeCompletion } from './stats';
import { analyzeAll, monthWindows, STATUS_LABELS, type AnalysisInput, type DimensionResult } from './analysis';
import { fmtHours, sleepStats, type SleepStats } from './sleep';
import { ACHIEVEMENT_MAP } from './progress';
import { GENERAL_ACTIVITY } from '../data/labels';

export interface ReportInput extends AnalysisInput {
  xp: XpEvent[];
  achievements: UnlockedAchievement[];
  proposal: PlanProposal | null;
}

export interface StrengthRecord { exerciseId: string; name: string; weight: number; reps: number; e1rm: number; date: string; previousBest: number | null }

export interface MonthlyReport {
  month: string;
  label: string;
  partial: boolean; // month still in progress
  hasData: boolean;
  completion: RangeCompletion;
  prevCompletion: RangeCompletion;
  stats: MonthStats;
  prevStats: MonthStats;
  dimensions: DimensionResult[];
  records: StrengthRecord[];
  sleep: SleepStats;
  prevSleep: SleepStats;
  sleepByDay: { date: string; hours: number | null; quality: number | null }[];
  recovery: { restDays: number; recoverySessions: number; recoveryMinutes: number; generalMinutes: number };
  weekly: { week: string; completed: number; required: number }[];
  achievements: { name: string; date: string }[];
  improvements: string[];
  focus: string[];
  proposal: PlanProposal | null;
}

function strengthRecords(d: ReportInput, start: string, end: string): StrengthRecord[] {
  const before = new Map<string, number>();
  const within = new Map<string, StrengthRecord>();
  for (const s of d.sessions) {
    if (s.status !== 'completed' || s.date > end) continue;
    for (const ex of s.exercises) {
      for (const set of ex.sets) {
        if (!set.done || !set.weight || !set.reps) continue;
        const e = epley(set.weight, set.reps);
        if (s.date < start) before.set(ex.exerciseId, Math.max(before.get(ex.exerciseId) ?? 0, e));
        else if (e > (within.get(ex.exerciseId)?.e1rm ?? 0)) within.set(ex.exerciseId, { exerciseId: ex.exerciseId, name: d.exerciseName(ex.exerciseId), weight: set.weight, reps: set.reps, e1rm: e, date: s.date, previousBest: null });
      }
    }
  }
  return [...within.values()]
    .filter((r) => r.e1rm > (before.get(r.exerciseId) ?? 0))
    .map((r) => ({ ...r, previousBest: before.get(r.exerciseId) ?? null }))
    .sort((a, b) => b.e1rm - a.e1rm);
}

export function buildMonthlyReport(month: string, d: ReportInput): MonthlyReport {
  const { start, end } = monthBounds(month);
  const prev = shiftMonth(month, -1);
  const pb = monthBounds(prev);
  const statsFor = (m: string) => computeMonthStats({ monthKey: m, schedule: d.schedule, sessions: d.sessions, activities: d.activities, hydration: d.hydration, xp: d.xp, hydrationGoalMl: d.hydrationGoalMl, now: d.now, trackingStart: d.trackingStart });
  const stats = statsFor(month), prevStats = statsFor(prev);
  const completion = rangeCompletion(start, end, d.schedule, d.sessions, d.activities, d.now, d.trackingStart);
  const prevCompletion = rangeCompletion(pb.start, pb.end, d.schedule, d.sessions, d.activities, d.now, d.trackingStart);
  const { current, baseline } = monthWindows(month);
  const dimensions = analyzeAll(d, current, baseline);
  const inMonth = <T extends { date: string }>(x: T) => x.date >= start && x.date <= end;
  const monthSleep = d.sleep.filter(inMonth);
  const sleep = sleepStats(monthSleep);
  const prevSleep = sleepStats(d.sleep.filter((x) => x.date >= pb.start && x.date <= pb.end));
  const sleepMap = new Map(monthSleep.map((l) => [l.date, l]));
  const lastDay = end < d.now ? end : d.now;
  const sleepByDay = start <= lastDay ? datesInRange(start, lastDay).map((date) => ({ date, hours: sleepMap.has(date) ? +(sleepMap.get(date)!.durationMin / 60).toFixed(2) : null, quality: sleepMap.get(date)?.quality ?? null })) : [];
  const acts: ActivityLog[] = d.activities.filter(inMonth);
  const recovery = {
    restDays: completion.restDays,
    recoverySessions: acts.filter((a) => a.kind === 'recovery' || a.kind === 'mobility').length + d.sessions.filter(inMonth).filter((s) => s.status === 'completed' && s.kind !== 'workout').length,
    recoveryMinutes: acts.filter((a) => a.kind === 'recovery' || a.kind === 'mobility').reduce((n, a) => n + a.minutes, 0),
    generalMinutes: acts.filter((a) => GENERAL_ACTIVITY.includes(a.kind)).reduce((n, a) => n + a.minutes, 0),
  };
  const weeks = new Map<string, { completed: number; required: number }>();
  for (const day of completion.days) {
    const w = weekStart(day.date);
    const r = weeks.get(w) ?? { completed: 0, required: 0 };
    const required = ['workout', 'recovery', 'mobility'].includes(day.kind) && day.date <= d.now && day.status !== 'inactive' && (day.date < d.now || day.status === 'done' || day.status === 'modified');
    if (required) { r.required++; if (day.status === 'done' || day.status === 'modified') r.completed++; }
    weeks.set(w, r);
  }
  const achievements = d.achievements
    .filter((a) => { const iso = new Date(a.unlockedAt); const ds = `${iso.getFullYear()}-${String(iso.getMonth() + 1).padStart(2, '0')}-${String(iso.getDate()).padStart(2, '0')}`; return ds >= start && ds <= end; })
    .map((a) => ({ name: ACHIEVEMENT_MAP.get(a.achievementId)?.name ?? a.achievementId, date: new Date(a.unlockedAt).toLocaleDateString() }));
  const records = strengthRecords(d, start, end);

  const improvements: string[] = dimensions.filter((x) => x.status === 'improved').map((x) => x.headline);
  if (records.length) improvements.push(`${records.length} new personal best${records.length === 1 ? '' : 's'} recorded.`);
  if (prevCompletion.required >= 4 && completion.required >= 4 && completion.pct - prevCompletion.pct >= 10 && !improvements.some((s) => s.includes('consistency'))) improvements.push(`Plan completion rose from ${prevCompletion.pct}% to ${completion.pct}%.`);

  const focus: string[] = [];
  for (const x of dimensions) {
    if (x.status === 'declined') focus.push(`${x.title}: ${x.headline}`);
    if (x.status === 'insufficient' && (x.id === 'recovery' || x.id === 'wellness')) focus.push(`${x.title}: more records would make this section meaningful (${x.headline.charAt(0).toLowerCase()}${x.headline.slice(1)})`);
  }
  if (completion.missed >= 3) focus.push(`${completion.missed} planned days were missed. If the schedule felt too full, consider fewer, more achievable sessions.`);

  const hasData = completion.completed > 0 || monthSleep.length > 0 || stats.hydrationByDay.some((h) => h.ml > 0) || acts.length > 0;
  return {
    month, label: monthLabel(month), partial: end >= d.now, hasData, completion, prevCompletion, stats, prevStats, dimensions, records, sleep, prevSleep, sleepByDay, recovery,
    weekly: [...weeks.entries()].map(([week, v]) => ({ week, ...v })),
    achievements, improvements, focus, proposal: d.proposal,
  };
}

const pctOrDash = (r: RangeCompletion) => (r.required ? `${r.pct}% (${r.completed}/${r.required})` : '—');

export function reportToMarkdown(r: MonthlyReport): string {
  const L: string[] = [];
  L.push(`# ARISE Monthly Hunter Report — ${r.label}${r.partial ? ' (in progress)' : ''}`, '');
  L.push('_Generated locally from your own records. Compared only with your own previous month. Not medical advice._', '');
  L.push('## Summary', '');
  L.push(`- Plan completion: ${pctOrDash(r.completion)} — previous month ${pctOrDash(r.prevCompletion)}`);
  L.push(`- Modified sessions: ${r.completion.modified}`, `- Missed planned days: ${r.completion.missed}`, `- Planned rest days: ${r.completion.restDays} (never counted as missed)`);
  L.push(`- Workouts completed: ${r.stats.workoutsCompleted}`, `- Sets completed: ${r.stats.setsCompleted}`, `- Training volume: ${Math.round(r.stats.volumeKg).toLocaleString()} kg`, `- XP earned: ${r.stats.xpEarned}`, '');
  L.push('## Analysis', '');
  for (const d of r.dimensions) {
    L.push(`### ${d.title} — ${STATUS_LABELS[d.status]}`, '', d.headline, '');
    d.details.forEach((x) => L.push(`- ${x}`));
    if (d.details.length) L.push('');
    L.push(`_Based on: ${d.basis}_`, '');
  }
  L.push('## Strength records', '');
  if (r.records.length) r.records.forEach((x) => L.push(`- ${x.name}: ${x.weight} kg × ${x.reps} (est. 1RM ${x.e1rm.toFixed(1)} kg${x.previousBest ? `, previous ${x.previousBest.toFixed(1)}` : ', first record'}) on ${x.date}`));
  else L.push('No new weighted personal bests this month.');
  L.push('', '## Sleep', '');
  if (r.sleep.count) {
    L.push(`- Nights logged: ${r.sleep.count}`, `- Average sleep: ${fmtHours(r.sleep.avgDuration)}${r.prevSleep.count ? ` (previous month ${fmtHours(r.prevSleep.avgDuration)})` : ''}`);
    if (r.sleep.qualityCount) L.push(`- Average quality: ${r.sleep.avgQuality.toFixed(1)}/5`);
    if (r.sleep.fatigueCount) L.push(`- Average fatigue: ${r.sleep.avgFatigue.toFixed(1)}/5`);
  } else L.push('No sleep was logged this month.');
  L.push('', '## Recovery & activity', '', `- Recovery / mobility sessions: ${r.recovery.recoverySessions} (${r.recovery.recoveryMinutes} min logged)`, `- General activity: ${r.recovery.generalMinutes} min`, '');
  L.push('## Hydration', '', `- Goal reached on ${r.stats.hydrationGoalDays} days`, `- Average on logged days: ${r.stats.avgHydrationMl} ml`, '');
  L.push('## Achievements', '');
  if (r.achievements.length) r.achievements.forEach((a) => L.push(`- ${a.name} (${a.date})`)); else L.push('No achievements unlocked this month.');
  L.push('', '## Improvements since last month', '');
  if (r.improvements.length) r.improvements.forEach((x) => L.push(`- ${x}`)); else L.push('No clear improvements could be identified from the recorded data.');
  L.push('', '## Areas to focus on', '');
  if (r.focus.length) r.focus.forEach((x) => L.push(`- ${x}`)); else L.push('Nothing stands out — keep going.');
  L.push('', '## Suggested plan for next month', '');
  if (r.proposal) {
    L.push(`Status: ${r.proposal.status}`, '');
    r.proposal.suggestions.forEach((s) => L.push(`- ${s.accepted ? '[x]' : '[ ]'} ${s.title} — ${s.explanation}`));
  } else L.push('No plan proposal exists for the following month yet.');
  L.push('');
  return L.join('\n');
}
