import { useLiveQuery } from 'dexie-react-hooks';
import { Activity, BedDouble, CalendarDays, ChevronLeft, ChevronRight, Droplets, Dumbbell, Moon, NotebookPen, Pencil, Play, Trash2, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { useHydrationTotal, useSchedule, useSettings, useToday } from '../hooks/data';
import { useDailyQuests } from '../hooks/progress';
import { ACTIVITY_LABELS, DAY_KIND_LABELS } from '../data/labels';
import { addDays, formatDuration, prettyDate } from '../lib/date';
import { navigate } from '../lib/router';
import { dayStatus, resolveDay, type DayStatus } from '../services/schedule';
import { loadTrackingStart } from '../services/progress';
import { removeWater, updateWater } from '../services/hydration';
import { MODIFICATION_LABELS } from '../data/labels';
import { SleepForm } from '../components/sleep/SleepForm';
import { Modal } from '../components/ui/Modal';
import { addNote, deleteActivity, deleteNote, logActivity, updateActivity, updateNote } from '../services/journal';
import { startSession } from '../services/workout';
import { completedSetCount } from '../services/records';
import { emit } from '../services/events';
import type { ActivityLog, NoteEntry } from '../types';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Chip, EmptyState, Field, Input, PageHeader, PageLoading, Segmented, Select, Textarea } from '../components/ui/Primitives';
import { ProgressBar } from '../components/ui/Progress';
import { QuestList } from '../components/workout/QuestList';


