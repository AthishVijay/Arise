import { useLiveQuery } from 'dexie-react-hooks';
import { BedDouble, Info, Moon, Pencil, Sunrise, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { db } from '../db/db';
import type { SleepLog } from '../types';
import { useToday } from '../hooks/data';
import { useSleepLogs } from '../hooks/intel';
import { compareSleepWithTraining, deleteSleep, fmtHours, fromMinutes, sleepStats } from '../services/sleep';
import { addDays, datesInRange, monthBounds, monthKey, monthLabel, prettyDate, shiftMonth } from '../lib/date';
import { emit } from '../services/events';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { EmptyState, PageHeader, Stat } from '../components/ui/Primitives';
import { ConfirmModal } from '../components/ui/Modal';
import { AXIS, ChartTooltip } from '../components/ui/Chart';
import { RecoveryPanel } from './Hydration';
import { SleepForm } from '../components/sleep/SleepForm';

export function Sleep() {
  const today = useToday();
  const logs = useSleepLogs();
  const sessions = useLiveQuery(() => db.sessions.where('status').equals('completed').toArray());
  const [editDate, setEditDate] = useState<string | null>(null);
  const [del, setDel] = useState<SleepLog | null>(null);

  const data = useMemo(() => {
    if (!logs) return null;
    const byDate = new Map(logs.map((l) => [l.date, l]));
    const week = logs.filter((l) => l.date > addDays(today, -7));
    const prevWeek = logs.filter((l) => l.date <= addDays(today, -7) && l.date > addDays(today, -14));
    const nights = datesInRange(addDays(today, -13), today).map((d) => {
      const l = byDate.get(d);
      return { day: prettyDate(d, { month: 'short', day: 'numeric' }), hours: l ? +(l.durationMin / 60).toFixed(2) : null, quality: l?.quality ?? null, fatigue: l?.fatigue ?? null };
    });
    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(monthKey(today), i - 5)).map((m) => {
      const { start, end } = monthBounds(m);
      const st = sleepStats(logs.filter((l) => l.date >= start && l.date <= end));
      return { month: monthLabel(m).split(' ')[0].slice(0, 3), hours: st.count ? +(st.avgDuration / 60).toFixed(2) : null, quality: st.qualityCount ? +st.avgQuality.toFixed(2) : null, nights: st.count };
    });
    return { week: sleepStats(week), prev: sleepStats(prevWeek), nights, months, all: sleepStats(logs) };
  }, [logs, today]);
  const comparison = useMemo(() => (logs && sessions ? compareSleepWithTraining(logs, sessions) : null), [logs, sessions]);

  if (!data || !logs) return null;
  const w = data.week;
  const has = logs.length > 0;

  return (
    <>
      <PageHeader eyebrow="Vitals" title="Sleep & Recovery" description="Self-reported sleep, energy and fatigue, compared only with your own history. This is not a medical or diagnostic tool." />

      <div className="grid grid-cols-12 gap-5">
        <Panel variant="system" className="col-span-7" eyebrow={editDate ? `Editing ${prettyDate(editDate)}` : 'Log last night'} action={editDate && <Button size="sm" variant="ghost" onClick={() => setEditDate(null)}>Back to today</Button>}>
          <SleepForm date={editDate ?? today} />
        </Panel>
        <Panel className="col-span-5" eyebrow="Last 7 days" action={<BedDouble className="h-4 w-4 text-dim" />}>
          {w.count ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-5">
              <Stat label="Average sleep" value={fmtHours(w.avgDuration)} sub={data.prev.count ? `Prev. week ${fmtHours(data.prev.avgDuration)}` : `${w.count} night${w.count === 1 ? '' : 's'} logged`} />
              <Stat label="Quality" value={w.qualityCount ? `${w.avgQuality.toFixed(1)}/5` : '—'} sub={w.qualityCount ? undefined : 'Not rated'} />
              <Stat label="Avg bedtime" icon={<Moon className="h-3 w-3" />} value={Number.isFinite(w.avgBedtime) ? fromMinutes(w.avgBedtime) : '—'} />
              <Stat label="Avg wake" icon={<Sunrise className="h-3 w-3" />} value={Number.isFinite(w.avgWake) ? fromMinutes(w.avgWake) : '—'} />
              <Stat label="Morning energy" value={w.energyCount ? `${w.avgEnergy.toFixed(1)}/5` : '—'} />
              <Stat label="Fatigue" value={w.fatigueCount ? `${w.avgFatigue.toFixed(1)}/5` : '—'} />
            </div>
          ) : <EmptyState icon={<Moon className="h-5 w-5" />} title="No sleep logged this week" description="Log a night to start seeing your patterns." className="py-6" />}
        </Panel>

        <Panel className="col-span-7" eyebrow="Last 14 nights" title="Duration & quality">
          {has ? (
            <div className="h-56">
              <ResponsiveContainer>
                <ComposedChart data={data.nights} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke={AXIS.grid} vertical={false} />
                  <XAxis dataKey="day" {...AXIS.x} interval={1} />
                  <YAxis yAxisId="h" {...AXIS.y} domain={[0, 12]} unit="h" />
                  <YAxis yAxisId="q" orientation="right" {...AXIS.y} domain={[0, 5]} ticks={[1, 3, 5]} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(70 184 255 / 0.06)' }} />
                  <Bar yAxisId="h" dataKey="hours" name="Sleep (h)" fill="#237FEA" radius={[4, 4, 0, 0]} maxBarSize={22} />
                  <Line yAxisId="q" dataKey="quality" name="Quality (1–5)" stroke="#46B8FF" strokeWidth={2} dot={{ r: 2.5 }} connectNulls />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState title="No data yet" description="Charts appear once you log sleep." className="py-10" />}
        </Panel>
        <Panel className="col-span-5" eyebrow="Monthly trend" title="Average per month">
          {has ? (
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={data.months} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid stroke={AXIS.grid} vertical={false} />
                  <XAxis dataKey="month" {...AXIS.x} />
                  <YAxis {...AXIS.y} domain={[0, 12]} unit="h" />
                  <Tooltip content={<ChartTooltip />} />
                  <Line dataKey="hours" name="Avg sleep (h)" stroke="#46B8FF" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState title="No data yet" className="py-10" />}
        </Panel>

        <Panel className="col-span-12" eyebrow="Compared with your training" title="Sleep and session completion" action={<Info className="h-4 w-4 text-dim" />}>
          {comparison && (
            <div className="grid grid-cols-12 gap-5">
              <div className="col-span-5 space-y-3">
                <p className="text-sm leading-relaxed text-ink/90" data-testid="sleep-comparison">{comparison.statement}</p>
                {comparison.sufficient && (
                  <div className="grid grid-cols-2 gap-3">
                    <Stat label={`After < ${fmtHours(comparison.thresholdMin)}`} value={`${Math.round(comparison.shorter.completion * 100)}%`} sub={`${comparison.shorter.n} sessions · sets completed`} />
                    <Stat label="After typical sleep" value={`${Math.round(comparison.typical.completion * 100)}%`} sub={`${comparison.typical.n} sessions · sets completed`} />
                  </div>
                )}
                <p className="text-xs leading-relaxed text-dim">"Shorter sleep" means at least 45 minutes below your own median. Many things affect training on a given day; these figures describe what happened together in your records and do not show that one caused the other.</p>
              </div>
              <div className="col-span-7 h-52">
                {comparison.pairs.length ? (
                  <ResponsiveContainer>
                    <ScatterChart margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                      <CartesianGrid stroke={AXIS.grid} />
                      <XAxis type="number" dataKey="h" name="Sleep" unit="h" {...AXIS.x} domain={[3, 11]} />
                      <YAxis type="number" dataKey="c" name="Completion" unit="%" {...AXIS.y} domain={[0, 100]} />
                      <ZAxis range={[40, 40]} />
                      <Tooltip content={<ChartTooltip />} />
                      <Scatter name="Session" data={comparison.pairs.map((p) => ({ h: +(p.sleepMin / 60).toFixed(1), c: Math.round(p.completion * 100) }))} fill="#46B8FF" />
                    </ScatterChart>
                  </ResponsiveContainer>
                ) : <EmptyState title="No paired records" description="Sessions are paired with sleep logged on the same morning." className="py-8" />}
              </div>
            </div>
          )}
        </Panel>

        <Panel className="col-span-12" eyebrow="History" title="Sleep records">
          {has ? (
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-[13px]">
                <thead className="eyebrow text-left"><tr><th className="py-2">Morning</th><th>Bed</th><th>Wake</th><th>Duration</th><th>Quality</th><th>Energy</th><th>Fatigue</th><th>Note</th><th /></tr></thead>
                <tbody>
                  {[...logs].reverse().map((l) => (
                    <tr key={l.id} className="border-t border-line/60">
                      <td className="py-2">{prettyDate(l.date)}</td>
                      <td className="num text-muted">{l.bedtime ?? '—'}</td>
                      <td className="num text-muted">{l.wakeTime ?? '—'}</td>
                      <td className="num">{fmtHours(l.durationMin)}</td>
                      <td className="num text-muted">{l.quality ?? '—'}</td>
                      <td className="num text-muted">{l.energy ?? '—'}</td>
                      <td className="num text-muted">{l.fatigue ?? '—'}</td>
                      <td className="max-w-[220px] truncate text-muted">{l.note}</td>
                      <td className="text-right whitespace-nowrap">
                        <Button size="icon-sm" variant="ghost" aria-label="Edit" onClick={() => { setEditDate(l.date); window.scrollTo?.({ top: 0 }); }}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon-sm" variant="ghost" aria-label="Delete" onClick={() => setDel(l)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="No sleep records" className="py-6" />}
        </Panel>
      </div>

      <RecoveryPanel today={today} />

      <ConfirmModal open={!!del} onClose={() => setDel(null)} danger title="Delete sleep record?" message={del ? `Remove the record for ${prettyDate(del.date)}?` : ''} confirmLabel="Delete"
        onConfirm={() => { if (del?.id) deleteSleep(del.id).catch((e) => emit({ type: 'error', message: e.message })); }} />
    </>
  );
}
