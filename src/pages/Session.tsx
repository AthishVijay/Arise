import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, ChevronDown, Flag, Info, Minus, Pause, Play, Plus, Replace, SkipForward, Timer, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../db/db';
import { useExerciseMap, useProfile } from '../hooks/data';
import { MODIFICATION_LABELS, MUSCLE_LABELS } from '../data/labels';
import { fromDisplayWeight, toDisplayWeight, weightUnit } from '../lib/units';
import { plan } from '../data/defaults';
import { formatDuration, prettyDate } from '../lib/date';
import { cn } from '../lib/cn';
import { navigate } from '../lib/router';
import { abandonSession, completeSession, detectDeviation, logFromPlan, saveSession } from '../services/workout';
import { completedSetCount, sessionVolume } from '../services/records';
import { emit } from '../services/events';
import { syncAndNotify } from '../services/sync';
import type { ExerciseLog, ModificationReason, UnitSystem, WorkoutSession, WorkoutTemplate } from '../types';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Chip, EmptyState, Field, Input, PageLoading, Select, Textarea } from '../components/ui/Primitives';
import { ProgressBar, ProgressRing } from '../components/ui/Progress';
import { ConfirmModal, Modal } from '../components/ui/Modal';
import { ExercisePicker } from '../components/workout/ExercisePicker';

export function SessionPage({ id }: { id: number }) {
  const [session, setSession] = useState<WorkoutSession | null | undefined>(undefined);
  useEffect(() => {
    if (!Number.isFinite(id)) return setSession(null);
    db.sessions.get(id).then((s) => setSession(s ?? null));
  }, [id]);
  if (session === undefined) return <PageLoading />;
  if (session === null)
    return <EmptyState title="Session not found" description="It may have been deleted." action={<Button onClick={() => navigate('/planner')}>Back to planner</Button>} />;
  return <SessionTracker key={session.id} initial={session} />;
}

