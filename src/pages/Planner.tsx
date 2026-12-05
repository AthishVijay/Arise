import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowDown, ArrowUp, CalendarDays, History, Play, PlayCircle, Plus, Replace, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../db/db';
import { useExerciseMap, useProfile, useSchedule, useTemplates, useToday } from '../hooks/data';
import { DAY_KIND_LABELS, MUSCLE_LABELS } from '../data/labels';
import { plan } from '../data/defaults';
import { formatDuration, prettyDate, WEEK_ORDER, WEEKDAY_NAMES } from '../lib/date';
import { cn } from '../lib/cn';
import { navigate } from '../lib/router';
import { resolveDay } from '../services/schedule';
import { createTemplate, deleteSession, deleteTemplate, moveItem, replaceExercise, saveScheduleDay, saveTemplate, startSession, volumeWarning } from '../services/workout';
import { completedSetCount, sessionVolume } from '../services/records';
import { emit } from '../services/events';
import type { DayKind, PlannedExercise, ScheduleDay, WorkoutTemplate } from '../types';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Chip, EmptyState, Field, Input, PageHeader, PageLoading, Select, Textarea } from '../components/ui/Primitives';
import { ConfirmModal, Modal } from '../components/ui/Modal';
import { ExercisePicker } from '../components/workout/ExercisePicker';

const run = async (fn: () => Promise<unknown>) => {
  try { await fn(); } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
};

export function Planner() {
  const schedule = useSchedule();
  const templates = useTemplates();
  const today = useToday();
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDay());
  const [selectedTpl, setSelectedTpl] = useState<string | null>(null);
  const [newTplOpen, setNewTplOpen] = useState(false);

  const day = schedule?.find((d) => d.weekday === selectedDay);
  useEffect(() => {
    if (!templates?.length) return;
    if (!selectedTpl || !templates.some((t) => t.id === selectedTpl)) setSelectedTpl(day?.templateIds[0] ?? templates[0].id);
  }, [templates, selectedTpl, day]);

  if (!schedule || !templates) return <PageLoading />;
  const tpl = templates.find((t) => t.id === selectedTpl) ?? null;
  const todayResolved = resolveDay(today, schedule);

  return (
    <div>
      <PageHeader
        eyebrow="Training protocol"
        title="Workout Planner"
        description="A beginner-friendly week: three full-body sessions, active recovery and real rest. Customize days, templates and exercises."
        actions={
          todayResolved.templateId && (
            <Button variant="primary" icon={<Play className="h-4 w-4" />} onClick={() => run(async () => navigate(`/session/${await startSession(today, todayResolved.templateId)}`))}>
              Start today's session
            </Button>
          )
        }
      />

      <div className="grid grid-cols-12 gap-5">
        {/* Weekly schedule */}
        <div className="col-span-4 space-y-5">
          <Panel eyebrow="Weekly schedule" bodyClassName="px-2 pb-2">
            <ul className="space-y-0.5">
              {WEEK_ORDER.map((wd) => {
                const d = schedule.find((s) => s.weekday === wd);
                const active = wd === selectedDay;
                const isToday = wd === new Date().getDay();
                return (
                  <li key={wd}>
                    <button
                      onClick={() => { setSelectedDay(wd); if (d?.templateIds[0]) setSelectedTpl(d.templateIds[0]); }}
                      className={cn('flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors', active ? 'bg-elevated ring-1 ring-line-strong' : 'hover:bg-elevated/50')}
                    >
                      <div className="w-10">
                        <div className={cn('eyebrow text-[9.5px]', isToday && 'text-accent')}>{WEEKDAY_NAMES[wd].slice(0, 3)}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium">{d?.title ?? 'Rest Day'}</div>
                        <div className="truncate text-[11px] text-muted">{scheduleSubtitle(d, templates)}</div>
                      </div>
                      <KindDot kind={d?.kind ?? 'rest'} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
          {day && <DayEditor key={day.weekday} day={day} templates={templates} />}
        </div>

        {/* Template editor */}
        <div className="col-span-8 space-y-5">
          <Panel
            eyebrow="Workout templates"
            action={<Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setNewTplOpen(true)}>New template</Button>}
          >
            <div className="mb-4 flex flex-wrap gap-1.5">
              {templates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTpl(t.id)}
                  className={cn('rounded-lg border px-3 py-1.5 text-[12.5px] transition-colors', t.id === selectedTpl ? 'border-accent/35 bg-accent/10 text-accent' : 'border-line text-muted hover:border-line-strong hover:text-ink')}
                >
                  {t.name}
                </button>
              ))}
            </div>
            {tpl ? <TemplateEditor key={tpl.id} template={tpl} today={today} /> : <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="No templates" description="Create a template to get started." />}
          </Panel>
          <HistoryPanel />
        </div>
      </div>

      <NewTemplateModal open={newTplOpen} onClose={() => setNewTplOpen(false)} onCreated={setSelectedTpl} />
    </div>
  );
}

