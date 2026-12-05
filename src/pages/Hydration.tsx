import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, Bell, BellOff, Droplets, HeartPulse, Moon, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '../db/db';
import { useHydrationTotal, useSettings, useToday } from '../hooks/data';
import { HYDRATION_LIMITS } from '../data/defaults';
import { addDays, datesInRange, monthBounds, monthKey, monthLabel, prettyDate, weekDates } from '../lib/date';
import { addWater, intakeCaution, removeWater, validateAmount, validateGoal } from '../services/hydration';
import { logActivity } from '../services/journal';
import { hydrationTotals } from '../services/stats';
import { emit } from '../services/events';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Chip, EmptyState, Field, Input, PageHeader, PageLoading, Select, Stat, Toggle } from '../components/ui/Primitives';
import { ProgressRing } from '../components/ui/Progress';
import { AXIS, ChartTooltip } from '../components/ui/Chart';

export function Hydration() {
  const today = useToday();
  const settings = useSettings();
  const total = useHydrationTotal(today);
  const entries = useLiveQuery(() => db.hydration.where('date').equals(today).reverse().sortBy('at'), [today]);
  const history = useLiveQuery(async () => {
    const start = addDays(today, -13);
    const m = monthBounds(monthKey(today));
    const from = start < m.start ? start : m.start;
    return hydrationTotals(await db.hydration.where('date').between(from, today, true, true).toArray());
  }, [today]);
  const [custom, setCustom] = useState('');
  const [customErr, setCustomErr] = useState<string | null>(null);

  if (!settings || !history) return <PageLoading />;
  const goal = settings.hydrationGoalMl;
  const pct = (total ?? 0) / goal;
  const caution = intakeCaution(total ?? 0);

  const add = async (ml: number) => {
    try { await addWater(today, ml); } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
  };
  const addCustom = async () => {
    const ml = Number(custom);
    const err = validateAmount(ml);
    if (err) return setCustomErr(err);
    setCustomErr(null);
    await add(ml);
    setCustom('');
  };

  const last14 = datesInRange(addDays(today, -13), today).map((d) => ({ date: d, label: prettyDate(d, { month: 'short', day: 'numeric' }), ml: history.get(d) ?? 0 }));
  const { start: mStart } = monthBounds(monthKey(today));
  const monthDays = datesInRange(mStart, today);
  const monthLogged = monthDays.map((d) => history.get(d) ?? 0);
  const goalDays = monthLogged.filter((v) => v >= goal).length;
  const loggedDays = monthLogged.filter((v) => v > 0).length;
  const avg = loggedDays ? Math.round(monthLogged.reduce((a, b) => a + b, 0) / loggedDays) : 0;

  return (
    <div>
      <PageHeader eyebrow="Vitals" title="Hydration" description="Steady hydration supports training and recovery. Drink to thirst — more is not better. Sleep and recovery logging lives in Sleep & Recovery." />

      <div className="grid grid-cols-12 gap-5">
        <Panel variant="system" className="col-span-5" eyebrow="Today">
          <div className="flex items-center gap-6">
            <ProgressRing value={pct} size={168} stroke={9}>
              <Droplets className="h-5 w-5 text-accent" />
              <span className="num mt-1 text-3xl font-semibold">{(total ?? 0).toLocaleString()}</span>
              <span className="text-xs text-muted">of {goal.toLocaleString()} ml</span>
            </ProgressRing>
            <div className="flex-1 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {settings.quickAddMl.map((ml) => (
                  <Button key={ml} variant="secondary" className="h-14 flex-col gap-0.5" onClick={() => add(ml)}>
                    <Plus className="h-3.5 w-3.5 text-accent" /><span className="num text-[13px]">{ml} ml</span>
                  </Button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input type="number" min={1} max={HYDRATION_LIMITS.maxSingleEntry} placeholder="Custom ml" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addCustom()} aria-label="Custom amount" />
                <Button variant="primary" onClick={addCustom}>Add</Button>
              </div>
              {customErr && <p className="text-xs text-danger">{customErr}</p>}
              {pct >= 1 && !caution && <Chip tone="success">Goal reached — no need to push further.</Chip>}
            </div>
          </div>
          {caution && (
            <div className="mt-4 flex items-start gap-2 rounded-[10px] border border-warn/25 bg-warn/[0.06] px-3 py-2 text-xs text-warn">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{caution}
            </div>
          )}
        </Panel>

        <Panel className="col-span-4" eyebrow="Today's entries">
          {entries && entries.length > 0 ? (
            <ul className="max-h-64 divide-y divide-line overflow-y-auto pr-1">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-3"><Droplets className="h-3.5 w-3.5 text-accent/70" /><span className="num text-sm">{e.amountMl} ml</span></div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-dim">{new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <Button size="icon-sm" variant="ghost" className="hover:text-danger" aria-label="Remove entry" onClick={() => removeWater(e.id!)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={<Droplets className="h-5 w-5" />} title="Nothing logged yet" description="Use quick-add to record a glass." className="py-6" />}
        </Panel>

        <Panel className="col-span-3" eyebrow={monthLabel(monthKey(today))}>
          <div className="space-y-4">
            <Stat label="Goal days" value={<>{goalDays}<span className="text-sm text-muted"> / {monthDays.length}</span></>} />
            <Stat label="Daily average" value={<>{avg.toLocaleString()}<span className="text-sm text-muted"> ml</span></>} sub={`${loggedDays} ${loggedDays === 1 ? 'day' : 'days'} logged`} />
          </div>
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-12 gap-5">
        <Panel className="col-span-8" eyebrow="Last 14 days">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={last14} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={AXIS.grid} vertical={false} />
                <XAxis dataKey="label" {...AXIS.x} interval={1} />
                <YAxis {...AXIS.y} />
                <Tooltip content={<ChartTooltip unit="ml" />} cursor={{ fill: 'rgb(70 184 255 / 0.05)' }} />
                <ReferenceLine y={goal} stroke="#46B8FF" strokeDasharray="4 4" strokeOpacity={0.5} label={{ value: 'Goal', fill: '#8294AD', fontSize: 10, position: 'insideTopLeft' }} />
                <Bar dataKey="ml" name="Water" radius={[4, 4, 0, 0]} maxBarSize={26}>
                  {last14.map((d) => <Cell key={d.date} fill={d.ml >= goal ? '#46B8FF' : '#237FEA'} fillOpacity={d.ml >= goal ? 0.9 : 0.5} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <ReminderPanel />
      </div>

    </div>
  );
}

function ReminderPanel() {
  const settings = useSettings();
  const [goal, setGoal] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  useEffect(() => { if (settings) setGoal(String(settings.hydrationGoalMl)); }, [settings?.hydrationGoalMl]);
  if (!settings) return null;

  const saveGoal = async () => {
    const v = Number(goal);
    const e = validateGoal(v);
    setErr(e);
    if (!e) { await db.settings.update('app', { hydrationGoalMl: Math.round(v) }); emit({ type: 'info', message: 'Hydration goal updated.' }); }
  };
  const toggleReminders = async (on: boolean) => {
    await db.settings.update('app', { remindersEnabled: on });
    if (on && perm === 'default') setPerm(await Notification.requestPermission());
  };

  return (
    <Panel className="col-span-4" eyebrow="Goal & reminders">
      <Field label="Daily goal (ml)" error={err} hint={`${HYDRATION_LIMITS.minGoal}–${HYDRATION_LIMITS.maxGoal} ml. Needs vary with body size, climate and activity.`}>
        <div className="flex gap-2">
          <Input type="number" value={goal} onChange={(e) => setGoal(e.target.value)} step={100} />
          <Button onClick={saveGoal} disabled={Number(goal) === settings.hydrationGoalMl}>Save</Button>
        </div>
      </Field>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
        <div className="flex items-center gap-2 text-sm">{settings.remindersEnabled ? <Bell className="h-4 w-4 text-accent" /> : <BellOff className="h-4 w-4 text-dim" />} Reminders</div>
        <Toggle checked={settings.remindersEnabled} onChange={toggleReminders} label="Hydration reminders" />
      </div>
      {settings.remindersEnabled && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Field label="Every">
            <Select value={settings.reminderIntervalMin} onChange={(e) => db.settings.update('app', { reminderIntervalMin: Number(e.target.value) })}>
              {[60, 90, 120, 180].map((m) => <option key={m} value={m}>{m} min</option>)}
            </Select>
          </Field>
          <Field label="From">
            <Select value={settings.reminderStartHour} onChange={(e) => db.settings.update('app', { reminderStartHour: Number(e.target.value) })}>
              {Array.from({ length: 12 }, (_, i) => i + 5).map((h) => <option key={h} value={h}>{h}:00</option>)}
            </Select>
          </Field>
          <Field label="Until">
            <Select value={settings.reminderEndHour} onChange={(e) => db.settings.update('app', { reminderEndHour: Number(e.target.value) })}>
              {Array.from({ length: 10 }, (_, i) => i + 15).map((h) => <option key={h} value={h}>{h}:00</option>)}
            </Select>
          </Field>
          <p className="col-span-3 text-[11px] text-dim">
            Reminders show while the app is open and stop once your goal is met.
            {perm === 'denied' && ' Browser notifications are blocked; in-app notices only.'}
            {perm === 'unsupported' && ' Browser notifications unsupported; in-app notices only.'}
          </p>
        </div>
      )}
    </Panel>
  );
}

export function RecoveryPanel({ today }: { today: string }) {
  const data = useLiveQuery(async () => {
    const week = weekDates(today);
    const [sessions, activities, lastWorkout] = await Promise.all([
      db.sessions.where('date').between(week[0], week[6], true, true).toArray(),
      db.activities.where('date').between(addDays(today, -13), today, true, true).reverse().sortBy('at'),
      db.sessions.where('status').equals('completed').filter((s) => s.kind === 'workout').reverse().sortBy('date'),
    ]);
    const trainingDays = new Set(sessions.filter((s) => s.status === 'completed' && s.kind === 'workout').map((s) => s.date)).size;
    const restToday = activities.some((a) => a.date === today && a.kind === 'rest');
    const last = lastWorkout[0]?.date;
    const daysSince = last ? Math.round((new Date(today).getTime() - new Date(last).getTime()) / 86400000) : null;
    return { trainingDays, restToday, daysSince, recent: activities.filter((a) => a.kind === 'rest' || a.kind === 'recovery' || a.kind === 'mobility').slice(0, 6), workedOutToday: last === today };
  }, [today]);
  const [minutes, setMinutes] = useState('20');
  const [kind, setKind] = useState<'recovery' | 'mobility'>('recovery');
  if (!data) return null;

  const load = data.trainingDays >= 5 ? { label: 'High', tone: 'warn' as const, tip: 'Five or more training days this week. Prioritise sleep and a full rest day.' }
    : data.trainingDays >= 3 ? { label: 'Optimal', tone: 'success' as const, tip: 'A balanced week. Keep recovery days easy.' }
    : { label: 'Light', tone: 'accent' as const, tip: 'Room for your planned sessions this week.' };

  const log = async (k: 'recovery' | 'mobility' | 'rest') => {
    try { await logActivity(today, k, Number(minutes), ''); } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
  };

  return (
    <div className="mt-5 grid grid-cols-12 gap-5">
      <Panel className="col-span-4" eyebrow="Recovery status" action={<HeartPulse className="h-4 w-4 text-dim" />}>
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Weekly load" value={<span className={load.tone === 'warn' ? 'text-warn' : load.tone === 'success' ? 'text-success' : 'text-accent'}>{load.label}</span>} sub={`${data.trainingDays} training days`} />
          <Stat label="Since last workout" value={data.daysSince === null ? '—' : data.daysSince === 0 ? 'Today' : `${data.daysSince}d`} />
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted">{load.tip}</p>
      </Panel>
      <Panel className="col-span-4" eyebrow="Log recovery">
        <div className="grid grid-cols-2 gap-2">
          <Field label="Type">
            <Select value={kind} onChange={(e) => setKind(e.target.value as 'recovery' | 'mobility')}>
              <option value="recovery">Active recovery</option>
              <option value="mobility">Mobility</option>
            </Select>
          </Field>
          <Field label="Minutes"><Input type="number" min={1} max={600} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></Field>
        </div>
        <div className="mt-3 flex gap-2">
          <Button variant="primary" className="flex-1" onClick={() => log(kind)}>Log session</Button>
          <Button variant="subtle" icon={<Moon className="h-4 w-4" />} disabled={data.restToday || data.workedOutToday} onClick={() => log('rest')} title={data.workedOutToday ? 'You trained today' : undefined}>
            {data.restToday ? 'Rested' : 'Rest day'}
          </Button>
        </div>
      </Panel>
      <Panel className="col-span-4" eyebrow="Recent recovery">
        {data.recent.length ? (
          <ul className="space-y-1.5">
            {data.recent.map((a) => (
              <li key={a.id} className="flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2">{a.kind === 'rest' ? <Moon className="h-3.5 w-3.5 text-muted" /> : <HeartPulse className="h-3.5 w-3.5 text-success" />}<span className="capitalize">{a.kind}</span>{a.kind !== 'rest' && <span className="num text-muted">· {a.minutes} min</span>}</span>
                <span className="text-xs text-dim">{prettyDate(a.date, { month: 'short', day: 'numeric' })}</span>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No recovery logged" description="Walks, stretching and rest days all count." className="py-4" />}
      </Panel>
    </div>
  );
}
