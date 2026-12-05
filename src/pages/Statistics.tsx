import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, ChevronLeft, ChevronRight, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '../db/db';
import { useExerciseMap, useToday } from '../hooks/data';
import { monthBounds, monthKey, monthLabel, parseISODate, prettyDate, shiftMonth, weekStart, WEEKDAY_SHORT, WEEK_ORDER } from '../lib/date';
import { cn } from '../lib/cn';
import { navigate } from '../lib/router';
import { computeMonthStats, type CalendarDay } from '../services/stats';
import { personalRecords, strengthSeries } from '../services/records';
import { ACHIEVEMENT_MAP, loadTrackingStart } from '../services/progress';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { EmptyState, PageHeader, PageLoading, Select, Stat } from '../components/ui/Primitives';
import { AXIS, ChartTooltip } from '../components/ui/Chart';
import { AchievementIcon } from '../components/workout/AchievementIcon';

export function Statistics() {
  const today = useToday();
  const [month, setMonth] = useState(monthKey(today));
  const exMap = useExerciseMap();
  const data = useLiveQuery(async () => {
    const settings = await db.settings.get('app');
    if (!settings) return undefined;
    const [schedule, sessions, activities, hydration, xp, achievements, trackingStart] = await Promise.all([
      db.schedule.toArray(), db.sessions.toArray(), db.activities.toArray(), db.hydration.toArray(), db.xp.toArray(), db.achievements.toArray(), loadTrackingStart(),
    ]);
    const stats = computeMonthStats({ monthKey: month, schedule, sessions, activities, hydration, xp, hydrationGoalMl: settings.hydrationGoalMl, now: today, trackingStart });
    const { start, end } = monthBounds(month);
    const monthAch = achievements.filter((a) => { const d = new Date(a.unlockedAt); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; return k === month; });
    return { stats, sessions, goal: settings.hydrationGoalMl, monthAch, start, end };
  }, [month, today]);

  const trackable = useMemo(() => {
    if (!data) return [];
    return personalRecords(data.sessions).map((p) => p.exerciseId);
  }, [data]);
  const [exId, setExId] = useState('');
  const selectedEx = exId || trackable[0] || '';

  if (!data) return <PageLoading />;
  const { stats } = data;
  const isCurrent = month === monthKey(today);
  const series = selectedEx ? strengthSeries(data.sessions, selectedEx).map((p) => ({ ...p, label: prettyDate(p.date, { month: 'short', day: 'numeric' }) })) : [];

  // Weekly consistency within the month
  const weeks = new Map<string, number>();
  for (const s of data.sessions) {
    if (s.status !== 'completed' || s.kind !== 'workout' || s.date < data.start || s.date > data.end) continue;
    const w = weekStart(s.date);
    weeks.set(w, (weeks.get(w) ?? 0) + 1);
  }
  const weekRows: { label: string; workouts: number }[] = [];
  for (let w = weekStart(data.start); w <= data.end; w = shiftDays(w, 7)) weekRows.push({ label: prettyDate(w, { month: 'short', day: 'numeric' }), workouts: weeks.get(w) ?? 0 });

  const dayLabel = (d: string) => String(parseISODate(d).getDate());

  return (
    <div>
      <PageHeader
        eyebrow="Analytics"
        title="Monthly Statistics"
        description="Completion counts only planned training, recovery and mobility days. Rest days never count against you."
        actions={
          <div className="flex items-center gap-1.5">
            <Button size="icon" variant="secondary" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft className="h-4 w-4" /></Button>
            <div className="w-40 text-center font-display text-sm font-medium">{monthLabel(month)}</div>
            <Button size="icon" variant="secondary" aria-label="Next month" disabled={isCurrent} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight className="h-4 w-4" /></Button>
            {!isCurrent && <Button variant="ghost" onClick={() => setMonth(monthKey(today))}>Current</Button>}
          </div>
        }
      />

      <div className="panel mb-5 grid grid-cols-7 divide-x divide-line">
        {[
          ['Completion', stats.requiredDays ? `${stats.completionPct}%` : '—', stats.requiredDays ? `${stats.completedRequired}/${stats.requiredDays} planned days` : 'no planned days due yet'],
          ['Workouts', stats.workoutsCompleted, 'completed'],
          ['Exercises', stats.exercisesCompleted, `${stats.setsCompleted} sets`],
          ['Volume', `${(stats.volumeKg / 1000).toFixed(1)}t`, `${stats.volumeKg.toLocaleString()} kg`],
          ['Active time', `${Math.floor(stats.activeMinutes / 60)}h ${stats.activeMinutes % 60}m`, 'training + recovery'],
          ['XP earned', stats.xpEarned.toLocaleString(), 'this month'],
          ['Best streak', `${stats.longestStreak}d`, 'rest days keep it alive'],
        ].map(([l, v, s]) => <div key={l as string} className="px-5 py-4"><Stat label={l as string} value={v} sub={s} /></div>)}
      </div>

      <div className="grid grid-cols-12 gap-5">
        <Panel className="col-span-5" eyebrow="Workout completion calendar">
          <Calendar days={stats.calendar} today={today} />
          <div className="mt-4 flex flex-wrap gap-3 text-[10.5px] text-muted">
            <Legend className="border-accent/40 bg-accent/25" label="Completed" />
            <Legend className="border-warn/35 bg-warn/15" label="Modified" />
            <Legend className="border-success/30 bg-success/20" label="Bonus" />
            <Legend className="border-danger/25 bg-danger/10" label="Missed" />
            <Legend className="border-line bg-deep" label="Rest / optional" />
            <Legend className="border-line bg-transparent" label="Upcoming" />
          </div>
        </Panel>

        <Panel className="col-span-7" eyebrow="XP earned per day">
          <div className="h-[260px]">
            <ResponsiveContainer>
              <BarChart data={stats.xpByDay.map((d) => ({ ...d, label: dayLabel(d.date) }))} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={AXIS.grid} vertical={false} />
                <XAxis dataKey="label" {...AXIS.x} interval={2} />
                <YAxis {...AXIS.y} allowDecimals={false} />
                <Tooltip content={<ChartTooltip unit="XP" />} cursor={{ fill: 'rgb(70 184 255 / 0.05)' }} />
                <Bar dataKey="xp" name="XP" fill="#46B8FF" fillOpacity={0.85} radius={[3, 3, 0, 0]} maxBarSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="col-span-7" eyebrow="Strength progression" action={trackable.length > 0 && (
          <Select value={selectedEx} onChange={(e) => setExId(e.target.value)} className="h-8 w-56 py-1 text-xs" aria-label="Exercise">
            {trackable.map((id) => <option key={id} value={id}>{exMap.get(id)?.name ?? id}</option>)}
          </Select>
        )}>
          {series.length > 1 ? (
            <div className="h-60">
              <ResponsiveContainer>
                <LineChart data={series} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={AXIS.grid} vertical={false} />
                  <XAxis dataKey="label" {...AXIS.x} />
                  <YAxis {...AXIS.y} domain={['dataMin - 5', 'dataMax + 5']} />
                  <Tooltip content={<ChartTooltip unit="kg" />} cursor={{ stroke: AXIS.grid }} />
                  <Line type="monotone" dataKey="e1rm" name="Est. 1RM" stroke="#46B8FF" strokeWidth={2} dot={{ r: 3, fill: '#46B8FF', strokeWidth: 0 }} />
                  <Line type="monotone" dataKey="weight" name="Top weight" stroke="#5A6B84" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<BarChart3 className="h-5 w-5" />} title={trackable.length ? 'Need at least two sessions' : 'No strength data yet'} description="Log weights for an exercise across sessions to see your estimated 1RM trend (all-time)." />
          )}
        </Panel>

        <Panel className="col-span-5" eyebrow="Training consistency · workouts per week">
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={weekRows} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={AXIS.grid} vertical={false} />
                <XAxis dataKey="label" {...AXIS.x} />
                <YAxis {...AXIS.y} allowDecimals={false} domain={[0, (max: number) => Math.max(4, max)]} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(70 184 255 / 0.05)' }} />
                <ReferenceLine y={3} stroke="#46B8FF" strokeDasharray="4 4" strokeOpacity={0.4} />
                <Bar dataKey="workouts" name="Workouts" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {weekRows.map((w, i) => <Cell key={i} fill={w.workouts > 5 ? '#F2B65A' : '#46B8FF'} fillOpacity={w.workouts >= 3 ? 0.9 : 0.5} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="col-span-8" eyebrow="Hydration history" action={<span className="text-xs text-muted">{stats.hydrationGoalDays} goal days · avg {stats.avgHydrationMl.toLocaleString()} ml</span>}>
          <div className="h-52">
            <ResponsiveContainer>
              <BarChart data={stats.hydrationByDay.map((d) => ({ ...d, label: dayLabel(d.date) }))} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={AXIS.grid} vertical={false} />
                <XAxis dataKey="label" {...AXIS.x} interval={2} />
                <YAxis {...AXIS.y} />
                <Tooltip content={<ChartTooltip unit="ml" />} cursor={{ fill: 'rgb(70 184 255 / 0.05)' }} />
                <ReferenceLine y={data.goal} stroke="#46B8FF" strokeDasharray="4 4" strokeOpacity={0.5} />
                <Bar dataKey="ml" name="Water" radius={[3, 3, 0, 0]} maxBarSize={14}>
                  {stats.hydrationByDay.map((d) => <Cell key={d.date} fill={d.ml >= data.goal ? '#46B8FF' : '#237FEA'} fillOpacity={d.ml >= data.goal ? 0.9 : 0.45} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="col-span-4" eyebrow="Achievements this month">
          {data.monthAch.length ? (
            <ul className="space-y-2">
              {data.monthAch.map((u) => {
                const a = ACHIEVEMENT_MAP.get(u.achievementId);
                return a ? (
                  <li key={u.id} className="flex items-center gap-3">
                    <AchievementIcon name={a.icon} tier={a.tier} size="sm" />
                    <div><div className="text-[13px] font-medium">{a.name}</div><div className="text-[11px] text-muted">{new Date(u.unlockedAt).toLocaleDateString()}</div></div>
                  </li>
                ) : null;
              })}
            </ul>
          ) : <EmptyState icon={<Trophy className="h-5 w-5" />} title="None this month" className="py-6" />}
        </Panel>
      </div>
    </div>
  );
}

function shiftDays(iso: string, n: number) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function Legend({ className, label }: { className: string; label: string }) {
  return <span className="flex items-center gap-1.5"><span className={cn('h-2.5 w-2.5 rounded-[3px] border', className)} />{label}</span>;
}

function Calendar({ days, today }: { days: CalendarDay[]; today: string }) {
  const lead = (parseISODate(days[0].date).getDay() + 6) % 7;
  const style: Record<CalendarDay['status'], string> = {
    done: 'border-accent/40 bg-accent/20 text-ink',
    modified: 'border-warn/35 bg-warn/15 text-ink',
    bonus: 'border-success/30 bg-success/15 text-ink',
    missed: 'border-danger/25 bg-danger/[0.08] text-muted',
    pending: 'border-accent/50 bg-transparent text-ink',
    rest: 'border-line bg-deep text-dim',
    optional: 'border-line bg-deep text-dim',
    future: 'border-line/60 bg-transparent text-dim',
    inactive: 'border-transparent bg-deep/40 text-dim/60',
  };
  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 gap-1.5">
        {WEEK_ORDER.map((d) => <div key={d} className="eyebrow text-center text-[9px]">{WEEKDAY_SHORT[d]}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: lead }, (_, i) => <div key={`l${i}`} />)}
        {days.map((d) => (
          <button
            key={d.date}
            onClick={() => d.date <= today && navigate(`/log/${d.date}`)}
            title={`${d.title} · ${d.status}`}
            className={cn('num relative flex aspect-square items-center justify-center rounded-lg border text-xs transition-transform hover:scale-105', style[d.status], d.date === today && 'ring-1 ring-accent ring-offset-2 ring-offset-panel')}
          >
            {parseISODate(d.date).getDate()}
          </button>
        ))}
      </div>
    </div>
  );
}