function scheduleSubtitle(d: ScheduleDay | undefined, templates: WorkoutTemplate[]): string {
  const kind = DAY_KIND_LABELS[d?.kind ?? 'rest'];
  if (!d || d.templateIds.length === 0) return kind;
  const names = d.templateIds.map((id) => templates.find((t) => t.id === id)?.name ?? 'Missing template');
  const sets = d.templateIds.map((id) => templates.find((t) => t.id === id)?.exercises.reduce((n, e) => n + e.sets, 0) ?? 0);
  const label = names.join(' / ') === d.title ? kind : names.join(' / ');
  return d.templateIds.length > 1 ? `${label} · alternating` : `${label} · ${sets[0]} sets`;
}

function KindDot({ kind }: { kind: DayKind }) {
  const c = { workout: 'bg-accent', recovery: 'bg-success/80', mobility: 'bg-success/50', optional: 'bg-muted/50', rest: 'bg-line-strong' }[kind];
  return <span className={cn('h-2 w-2 shrink-0 rounded-full', c)} title={DAY_KIND_LABELS[kind]} />;
}

function DayEditor({ day, templates }: { day: ScheduleDay; templates: WorkoutTemplate[] }) {
  const [draft, setDraft] = useState(day);
  const dirty = JSON.stringify(draft) !== JSON.stringify(day);
  const toggleTpl = (id: string) =>
    setDraft((d) => ({ ...d, templateIds: d.templateIds.includes(id) ? d.templateIds.filter((x) => x !== id) : [...d.templateIds, id] }));

  return (
    <Panel eyebrow={`Edit ${WEEKDAY_NAMES[day.weekday]}`}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Title"><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
          <Field label="Day type">
            <Select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as DayKind })}>
              {(Object.keys(DAY_KIND_LABELS) as DayKind[]).map((k) => <option key={k} value={k}>{DAY_KIND_LABELS[k]}</option>)}
            </Select>
          </Field>
        </div>
        {draft.kind !== 'rest' && (
          <Field label="Templates" hint={draft.templateIds.length > 1 ? 'Multiple templates alternate week by week.' : 'Pick one, or several to alternate.'}>
            <div className="flex flex-wrap gap-1.5">
              {templates.map((t) => (
                <button key={t.id} type="button" onClick={() => toggleTpl(t.id)} className={cn('rounded-md border px-2 py-1 text-[11.5px]', draft.templateIds.includes(t.id) ? 'border-accent/35 bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink')}>
                  {t.name}
                </button>
              ))}
            </div>
          </Field>
        )}
        <Field label="Notes"><Textarea rows={2} className="min-h-[56px]" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></Field>
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" disabled={!dirty} onClick={() => setDraft(day)}>Discard</Button>
          <Button size="sm" variant="primary" disabled={!dirty} onClick={() => run(() => saveScheduleDay({ ...draft, templateIds: draft.kind === 'rest' ? [] : draft.templateIds }))}>Save day</Button>
        </div>
      </div>
    </Panel>
  );
}