function SessionTracker({ initial }: { initial: WorkoutSession }) {
  const exMap = useExerciseMap();
  const profile = useProfile();
  const [s, setS] = useState(initial);
  const isActive = s.status === 'active';
  const [running, setRunning] = useState(isActive);
  const [elapsed, setElapsed] = useState(initial.elapsedSeconds);
  const [rest, setRest] = useState<{ total: number; endsAt: number; label: string } | null>(null);
  const [picker, setPicker] = useState<{ mode: 'add' } | { mode: 'replace'; uid: string } | null>(null);
  const [confirm, setConfirm] = useState<'finish' | 'abandon' | null>(null);
  const [busy, setBusy] = useState(false);

  // latest refs for persistence
  const sRef = useRef(s);
  const elRef = useRef(elapsed);
  sRef.current = s;
  elRef.current = elapsed;

  const persist = useCallback(async () => {
    try {
      // The DB owns status/endedAt (finish/abandon write them); never overwrite with a stale copy.
      const cur = await db.sessions.get(sRef.current.id!);
      if (!cur) return; // deleted elsewhere
      await saveSession({ ...sRef.current, status: cur.status, endedAt: cur.endedAt, elapsedSeconds: cur.status === 'active' ? elRef.current : cur.elapsedSeconds });
    } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
  }, []);

  // Session timer
  useEffect(() => {
    if (!running || !isActive) return;
    const t = setInterval(() => setElapsed((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [running, isActive]);

  // Periodic + unmount + tab-hide persistence
  useEffect(() => {
    const t = setInterval(persist, 15000);
    const onHide = () => document.hidden && persist();
    document.addEventListener('visibilitychange', onHide);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onHide); persist(); };
  }, [persist]);

  // Debounced save on edits (+ re-sync XP for already-completed sessions)
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(async () => {
      await persist();
      if (sRef.current.status === 'completed') await syncAndNotify(sRef.current.date);
    }, 500);
    return () => clearTimeout(t);
  }, [s, persist]);

  const patchEx = (uid: string, fn: (e: ExerciseLog) => ExerciseLog) => setS((p) => ({ ...p, exercises: p.exercises.map((e) => (e.uid === uid ? fn(e) : e)) }));

  const toggleSet = (ex: ExerciseLog, idx: number) => {
    const willBeDone = !ex.sets[idx].done;
    patchEx(ex.uid, (e) => ({
      ...e,
      sets: e.sets.map((x, i) => (i === idx ? { ...x, done: willBeDone, reps: x.reps ?? (parseInt(e.targetReps) || null) } : x)),
    }));
    if (willBeDone && isActive && ex.restSeconds > 0) {
      setRest({ total: ex.restSeconds, endsAt: Date.now() + ex.restSeconds * 1000, label: exMap.get(ex.exerciseId)?.name ?? '' });
    }
  };

  const doneSets = completedSetCount(s);
  const totalSets = s.exercises.reduce((n, e) => n + e.sets.length, 0);

  const finish = async (modification: { reason: ModificationReason; note: string } | null) => {
    setBusy(true);
    try {
      await completeSession({ ...s, elapsedSeconds: elapsed }, modification);
      const fresh = await db.sessions.get(s.id!);
      if (fresh) { setS(fresh); setRunning(false); }
      setRest(null);
    } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
    finally { setBusy(false); }
  };
  const abandon = async () => {
    await abandonSession({ ...s, elapsedSeconds: elapsed });
    navigate('/planner');
  };

  const replacing = picker?.mode === 'replace' ? s.exercises.find((e) => e.uid === picker.uid) : undefined;

  return (
    <div className="pb-24">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <button onClick={() => navigate('/planner')} className="mb-2 inline-flex items-center gap-1 text-xs text-muted hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> Planner</button>
          <div className="eyebrow text-accent/80">{prettyDate(s.date, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          <h1 className="mt-1 font-display text-[26px] font-semibold tracking-tight">{s.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <Chip tone={s.status === 'completed' ? 'success' : s.status === 'active' ? 'accent' : 'default'}>{s.status}</Chip>
          {isActive && <Button variant="ghost" onClick={() => setConfirm('abandon')}>Abandon</Button>}
          {isActive && <Button variant="primary" icon={<Flag className="h-4 w-4" />} loading={busy} onClick={() => setConfirm('finish')}>Finish session</Button>}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-8 space-y-3">
          {s.exercises.map((ex, i) => (
            <ExerciseCard
              key={ex.uid}
              index={i}
              ex={ex}
              name={exMap.get(ex.exerciseId)?.name ?? ex.exerciseId}
              muscles={exMap.get(ex.exerciseId)?.muscles.map((m) => MUSCLE_LABELS[m]).join(', ') ?? ''}
              tracksWeight={exMap.get(ex.exerciseId)?.tracksWeight ?? true}
              units={profile?.units}
              editable={s.status !== 'abandoned'}
              onToggle={(idx) => toggleSet(ex, idx)}
              onChange={(fn) => patchEx(ex.uid, fn)}
              onReplace={() => setPicker({ mode: 'replace', uid: ex.uid })}
              onRemove={() => setS((p) => ({ ...p, exercises: p.exercises.filter((e) => e.uid !== ex.uid) }))}
            />
          ))}
          {s.exercises.length === 0 && <Panel><EmptyState title="No exercises in this session" description="Add an exercise to begin logging." /></Panel>}
          {s.status !== 'abandoned' && (
            <Button variant="subtle" icon={<Plus className="h-4 w-4" />} onClick={() => setPicker({ mode: 'add' })}>Add exercise</Button>
          )}
        </div>

        <div className="col-span-4 space-y-5">
          <div className="sticky top-6 space-y-5">
            <Panel variant="system" eyebrow="Session timer">
              <div className="flex items-center justify-between">
                <div className="num text-4xl font-semibold tracking-tight">{formatDuration(elapsed)}</div>
                {isActive && (
                  <Button size="icon" variant="secondary" aria-label={running ? 'Pause timer' : 'Resume timer'} onClick={() => { setRunning((r) => !r); persist(); }}>
                    {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </Button>
                )}
              </div>
              <div className="mt-4 flex justify-between text-xs text-muted"><span>Sets completed</span><span className="num text-ink">{doneSets} / {totalSets}</span></div>
              <ProgressBar value={totalSets ? doneSets / totalSets : 0} className="mt-1.5" />
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
                <div><div className="eyebrow text-[9px]">Volume</div><div className="num mt-1 text-lg font-semibold">{Math.round(toDisplayWeight(sessionVolume(s), profile?.units)).toLocaleString()} <span className="text-xs text-muted">{weightUnit(profile?.units)}</span></div></div>
                <div><div className="eyebrow text-[9px]">Exercises</div><div className="num mt-1 text-lg font-semibold">{s.exercises.length}</div></div>
              </div>
            </Panel>

            <Panel eyebrow="Session notes">
              <Textarea placeholder="How did it feel? Energy, sleep, form cues…" value={s.notes} onChange={(e) => setS((p) => ({ ...p, notes: e.target.value }))} disabled={s.status === 'abandoned'} />
            </Panel>

            {isActive && (
              <div className="flex items-start gap-2 rounded-[10px] border border-line bg-deep/50 px-3 py-2.5 text-xs leading-relaxed text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                Leave 1–3 reps in reserve on each set. Stop any exercise that causes sharp pain.
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>{rest && <RestTimer rest={rest} onDone={() => setRest(null)} onAdjust={(d) => setRest((r) => r && { ...r, endsAt: r.endsAt + d * 1000, total: r.total + d })} />}</AnimatePresence>

      <ExercisePicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        title={picker?.mode === 'replace' ? 'Replace exercise' : 'Add exercise'}
        suggestMuscle={replacing ? exMap.get(replacing.exerciseId)?.primaryMuscle : undefined}
        onPick={(exerciseId) => {
          if (picker?.mode === 'replace') patchEx(picker.uid, (e) => ({ ...logFromPlan(plan(exerciseId)), uid: e.uid, notes: e.notes }));
          else setS((p) => ({ ...p, exercises: [...p.exercises, logFromPlan(plan(exerciseId))] }));
        }}
      />
      <FinishModal open={confirm === 'finish'} onClose={() => setConfirm(null)} onConfirm={(m) => { setConfirm(null); finish(m); }} session={s} elapsed={elapsed} doneSets={doneSets} totalSets={totalSets} />
      <ConfirmModal open={confirm === 'abandon'} onClose={() => setConfirm(null)} onConfirm={abandon} title="Abandon session?" message="The session will be kept in history as abandoned and won't earn XP." confirmLabel="Abandon" danger />
    </div>
  );
}

interface CardProps {
  index: number;
  ex: ExerciseLog;
  name: string;
  muscles: string;
  tracksWeight: boolean;
  units: UnitSystem | undefined;
  editable: boolean;
  onToggle: (idx: number) => void;
  onChange: (fn: (e: ExerciseLog) => ExerciseLog) => void;
  onReplace: () => void;
  onRemove: () => void;
}

function ExerciseCard({ index, ex, name, muscles, tracksWeight, units, editable, onToggle, onChange, onReplace, onRemove }: CardProps) {
  const done = ex.sets.length > 0 && ex.sets.every((x) => x.done);
  const [open, setOpen] = useState(!done);
  const setVal = (i: number, field: 'reps' | 'weight', v: string) => {
    const n = v === '' ? null : Number(v);
    if (n !== null && (!Number.isFinite(n) || n < 0 || n > (field === 'reps' ? 200 : 1000))) return;
    onChange((e) => ({ ...e, sets: e.sets.map((x, j) => (j === i ? { ...x, [field]: n } : x)) }));
  };

  return (
    <motion.div layout className={cn('panel overflow-hidden transition-colors', done && 'border-accent/20')}>
      <div className="flex items-center gap-3 px-4 py-3">
        <span className={cn('num flex h-7 w-7 items-center justify-center rounded-lg border text-xs', done ? 'border-accent/40 bg-accent/15 text-accent' : 'border-line text-muted')}>
          {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
        </span>
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen((o) => !o)}>
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="truncate text-[11px] text-muted">{muscles} · target {ex.targetSets}×{ex.targetReps} · rest {ex.restSeconds}s</div>
        </button>
        <span className="num text-xs text-muted">{ex.sets.filter((x) => x.done).length}/{ex.sets.length}</span>
        <Button size="icon-sm" variant="ghost" aria-label="View tutorial" onClick={() => navigate(`/library/${ex.exerciseId}`)}><Info className="h-3.5 w-3.5" /></Button>
        {editable && <Button size="icon-sm" variant="ghost" aria-label="Replace exercise" onClick={onReplace}><Replace className="h-3.5 w-3.5" /></Button>}
        {editable && <Button size="icon-sm" variant="ghost" aria-label="Remove exercise" className="hover:text-danger" onClick={onRemove}><Trash2 className="h-3.5 w-3.5" /></Button>}
        <Button size="icon-sm" variant="ghost" aria-label={open ? 'Collapse' : 'Expand'} onClick={() => setOpen((o) => !o)}><ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} /></Button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
            <div className="border-t border-line px-4 pt-3 pb-4">
              <div className="grid grid-cols-[44px_1fr_1fr_44px] gap-2 pb-1.5 text-[10.5px] font-medium tracking-wider text-dim uppercase">
                <span>Set</span><span>{tracksWeight ? `Weight (${weightUnit(units)})` : '—'}</span><span>Reps</span><span className="text-center">Done</span>
              </div>
              <div className="space-y-1.5">
                {ex.sets.map((set, i) => (
                  <div key={i} className={cn('grid grid-cols-[44px_1fr_1fr_44px] items-center gap-2 rounded-lg', set.done && 'opacity-80')}>
                    <span className="num pl-1 text-xs text-muted">{i + 1}</span>
                    {tracksWeight ? (
                      <WeightInput kg={set.weight} units={units} disabled={!editable} label={`Set ${i + 1} weight`} onCommit={(kg) => setVal(i, 'weight', kg === null ? '' : String(kg))} />
                    ) : (
                      <span className="text-center text-xs text-dim">bodyweight</span>
                    )}
                    <input type="number" inputMode="numeric" className="field h-8 py-1 text-center" placeholder={ex.targetReps} value={set.reps ?? ''} disabled={!editable} onChange={(e) => setVal(i, 'reps', e.target.value)} aria-label={`Set ${i + 1} reps`} />
                    <button
                      onClick={() => editable && onToggle(i)}
                      disabled={!editable}
                      aria-label={`Mark set ${i + 1} ${set.done ? 'not done' : 'done'}`}
                      className={cn('mx-auto flex h-8 w-8 items-center justify-center rounded-lg border transition-colors', set.done ? 'border-accent bg-accent text-void' : 'border-line-strong text-dim hover:border-accent/50 hover:text-accent')}
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                    </button>
                  </div>
                ))}
              </div>
              {editable && (
                <div className="mt-3 flex items-center gap-2">
                  <Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />} disabled={ex.sets.length >= 8} onClick={() => onChange((e) => ({ ...e, sets: [...e.sets, { ...(e.sets.at(-1) ?? { reps: null, weight: null }), done: false }] }))}>Set</Button>
                  <Button size="sm" variant="ghost" icon={<Minus className="h-3.5 w-3.5" />} disabled={ex.sets.length <= 1} onClick={() => onChange((e) => ({ ...e, sets: e.sets.slice(0, -1) }))}>Set</Button>
                  <input className="field ml-auto h-8 max-w-xs py-1 text-xs" placeholder="Exercise note…" value={ex.notes} onChange={(e) => onChange((x) => ({ ...x, notes: e.target.value }))} aria-label="Exercise note" />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function RestTimer({ rest, onDone, onAdjust }: { rest: { total: number; endsAt: number; label: string }; onDone: () => void; onAdjust: (deltaSec: number) => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const remaining = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  useEffect(() => {
    if (remaining === 0) {
      emit({ type: 'info', message: 'Rest complete — next set when ready.' });
      onDone();
    }
  }, [remaining, onDone]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="panel system-frame fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-5 bg-panel/95 px-5 py-3 backdrop-blur"
      role="timer"
      aria-live="off"
    >
      <ProgressRing value={remaining / rest.total} size={52} stroke={4}>
        <Timer className="h-4 w-4 text-accent" />
      </ProgressRing>
      <div>
        <div className="eyebrow text-[9.5px]">Rest · {rest.label}</div>
        <div className="num text-2xl font-semibold">{formatDuration(remaining)}</div>
      </div>
      <div className="flex gap-1">
        <Button size="sm" variant="secondary" onClick={() => onAdjust(-15)} disabled={remaining <= 15}>−15s</Button>
        <Button size="sm" variant="secondary" onClick={() => onAdjust(15)}>+15s</Button>
        <Button size="sm" variant="subtle" icon={<SkipForward className="h-3.5 w-3.5" />} onClick={onDone}>Skip</Button>
        <Button size="icon-sm" variant="ghost" aria-label="Close rest timer" onClick={onDone}><X className="h-3.5 w-3.5" /></Button>
      </div>
    </motion.div>
  );
}

/** Weight input that shows the user's unit but always stores kilograms. */
function WeightInput({ kg, units, disabled, label, onCommit }: { kg: number | null; units: UnitSystem | undefined; disabled: boolean; label: string; onCommit: (kg: number | null) => void }) {
  const show = (v: number | null) => (v === null ? '' : String(toDisplayWeight(v, units)));
  const [text, setText] = useState(show(kg));
  useEffect(() => {
    const parsed = text === '' ? null : fromDisplayWeight(Number(text), units);
    if (parsed === null ? kg !== null : kg === null || Math.abs(parsed - kg) > 0.05) setText(show(kg));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kg, units]);
  return (
    <input type="number" inputMode="decimal" step={units === 'imperial' ? 1 : 0.5} className="field h-8 py-1 text-center" placeholder={weightUnit(units)} value={text} disabled={disabled} aria-label={label}
      onChange={(e) => { setText(e.target.value); const v = e.target.value; if (v === '') onCommit(null); else if (Number.isFinite(Number(v))) onCommit(fromDisplayWeight(Number(v), units)); }} />
  );
}

function FinishModal({ open, onClose, onConfirm, session, elapsed, doneSets, totalSets }: { open: boolean; onClose: () => void; onConfirm: (m: { reason: ModificationReason; note: string } | null) => void; session: WorkoutSession; elapsed: number; doneSets: number; totalSets: number }) {
  const [template, setTemplate] = useState<WorkoutTemplate | undefined>();
  const [modified, setModified] = useState(false);
  const [reason, setReason] = useState<ModificationReason | ''>('');
  const [note, setNote] = useState('');
  useEffect(() => {
    if (!open) return;
    (session.templateId ? db.templates.get(session.templateId) : Promise.resolve(undefined)).then((t) => {
      setTemplate(t);
      setModified(detectDeviation(session, t).length > 0);
      setReason(session.modification?.reason ?? '');
      setNote(session.modification?.note ?? '');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const deviations = detectDeviation(session, template);
  const valid = !modified || reason !== '';
  return (
    <Modal open={open} onClose={onClose} title="Finish session?" width="max-w-md"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!valid} onClick={() => onConfirm(modified && reason ? { reason, note: note.trim() } : null)}>Finish</Button></>}>
      <p className="text-sm text-muted">{doneSets} of {totalSets} sets completed in {formatDuration(elapsed)}. Unfinished sets are fine — consistency matters more than volume.</p>
      {deviations.length > 0 && <ul className="mt-3 space-y-0.5 text-xs text-dim">{deviations.map((d) => <li key={d}>• {d}</li>)}</ul>}
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={modified} onChange={(e) => setModified(e.target.checked)} className="accent-[#46B8FF]" />
        Record as a modified session
      </label>
      {modified && (
        <div className="mt-3 grid gap-3">
          <Field label="Main reason">
            <Select value={reason} onChange={(e) => setReason(e.target.value as ModificationReason)} aria-label="Modification reason">
              <option value="">Choose…</option>
              {(Object.keys(MODIFICATION_LABELS) as ModificationReason[]).map((r) => <option key={r} value={r}>{MODIFICATION_LABELS[r]}</option>)}
            </Select>
          </Field>
          <Field label="Note (optional)"><Input maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <p className="text-[11px] text-dim">Modified sessions still count as completed. Reasons help the monthly review suggest sensible adjustments.</p>
        </div>
      )}
    </Modal>
  );
}