export function DailyLog({ initialDate }: { initialDate?: string }) {
  const today = useToday();
  const [date, setDate] = useState(initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : today);
  useEffect(() => { if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) setDate(initialDate); }, [initialDate]);

  const schedule = useSchedule();
  const settings = useSettings();
  const quests = useDailyQuests(date);
  const hydration = useHydrationTotal(date);
  const sessions = useLiveQuery(() => db.sessions.where('date').equals(date).toArray(), [date]);
  const activities = useLiveQuery(() => db.activities.where('date').equals(date).toArray(), [date]);
  const notes = useLiveQuery(() => db.notes.where('date').equals(date).reverse().sortBy('at'), [date]);
  const xp = useLiveQuery(() => db.xp.where('date').equals(date).toArray(), [date]);
  const water = useLiveQuery(() => db.hydration.where('date').equals(date).sortBy('at'), [date]);
  const trackingStart = useLiveQuery(async () => ({ v: await loadTrackingStart() }));
  const [editAct, setEditAct] = useState<ActivityLog | null>(null);
  const [editNote, setEditNote] = useState<NoteEntry | null>(null);
  const [noteCat, setNoteCat] = useState<NoteEntry['category']>('reflection');
  const [distance, setDistance] = useState('');

  const [kind, setKind] = useState<ActivityLog['kind']>('recovery');
  const [minutes, setMinutes] = useState('20');
  const [actNote, setActNote] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);

  if (!schedule || !settings) return <PageLoading />;
  const resolved = resolveDay(date, schedule);
  const isFuture = date > today;
  const xpTotal = (xp ?? []).reduce((a, e) => a + e.amount, 0);
  const status: DayStatus | null = sessions && activities && trackingStart ? dayStatus(date, resolved.day.kind, sessions, activities, today, trackingStart.v) : null;
  const withDistance = kind === 'walking' || kind === 'cycling';

  const go = (d: string) => navigate(`/log/${d}`);
  const submitActivity = async () => {
    setErr(null);
    try { await logActivity(date, kind, Number(minutes), actNote, withDistance && distance ? Number(distance) : null); setActNote(''); setDistance(''); }
    catch (e) { setErr((e as Error).message); }
  };
  const submitNote = async () => {
    try { await addNote(date, note, noteCat); setNote(''); } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Journal"
        title="Daily Log"
        description="Everything you did on a given day: sessions, activities, sleep, water and notes. Past entries can be edited; every record is timestamped."
        actions={
          <div className="flex items-center gap-1.5">
            <Button size="icon" variant="secondary" aria-label="Previous day" onClick={() => go(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></Button>
            <Input type="date" value={date} max={today} onChange={(e) => e.target.value && go(e.target.value)} className="w-40" aria-label="Pick date" />
            <Button size="icon" variant="secondary" aria-label="Next day" disabled={date >= today} onClick={() => go(addDays(date, 1))}><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="ghost" disabled={date === today} onClick={() => go(today)}>Today</Button>
          </div>
        }
      />

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-7 space-y-5">
          <Panel eyebrow={prettyDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} action={<Chip tone="accent"><Zap className="h-3 w-3" />{xpTotal} XP</Chip>}>
            <div className="flex items-center justify-between gap-4 rounded-[10px] border border-line bg-deep/50 px-4 py-3">
              <div className="flex items-center gap-3">
                <CalendarDays className="h-4 w-4 text-accent" />
                <div>
                  <div className="text-sm font-medium">{resolved.day.title}</div>
                  <div className="text-xs text-muted">{DAY_KIND_LABELS[resolved.day.kind]}{resolved.day.notes ? ` · ${resolved.day.notes}` : ''}</div>
                </div>
                {status && <StatusChip status={status} />}
              </div>
              {resolved.templateId && !isFuture && !sessions?.some((s) => s.status !== 'abandoned') && (
                <Button size="sm" variant="subtle" icon={<Play className="h-3.5 w-3.5" />} onClick={async () => { try { navigate(`/session/${await startSession(date, resolved.templateId)}`); } catch (e) { emit({ type: 'error', message: (e as Error).message }); } }}>
                  {date === today ? 'Start' : 'Log session'}
                </Button>
              )}
            </div>

            <div className="mt-4">
              <div className="eyebrow mb-2">Sessions</div>
              {sessions && sessions.length > 0 ? (
                <ul className="space-y-1.5">
                  {sessions.map((s) => (
                    <li key={s.id}>
                      <button onClick={() => navigate(`/session/${s.id}`)} className="flex w-full items-center gap-3 rounded-[10px] border border-line px-3 py-2.5 text-left hover:border-line-strong hover:bg-elevated/40">
                        <Dumbbell className="h-4 w-4 text-muted" />
                        <div className="flex-1">
                          <div className="text-[13px] font-medium">{s.title}</div>
                          <div className="text-[11px] text-muted">{completedSetCount(s)} sets · {formatDuration(s.elapsedSeconds)} · started {new Date(s.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{s.updatedAt ? ' · edited' : ''}</div>
                          {s.modification && <div className="text-[11px] text-warn">Modified: {MODIFICATION_LABELS[s.modification.reason]}{s.modification.note ? ` — ${s.modification.note}` : ''}</div>}
                        </div>
                        <Chip tone={s.status === 'completed' ? (s.modification ? 'warn' : 'success') : s.status === 'active' ? 'accent' : 'default'}>{s.status === 'completed' && s.modification ? 'modified' : s.status}</Chip>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-muted">No sessions logged.</p>}
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-xs"><span className="eyebrow">Hydration</span><span className="num text-muted">{(hydration ?? 0).toLocaleString()} / {settings.hydrationGoalMl.toLocaleString()} ml</span></div>
              <ProgressBar value={(hydration ?? 0) / settings.hydrationGoalMl} className="mt-2" />
              {water && water.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {water.map((w) => <WaterChip key={w.id} id={w.id!} ml={w.amountMl} at={w.at} />)}
                </ul>
              )}
            </div>
          </Panel>

          <Panel eyebrow="Activities & recovery" action={<Activity className="h-4 w-4 text-dim" />}>
            {!isFuture && (
              <div className={`mb-4 grid ${withDistance ? 'grid-cols-[150px_84px_84px_1fr_auto]' : 'grid-cols-[150px_100px_1fr_auto]'} items-end gap-2`}>
                <Field label="Type">
                  <Select value={kind} onChange={(e) => setKind(e.target.value as ActivityLog['kind'])}>
                    {(Object.keys(ACTIVITY_LABELS) as ActivityLog['kind'][]).map((k) => <option key={k} value={k}>{ACTIVITY_LABELS[k]}</option>)}
                  </Select>
                </Field>
                <Field label="Minutes">
                  <Input type="number" min={1} max={600} value={kind === 'rest' ? '' : minutes} disabled={kind === 'rest'} onChange={(e) => setMinutes(e.target.value)} />
                </Field>
                {withDistance && <Field label="km"><Input type="number" step="0.1" min={0} max={300} value={distance} onChange={(e) => setDistance(e.target.value)} placeholder="opt." /></Field>}
                <Field label="Note"><Input value={actNote} onChange={(e) => setActNote(e.target.value)} placeholder={kind === 'rest' ? 'How are you recovering?' : 'Walk, yoga, swim…'} /></Field>
                <Button variant="primary" onClick={submitActivity} icon={kind === 'rest' ? <Moon className="h-4 w-4" /> : undefined}>{kind === 'rest' ? 'Check in' : 'Log'}</Button>
              </div>
            )}
            {err && <p className="-mt-2 mb-3 text-xs text-danger">{err}</p>}
            {activities && activities.length > 0 ? (
              <ul className="divide-y divide-line">
                {activities.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 py-2">
                    {a.kind === 'rest' ? <Moon className="h-4 w-4 text-muted" /> : <Activity className="h-4 w-4 text-success" />}
                    <div className="flex-1">
                      <div className="text-[13px]">{ACTIVITY_LABELS[a.kind]}{a.kind !== 'rest' && <span className="num text-muted"> · {a.minutes} min</span>}{a.distanceKm ? <span className="num text-muted"> · {a.distanceKm} km</span> : null}</div>
                      {a.note && <div className="text-xs text-muted">{a.note}</div>}
                      <div className="text-[10.5px] text-dim">{stamp(a.at, a.updatedAt)}</div>
                    </div>
                    <Button size="icon-sm" variant="ghost" aria-label="Edit activity" onClick={() => setEditAct(a)}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button size="icon-sm" variant="ghost" className="hover:text-danger" aria-label="Delete activity" onClick={() => deleteActivity(a.id!)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No activities" description="Log walking, cycling, recreation, recovery, mobility or check in a rest day." className="py-4" />}
          </Panel>

          {!isFuture && (
            <Panel eyebrow={`Sleep · morning of ${prettyDate(date, { month: 'short', day: 'numeric' })}`} action={<Button size="sm" variant="ghost" icon={<BedDouble className="h-3.5 w-3.5" />} onClick={() => navigate('/sleep')}>Trends</Button>}>
              <SleepForm date={date} compact />
            </Panel>
          )}
        </div>

        <div className="col-span-5 space-y-5">
          <Panel eyebrow="Daily quests"><QuestList quests={quests} /></Panel>
          <Panel eyebrow="Reflections" action={<NotebookPen className="h-4 w-4 text-dim" />}>
            <div className="mb-2"><Segmented size="sm" value={noteCat ?? 'reflection'} onChange={setNoteCat} options={[{ value: 'reflection', label: 'Reflection' }, { value: 'wellness', label: 'Wellness' }]} /></div>
            <Textarea placeholder={noteCat === 'wellness' ? 'Mood, stress, soreness, how you feel…' : 'Energy, wins, what went well…'} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
            <div className="mt-2 flex justify-end"><Button size="sm" variant="primary" disabled={!note.trim()} onClick={submitNote}>Save note</Button></div>
            {notes && notes.length > 0 && (
              <ul className="mt-4 space-y-2">
                {notes.map((n) => (
                  <li key={n.id} className="group rounded-[10px] border border-line bg-deep/50 px-3 py-2.5">
                    <div className="flex items-start gap-2">
                      <p className="flex-1 text-[13px] leading-relaxed whitespace-pre-wrap text-ink/90">{n.text}</p>
                      <Button size="icon-sm" variant="ghost" className="opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label="Edit note" onClick={() => setEditNote(n)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="icon-sm" variant="ghost" className="opacity-0 group-hover:opacity-100 hover:text-danger focus:opacity-100" aria-label="Delete note" onClick={() => deleteNote(n.id!)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                    <div className="mt-1 flex gap-2 text-[10.5px] text-dim"><span className="capitalize">{n.category ?? 'reflection'}</span>·<span>{stamp(n.at, n.updatedAt)}</span></div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel eyebrow="XP earned">
            {xp && xp.length > 0 ? (
              <ul className="space-y-1.5">
                {xp.map((e) => (
                  <li key={e.id} className="flex items-center justify-between text-[13px]"><span className="text-muted">{e.label}</span><span className="num font-semibold text-accent">+{e.amount}</span></li>
                ))}
              </ul>
            ) : <p className="text-xs text-muted">No XP earned on this day.</p>}
          </Panel>
        </div>
      </div>
      <EditActivityModal activity={editAct} onClose={() => setEditAct(null)} />
      <EditNoteModal note={editNote} onClose={() => setEditNote(null)} />
    </div>
  );
}

const stamp = (at: number, updatedAt?: number) => `Logged ${new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}${updatedAt ? ` · edited ${new Date(updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : ''}`;

const STATUS_CHIP: Record<DayStatus, { label: string; tone: 'default' | 'accent' | 'success' | 'warn' | 'danger' }> = {
  done: { label: 'Completed', tone: 'success' }, modified: { label: 'Modified', tone: 'warn' }, missed: { label: 'Missed', tone: 'danger' },
  pending: { label: 'Planned', tone: 'accent' }, rest: { label: 'Rest day', tone: 'default' }, optional: { label: 'Optional', tone: 'default' },
  future: { label: 'Planned', tone: 'default' }, bonus: { label: 'Bonus activity', tone: 'success' }, inactive: { label: 'Before tracking', tone: 'default' },
};
function StatusChip({ status }: { status: DayStatus }) {
  const c = STATUS_CHIP[status];
  return <Chip tone={c.tone} className="ml-auto">{c.label}</Chip>;
}

function WaterChip({ id, ml, at }: { id: number; ml: number; at: number }) {
  const [edit, setEdit] = useState<string | null>(null);
  if (edit !== null)
    return (
      <li className="flex items-center gap-1">
        <Input aria-label="Water ml" type="number" className="h-7 w-20 px-2 text-xs" value={edit} onChange={(e) => setEdit(e.target.value)} />
        <Button size="sm" variant="subtle" className="h-7" onClick={async () => { try { await updateWater(id, Number(edit)); setEdit(null); } catch (e) { emit({ type: 'error', message: (e as Error).message }); } }}>Save</Button>
        <Button size="icon-sm" variant="ghost" aria-label="Delete water entry" onClick={() => removeWater(id)}><Trash2 className="h-3 w-3" /></Button>
      </li>
    );
  return (
    <li>
      <button type="button" title={`Logged ${new Date(at).toLocaleTimeString()} — click to edit`} onClick={() => setEdit(String(ml))} className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-[11.5px] text-muted hover:border-accent/40 hover:text-ink">
        <Droplets className="h-3 w-3 text-accent" />{ml} ml · {new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </button>
    </li>
  );
}

function EditActivityModal({ activity, onClose }: { activity: ActivityLog | null; onClose: () => void }) {
  const [f, setF] = useState({ kind: 'walking' as ActivityLog['kind'], minutes: '', distance: '', note: '' });
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (activity) { setF({ kind: activity.kind, minutes: String(activity.minutes), distance: activity.distanceKm ? String(activity.distanceKm) : '', note: activity.note }); setErr(null); } }, [activity]);
  const save = async () => {
    if (!activity?.id) return;
    try {
      await updateActivity(activity.id, { kind: f.kind, minutes: Number(f.minutes), note: f.note, distanceKm: (f.kind === 'walking' || f.kind === 'cycling') && f.distance ? Number(f.distance) : null });
      onClose();
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <Modal open={!!activity} onClose={onClose} title="Edit activity" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save changes</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ActivityLog['kind'] })}>{(Object.keys(ACTIVITY_LABELS) as ActivityLog['kind'][]).map((k) => <option key={k} value={k}>{ACTIVITY_LABELS[k]}</option>)}</Select></Field>
        <Field label="Minutes"><Input type="number" min={1} max={600} disabled={f.kind === 'rest'} value={f.kind === 'rest' ? '' : f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></Field>
        {(f.kind === 'walking' || f.kind === 'cycling') && <Field label="Distance (km)"><Input type="number" step="0.1" min={0} value={f.distance} onChange={(e) => setF({ ...f, distance: e.target.value })} /></Field>}
        <Field label="Note" className="col-span-2"><Input maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      </div>
      {err && <p className="mt-3 text-xs text-danger" role="alert">{err}</p>}
    </Modal>
  );
}

function EditNoteModal({ note, onClose }: { note: NoteEntry | null; onClose: () => void }) {
  const [text, setText] = useState('');
  const [cat, setCat] = useState<NoteEntry['category']>('reflection');
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (note) { setText(note.text); setCat(note.category ?? 'reflection'); setErr(null); } }, [note]);
  const save = async () => { if (!note?.id) return; try { await updateNote(note.id, text, cat); onClose(); } catch (e) { setErr((e as Error).message); } };
  return (
    <Modal open={!!note} onClose={onClose} title="Edit note" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save changes</Button></>}>
      <div className="mb-2"><Segmented size="sm" value={cat ?? 'reflection'} onChange={setCat} options={[{ value: 'reflection', label: 'Reflection' }, { value: 'wellness', label: 'Wellness' }]} /></div>
      <Textarea maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      {err && <p className="mt-2 text-xs text-danger" role="alert">{err}</p>}
    </Modal>
  );
}