function TemplateEditor({ template, today }: { template: WorkoutTemplate; today: string }) {
  const exMap = useExerciseMap();
  const profile = useProfile();
  const [picker, setPicker] = useState<{ mode: 'add' } | { mode: 'replace'; uid: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const warning = volumeWarning(template, profile?.experience ?? 'beginner');
  const totalSets = template.exercises.reduce((n, e) => n + e.sets, 0);
  const estMinutes = Math.round(template.exercises.reduce((n, e) => n + e.sets * (45 + e.restSeconds), 0) / 60);

  const save = (t: WorkoutTemplate) => run(() => saveTemplate(t));
  const update = (uid: string, patch: Partial<PlannedExercise>) => save({ ...template, exercises: template.exercises.map((e) => (e.uid === uid ? { ...e, ...patch } : e)) });
  const replacing = picker?.mode === 'replace' ? template.exercises.find((e) => e.uid === picker.uid) : undefined;

  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          <input
            className="w-full bg-transparent font-display text-lg font-semibold tracking-tight outline-none focus:text-accent"
            defaultValue={template.name}
            onBlur={(e) => e.target.value.trim() && e.target.value !== template.name && save({ ...template, name: e.target.value.trim() })}
            aria-label="Template name"
          />
          <input
            className="w-full bg-transparent text-sm text-muted outline-none placeholder:text-dim focus:text-ink"
            defaultValue={template.description}
            placeholder="Add a description…"
            onBlur={(e) => e.target.value !== template.description && save({ ...template, description: e.target.value })}
            aria-label="Template description"
          />
        </div>
        <div className="flex shrink-0 items-center gap-4 text-right">
          <div><div className="num text-lg font-semibold">{totalSets}</div><div className="eyebrow text-[9px]">Sets</div></div>
          <div><div className="num text-lg font-semibold">~{estMinutes}</div><div className="eyebrow text-[9px]">Min</div></div>
          <Select value={template.kind} onChange={(e) => save({ ...template, kind: e.target.value as WorkoutTemplate['kind'] })} className="h-8 w-32 py-1 text-xs" aria-label="Template type">
            <option value="workout">Training</option>
            <option value="recovery">Recovery</option>
            <option value="mobility">Mobility</option>
          </Select>
        </div>
      </div>

      {warning && (
        <div className="mb-3 flex items-start gap-2 rounded-[10px] border border-warn/25 bg-warn/[0.06] px-3 py-2 text-xs text-warn">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {warning}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-line">
        <div className="grid grid-cols-[24px_1fr_60px_116px_68px_140px] items-center gap-3 border-b border-line bg-deep/60 px-3 py-2 text-[10.5px] font-medium tracking-wider text-dim uppercase">
          <span>#</span><span>Exercise</span><span>Sets</span><span>Reps</span><span>Rest (s)</span><span className="text-right">Actions</span>
        </div>
        <AnimatePresence initial={false}>
          {template.exercises.map((pe, i) => {
            const ex = exMap.get(pe.exerciseId);
            return (
              <motion.div
                key={pe.uid}
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-[24px_1fr_60px_116px_68px_140px] items-center gap-3 border-b border-line px-3 py-2 last:border-0 hover:bg-elevated/30"
              >
                <span className="num text-xs text-dim">{i + 1}</span>
                <button className="min-w-0 text-left" onClick={() => navigate(`/library/${pe.exerciseId}`)}>
                  <div className="truncate text-[13px] font-medium hover:text-accent">{ex?.name ?? pe.exerciseId}</div>
                  <div className="truncate text-[11px] text-muted">{ex ? ex.muscles.map((m) => MUSCLE_LABELS[m]).join(', ') : 'Unknown'}</div>
                </button>
                <Input type="number" min={1} max={6} value={pe.sets} className="h-8 px-2 py-1 text-center text-[13px]" onChange={(e) => { const v = Math.max(1, Math.min(6, Number(e.target.value) || 1)); update(pe.uid, { sets: v }); }} aria-label="Sets" />
                <Input defaultValue={pe.reps} className="h-8 px-2 py-1 text-center text-[13px]" onBlur={(e) => e.target.value.trim() && update(pe.uid, { reps: e.target.value.trim() })} aria-label="Reps" />
                <Input type="number" min={0} max={600} step={15} value={pe.restSeconds} className="h-8 px-2 py-1 text-center text-[13px]" onChange={(e) => update(pe.uid, { restSeconds: Math.max(0, Math.min(600, Number(e.target.value) || 0)) })} aria-label="Rest seconds" />
                <div className="flex justify-end gap-0.5">
                  <Button size="icon-sm" variant="ghost" aria-label="Open tutorial" title="Open tutorial" onClick={() => navigate(`/library/${pe.exerciseId}`)}><PlayCircle className="h-3.5 w-3.5" /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => save({ ...template, exercises: moveItem(template.exercises, i, i - 1) })}><ArrowUp className="h-3.5 w-3.5" /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Move down" disabled={i === template.exercises.length - 1} onClick={() => save({ ...template, exercises: moveItem(template.exercises, i, i + 1) })}><ArrowDown className="h-3.5 w-3.5" /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Replace exercise" onClick={() => setPicker({ mode: 'replace', uid: pe.uid })}><Replace className="h-3.5 w-3.5" /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Remove exercise" className="hover:text-danger" onClick={() => save({ ...template, exercises: template.exercises.filter((e) => e.uid !== pe.uid) })}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {template.exercises.length === 0 && <div className="px-3 py-8 text-center text-sm text-muted">No exercises yet.</div>}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div className="flex gap-2">
          <Button size="sm" variant="subtle" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setPicker({ mode: 'add' })}>Add exercise</Button>
          <Button size="sm" variant="secondary" icon={<Play className="h-3.5 w-3.5" />} disabled={template.exercises.length === 0} onClick={() => run(async () => navigate(`/session/${await startSession(today, template.id)}`))}>Start now</Button>
        </div>
        <Button size="sm" variant="ghost" className="hover:text-danger" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setConfirmDelete(true)}>Delete template</Button>
      </div>

      <ExercisePicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        title={picker?.mode === 'replace' ? `Replace ${exMap.get(replacing?.exerciseId ?? '')?.name ?? 'exercise'}` : 'Add exercise'}
        suggestMuscle={replacing ? exMap.get(replacing.exerciseId)?.primaryMuscle : undefined}
        onPick={(id) => {
          if (picker?.mode === 'replace') save(replaceExercise(template, picker.uid, id));
          else save({ ...template, exercises: [...template.exercises, plan(id)] });
        }}
      />
      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => run(() => deleteTemplate(template.id))}
        title="Delete template?"
        message={<>“{template.name}” will be removed and unassigned from the schedule. Past sessions are kept.</>}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}

function NewTemplateModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    if (!name.trim()) return setErr('Name is required.');
    try {
      const id = await createTemplate(name.trim());
      onCreated(id);
      setName('');
      setErr(null);
      onClose();
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <Modal open={open} onClose={onClose} title="New workout template" width="max-w-sm" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={submit}>Create</Button></>}>
      <Field label="Template name" error={err}>
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="e.g. Upper Body Focus" />
      </Field>
    </Modal>
  );
}

function HistoryPanel() {
  const [limit, setLimit] = useState(8);
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().filter((s) => s.status !== 'active').limit(limit + 1).toArray(), [limit]);
  const [toDelete, setToDelete] = useState<number | null>(null);
  const rows = useMemo(() => sessions?.slice(0, limit) ?? [], [sessions, limit]);

  return (
    <Panel eyebrow="Workout history" action={<History className="h-4 w-4 text-dim" />}>
      {!sessions ? null : rows.length === 0 ? (
        <EmptyState icon={<History className="h-5 w-5" />} title="No sessions yet" description="Completed and abandoned sessions will appear here." className="py-6" />
      ) : (
        <>
          <ul className="divide-y divide-line">
            {rows.map((s) => (
              <li key={s.id} className="flex items-center gap-4 py-2.5">
                <div className="w-24 text-xs text-muted">{prettyDate(s.date)}</div>
                <button className="min-w-0 flex-1 text-left" onClick={() => navigate(`/session/${s.id}`)}>
                  <div className="truncate text-[13px] font-medium hover:text-accent">{s.title}</div>
                  <div className="text-[11px] text-muted">{completedSetCount(s)} sets · {Math.round(sessionVolume(s)).toLocaleString()} kg · {formatDuration(s.elapsedSeconds)}</div>
                </button>
                <Chip tone={s.status === 'completed' ? 'success' : 'default'}>{s.status}</Chip>
                <Button size="icon-sm" variant="ghost" aria-label="Delete session" className="hover:text-danger" onClick={() => setToDelete(s.id!)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </li>
            ))}
          </ul>
          {sessions.length > limit && <Button size="sm" variant="ghost" className="mt-2 w-full" onClick={() => setLimit((l) => l + 10)}>Show more</Button>}
        </>
      )}
      <ConfirmModal open={toDelete !== null} onClose={() => setToDelete(null)} onConfirm={() => toDelete && run(() => deleteSession(toDelete))} title="Delete session?" message="This removes the session and any XP earned from it." confirmLabel="Delete" danger />
    </Panel>
  );
}
