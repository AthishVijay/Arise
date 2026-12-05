import { ChevronLeft, ChevronRight, Download, FileText, Printer, Trophy } from 'lucide-react';
import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { loadTrackingStart } from '../services/progress';
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useProfile, useToday } from '../hooks/data';
import { useReportInput } from '../hooks/analysis';
import { buildMonthlyReport, reportToMarkdown, type MonthlyReport } from '../services/report';
import { fmtHours } from '../services/sleep';
import { monthBounds, monthKey, prettyDate, shiftMonth } from '../lib/date';
import { formatWeight } from '../lib/units';
import { navigate } from '../lib/router';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Chip, EmptyState, PageHeader, Stat } from '../components/ui/Primitives';
import { AXIS, ChartTooltip } from '../components/ui/Chart';
import { DimensionCard } from '../components/analysis/DimensionCard';

export function defaultReportMonth(today: string, trackingStart?: string): string {
  const cur = monthKey(today);
  return trackingStart && trackingStart < monthBounds(cur).start ? shiftMonth(cur, -1) : cur;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Report({ month: monthParam }: { month?: string }) {
  const today = useToday();
  const profile = useProfile();
  const valid = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : null;
  const tracking = useLiveQuery(async () => ({ start: await loadTrackingStart() }));
  const month = valid ?? defaultReportMonth(today, tracking?.start);
  const input = useReportInput(today, month);
  const report = useMemo(() => (input ? buildMonthlyReport(month, input) : null), [input, month]);
  if (!report || !tracking) return null;
  const units = profile?.units;
  const next = shiftMonth(month, 1);
  const canNext = next <= monthKey(today);

  return (
    <div className="report">
      <PageHeader
        eyebrow={`Monthly Hunter Report${report.partial ? ' · in progress' : ''}`}
        title={report.label}
        description="Built only from what you recorded, compared only with your own previous month. Not medical advice."
        actions={<div className="no-print flex items-center gap-2">
          <Button size="icon" variant="ghost" aria-label="Previous month" onClick={() => navigate(`/report/${shiftMonth(month, -1)}`)}><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="icon" variant="ghost" aria-label="Next month" disabled={!canNext} onClick={() => navigate(`/report/${next}`)}><ChevronRight className="h-4 w-4" /></Button>
          <Button icon={<Download className="h-4 w-4" />} onClick={() => download(`arise-report-${month}.md`, reportToMarkdown(report))}>Download</Button>
          <Button variant="primary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print / PDF</Button>
        </div>}
      />
      {!report.hasData ? (
        <Panel><EmptyState icon={<FileText className="h-5 w-5" />} title="Nothing recorded this month" description="The report fills in from your workouts, sleep, hydration and activity logs." /></Panel>
      ) : <ReportBody r={report} units={units} />}
    </div>
  );
}

function delta(cur: number, prev: number, unit = '') {
  if (!prev) return undefined;
  const d = Math.round(cur - prev);
  return `${d > 0 ? '+' : ''}${d}${unit} vs last month`;
}

function ReportBody({ r, units }: { r: MonthlyReport; units: 'metric' | 'imperial' | undefined }) {
  const c = r.completion;
  return (
    <div className="space-y-5">
      <Panel variant="system" eyebrow="Summary">
        <div className="grid grid-cols-6 gap-5">
          <Stat label="Plan completion" value={c.required ? `${c.pct}%` : '—'} sub={c.required ? `${c.completed}/${c.required} days${r.prevCompletion.required ? ` · last month ${r.prevCompletion.pct}%` : ''}` : 'No planned days yet'} />
          <Stat label="Workouts" value={r.stats.workoutsCompleted} sub={delta(r.stats.workoutsCompleted, r.prevStats.workoutsCompleted)} />
          <Stat label="Modified" value={c.modified} sub="Completed in adjusted form" />
          <Stat label="Planned rest" value={c.restDays} sub="Never counted as missed" />
          <Stat label="Missed" value={c.missed} />
          <Stat label="XP earned" value={r.stats.xpEarned.toLocaleString()} />
        </div>
      </Panel>

      <div className="grid grid-cols-2 gap-5">
        <Panel eyebrow="Completion" title="Planned days by week">
          <div className="h-48">
            <ResponsiveContainer>
              <BarChart data={r.weekly.map((w) => ({ week: prettyDate(w.week, { month: 'short', day: 'numeric' }), Completed: w.completed, Planned: w.required }))} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={AXIS.grid} vertical={false} />
                <XAxis dataKey="week" {...AXIS.x} />
                <YAxis {...AXIS.y} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(70 184 255 / 0.06)' }} />
                <Bar dataKey="Planned" fill="#1E3352" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                <Bar dataKey="Completed" fill="#46B8FF" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel eyebrow="Sleep" title="Nightly sleep" action={r.sleep.count ? <Chip tone="accent">{fmtHours(r.sleep.avgDuration)} avg</Chip> : undefined}>
          {r.sleep.count ? (
            <div className="h-48">
              <ResponsiveContainer>
                <ComposedChart data={r.sleepByDay.map((d) => ({ day: d.date.slice(8), hours: d.hours, quality: d.quality }))} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={AXIS.grid} vertical={false} />
                  <XAxis dataKey="day" {...AXIS.x} interval={2} />
                  <YAxis yAxisId="h" {...AXIS.y} domain={[0, 12]} />
                  <YAxis yAxisId="q" orientation="right" {...AXIS.y} domain={[0, 5]} hide />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar yAxisId="h" dataKey="hours" name="Sleep (h)" fill="#237FEA" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  <Line yAxisId="q" dataKey="quality" name="Quality" stroke="#46B8FF" dot={false} connectNulls isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState title="No sleep logged" description="Log sleep to include trends here." className="py-8" />}
          {r.sleep.count > 0 && <p className="mt-2 text-xs text-muted">{r.sleep.count} nights logged{r.prevSleep.count ? ` · last month ${fmtHours(r.prevSleep.avgDuration)} avg` : ''}{r.sleep.qualityCount ? ` · quality ${r.sleep.avgQuality.toFixed(1)}/5` : ''}{r.sleep.fatigueCount ? ` · fatigue ${r.sleep.avgFatigue.toFixed(1)}/5` : ''}.</p>}
        </Panel>
      </div>

      <div className="grid grid-cols-3 gap-5">
        <Panel eyebrow="Strength records" title={`${r.records.length} new personal best${r.records.length === 1 ? '' : 's'}`}>
          {r.records.length ? (
            <ul className="space-y-2">
              {r.records.slice(0, 6).map((x) => (
                <li key={x.exerciseId} className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="truncate">{x.name}</span>
                  <span className="num shrink-0 text-muted">{formatWeight(x.weight, units)} × {x.reps}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-xs text-dim">No new weighted personal bests this month.</p>}
        </Panel>
        <Panel eyebrow="Recovery & activity">
          <div className="grid grid-cols-2 gap-4">
            <Stat label="Recovery sessions" value={r.recovery.recoverySessions} sub={`${r.recovery.recoveryMinutes} min logged`} />
            <Stat label="General activity" value={`${r.recovery.generalMinutes}`} sub="minutes" />
          </div>
        </Panel>
        <Panel eyebrow="Hydration">
          <div className="grid grid-cols-2 gap-4">
            <Stat label="Goal days" value={r.stats.hydrationGoalDays} sub={delta(r.stats.hydrationGoalDays, r.prevStats.hydrationGoalDays)} />
            <Stat label="Avg / logged day" value={r.stats.avgHydrationMl ? `${(r.stats.avgHydrationMl / 1000).toFixed(1)} L` : '—'} />
          </div>
        </Panel>
      </div>

      <div>
        <div className="eyebrow mb-3">Analysis vs last month</div>
        <div className="grid grid-cols-2 gap-5 print-grid">{r.dimensions.map((d) => <DimensionCard key={d.id} d={d} />)}</div>
      </div>

      <div className="grid grid-cols-3 gap-5">
        <Panel eyebrow="Improvements" title="Since last month">
          {r.improvements.length ? <ul className="space-y-1.5">{r.improvements.map((x, i) => <li key={i} className="text-[13px] leading-relaxed text-ink/90">• {x}</li>)}</ul> : <p className="text-xs text-dim">No clear improvements could be identified from the recorded data.</p>}
        </Panel>
        <Panel eyebrow="Areas to focus on">
          {r.focus.length ? <ul className="space-y-1.5">{r.focus.map((x, i) => <li key={i} className="text-[13px] leading-relaxed text-ink/90">• {x}</li>)}</ul> : <p className="text-xs text-dim">Nothing stands out — keep going.</p>}
        </Panel>
        <Panel eyebrow="Achievements" action={<Trophy className="h-4 w-4 text-warn" />}>
          {r.achievements.length ? <ul className="space-y-1.5">{r.achievements.map((a, i) => <li key={i} className="flex justify-between text-[13px]"><span>{a.name}</span><span className="text-xs text-dim">{a.date}</span></li>)}</ul> : <p className="text-xs text-dim">No achievements unlocked this month.</p>}
        </Panel>
      </div>

      <Panel eyebrow="Suggested plan for next month" action={r.proposal && <Button size="sm" className="no-print" onClick={() => navigate(`/plan/${r.proposal!.id}`)}>Open proposal</Button>}>
        {r.proposal ? (
          <ul className="space-y-1.5">
            {r.proposal.suggestions.map((s) => <li key={s.id} className="text-[13px]"><span className={s.accepted ? 'text-accent' : 'text-dim'}>{s.accepted ? '✓' : '○'}</span> <span className="font-medium">{s.title}</span> <span className="text-muted">— {s.explanation}</span></li>)}
            <li className="pt-1 text-xs text-dim">Status: {r.proposal.status}. Changes only apply after your approval.</li>
          </ul>
        ) : <p className="text-xs text-dim">{r.partial ? 'Suggestions for next month are generated at the start of the next month.' : 'No proposal exists for the following month.'}</p>}
      </Panel>
    </div>
  );
}
