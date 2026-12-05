import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarCheck, Check, ClipboardList, Lightbulb, PlayCircle, RefreshCw, Replace, Trash2, User, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { db } from '../db/db';
import type { DayKind, PlanProposal, WorkoutTemplate } from '../types';
import { approveProposal, applySuggestions, createInitialProposal, dismissProposal, saveProposal } from '../services/proposals';
import { useExerciseMap } from '../hooks/data';
import { DAY_KIND_LABELS } from '../data/labels';
import { hasAnimation } from '../data/animations';
import { monthLabel, WEEKDAY_NAMES, WEEK_ORDER } from '../lib/date';
import { navigate } from '../lib/router';
import { cn } from '../lib/cn';
import { emit } from '../services/events';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Chip, EmptyState, Input, PageHeader, Select, Toggle } from '../components/ui/Primitives';
import { ConfirmModal } from '../components/ui/Modal';
import { ExercisePicker } from '../components/workout/ExercisePicker';

export function PlanReview({ id }: { id?: string }) {
  const stored = useLiveQuery(async () => (id ? (await db.proposals.get(id)) ?? null : (await db.proposals.orderBy('createdAt').reverse().filter((p) => p.status === 'pending').first()) ?? null), [id]);
  const [draft, setDraft] = useState<PlanProposal | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDismiss, setConfirmDismiss] = useState(false);
  const [picker, setPicker] = useState<{ templateId: string; uid: string | null } | null>(null);
  const exMap = useExerciseMap();

  useEffect(() => { if (stored && (!draft || draft.id !== stored.id || !dirty)) setDraft(stored); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [stored]);

  const preview = useMemo(() => (draft?.kind === 'monthly' ? applySuggestions(draft.schedule, draft.templates, draft.suggestions) : null), [draft]);

  if (stored === undefined) return null;
  if (!stored || !draft)
    return (
      <>
        <PageHeader eyebrow="Plan review" title="No plan awaiting review" />
        <Panel><EmptyState icon={<ClipboardList className="h-5 w-5" />} title="Nothing to review" description="Generate a personalised plan from your assessment, or wait for the monthly evaluation." action={<Button variant="primary" onClick={() => navigate('/assessment')}>Open assessment</Button>} /></Panel>
      </>
    );

  const pending = draft.status === 'pending';
  const editable = pending && draft.kind === 'initial';
  const update = (fn: (p: PlanProposal) => PlanProposal) => { setDraft((p) => (p ? fn(p) : p)); setDirty(true); };
  const updateTpl = (tid: string, fn: (t: WorkoutTemplate) => WorkoutTemplate) => update((p) => ({ ...p, templates: p.templates.map((t) => (t.id === tid ? fn(t) : t)) }));
  const facts = draft.rationale.filter((r) => r.type === 'fact');
  const recs = draft.rationale.filter((r) => r.type === 'recommendation');
  const shownSchedule = preview?.schedule ?? draft.schedule;
  const shownTemplates = preview?.templates ?? draft.templates;
  const tplMap = new Map(shownTemplates.map((t) => [t.id, t]));
  const usedIds = new Set(shownSchedule.flatMap((d) => d.templateIds));

  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { emit({ type: 'error', message: e instanceof Error ? e.message : 'Action failed' }); } finally { setBusy(false); } };
  const save = () => run(async () => { await saveProposal(draft); setDirty(false); emit({ type: 'info', message: 'Plan edits saved.' }); });
  const approve = () => run(async () => { if (dirty) await saveProposal(draft); setDirty(false); await approveProposal(draft.id); navigate('/planner'); });
  const regenerate = () => run(async () => { const nid = await createInitialProposal(); setDirty(false); navigate(`/plan/${nid}`); });

  return (
    <>
      <PageHeader
        eyebrow={draft.kind === 'initial' ? 'Personalised plan · review' : `Monthly evaluation · ${monthLabel(draft.month)}`}
        title={draft.kind === 'initial' ? 'Your proposed training plan' : 'Suggested changes for next month'}
        description={pending ? 'Nothing changes until you approve. Edit anything you like first.' : `This proposal was ${draft.status} on ${new Date(draft.decidedAt ?? draft.createdAt).toLocaleDateString()}.`}
        actions={pending ? (
          <>
            {draft.kind === 'initial' && <Button variant="ghost" icon={<RefreshCw className="h-4 w-4" />} onClick={regenerate} disabled={busy}>Regenerate</Button>}
            <Button variant="ghost" icon={<X className="h-4 w-4" />} onClick={() => setConfirmDismiss(true)} disabled={busy}>{draft.kind === 'initial' ? 'Keep current plan' : 'Dismiss'}</Button>
            {dirty && <Button onClick={save} disabled={busy}>Save edits</Button>}
            <Button variant="primary" icon={<CalendarCheck className="h-4 w-4" />} onClick={approve} loading={busy} data-testid="approve-plan">Approve plan</Button>
          </>
        ) : <Chip tone={draft.status === 'approved' ? 'success' : 'default'}>{draft.status}</Chip>}
      />

      <div className="grid grid-cols-2 gap-5">
        <Panel title="What you told us" eyebrow="Verified from your answers & records" action={<User className="h-4 w-4 text-muted" />}>
          <ul className="space-y-2" data-testid="facts">
            {facts.map((f, i) => <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-ink/90"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />{f.text}</li>)}
            {facts.length === 0 && <li className="text-xs text-dim">No answers recorded.</li>}
          </ul>
        </Panel>
        <Panel title="What ARISE recommends" eyebrow="Suggestions — not facts" action={<Lightbulb className="h-4 w-4 text-warn" />}>
          <ul className="space-y-2" data-testid="recommendations">
            {recs.map((f, i) => <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-ink/90"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn/80" />{f.text}</li>)}
          </ul>
        </Panel>
      </div>

      {draft.kind === 'monthly' && (
        <Panel className="mt-5" title="Suggested changes" eyebrow="Accept or reject each one">
          <div className="space-y-3">
            {draft.suggestions.map((s) => (
              <div key={s.id} className={cn('rounded-[10px] border p-4', s.accepted ? 'border-accent/30 bg-accent/[0.04]' : 'border-line')} data-testid="suggestion">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium">{s.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{s.explanation}</p>
                    <ul className="mt-2 space-y-0.5">{s.evidence.map((e, i) => <li key={i} className="text-xs text-dim">• {e}</li>)}</ul>
                  </div>
                  {pending && s.type !== 'maintain' && <Toggle label={`Accept: ${s.title}`} checked={s.accepted} onChange={(v) => update((p) => ({ ...p, suggestions: p.suggestions.map((x) => (x.id === s.id ? { ...x, accepted: v } : x)) }))} />}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-dim">Training difficulty is never raised automatically. Any increase is optional and off unless you turn it on.</p>
        </Panel>
      )}

      <Panel className="mt-5" title="Weekly schedule" eyebrow={preview ? 'Preview with accepted changes' : 'Edit days before approving'}>
        <div className="grid grid-cols-7 gap-2">
          {WEEK_ORDER.map((wd) => {
            const day = shownSchedule.find((d) => d.weekday === wd);
            if (!day) return <div key={wd} />;
            return (
              <div key={wd} className={cn('rounded-[10px] border p-2.5', day.kind === 'workout' ? 'border-accent/25 bg-accent/[0.04]' : 'border-line bg-deep/50')}>
                <div className="eyebrow mb-1.5">{WEEKDAY_NAMES[wd].slice(0, 3)}</div>
                {editable ? (
                  <div className="space-y-1.5">
                    <Select className="h-8 px-2 text-xs" aria-label={`${WEEKDAY_NAMES[wd]} type`} value={day.kind} onChange={(e) => {
                      const kind = e.target.value as DayKind;
                      const tpl = kind === 'rest' ? undefined : draft.templates.find((t) => (kind === 'workout' ? t.kind === 'workout' : t.kind === kind));
                      update((p) => ({ ...p, schedule: p.schedule.map((d) => (d.weekday === wd ? { ...d, kind, templateIds: tpl ? [tpl.id] : [], title: tpl?.name ?? (kind === 'rest' ? 'Rest Day' : DAY_KIND_LABELS[kind]) } : d)) }));
                    }}>
                      {(Object.keys(DAY_KIND_LABELS) as DayKind[]).map((k) => <option key={k} value={k}>{DAY_KIND_LABELS[k]}</option>)}
                    </Select>
                    {day.kind !== 'rest' && (
                      <Select className="h-8 px-2 text-xs" aria-label={`${WEEKDAY_NAMES[wd]} session`} value={day.templateIds[0] ?? ''} onChange={(e) => {
                        const t = draft.templates.find((x) => x.id === e.target.value);
                        update((p) => ({ ...p, schedule: p.schedule.map((d) => (d.weekday === wd ? { ...d, templateIds: t ? [t.id] : [], title: t?.name ?? d.title } : d)) }));
                      }}>
                        <option value="">Free choice</option>
                        {draft.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </Select>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="text-[12.5px] font-medium">{day.title}</div>
                    <div className="text-[11px] text-dim">{DAY_KIND_LABELS[day.kind]}</div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-dim">Planned rest days are never counted as missed.</p>
      </Panel>

      <div className="mt-5 grid grid-cols-2 gap-5">
        {shownTemplates.filter((t) => usedIds.has(t.id)).map((t) => (
          <Panel key={t.id} title={editable ? <Input aria-label="Session name" className="h-8" value={t.name} onChange={(e) => updateTpl(t.id, (x) => ({ ...x, name: e.target.value }))} /> : t.name} eyebrow={DAY_KIND_LABELS[t.kind === 'workout' ? 'workout' : t.kind]}>
            <div className="space-y-1.5">
              {t.exercises.map((e) => {
                const ex = exMap.get(e.exerciseId);
                return (
                  <div key={e.uid} className="grid grid-cols-[1fr_52px_72px_auto] items-center gap-2 rounded-lg border border-line bg-deep/50 px-3 py-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate text-[13px]">
                        {ex?.name ?? e.exerciseId}
                        {hasAnimation(e.exerciseId) && <button type="button" title="Open tutorial" onClick={() => navigate(`/library/${e.exerciseId}`)}><PlayCircle className="h-3.5 w-3.5 text-accent" /></button>}
                      </div>
                      <div className="text-[11px] text-dim">Rest {e.restSeconds}s</div>
                    </div>
                    {editable ? (
                      <>
                        <Input aria-label="Sets" type="number" min={1} max={8} className="h-8 px-2 text-xs" value={e.sets} onChange={(v) => updateTpl(t.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.uid === e.uid ? { ...y, sets: Math.max(1, Math.min(8, Number(v.target.value) || 1)) } : y)) }))} />
                        <Input aria-label="Reps" className="h-8 px-2 text-xs" value={e.reps} maxLength={16} onChange={(v) => updateTpl(t.id, (x) => ({ ...x, exercises: x.exercises.map((y) => (y.uid === e.uid ? { ...y, reps: v.target.value } : y)) }))} />
                        <div className="flex">
                          <Button size="icon-sm" variant="ghost" aria-label="Replace exercise" onClick={() => setPicker({ templateId: t.id, uid: e.uid })}><Replace className="h-3.5 w-3.5" /></Button>
                          <Button size="icon-sm" variant="ghost" aria-label="Remove exercise" disabled={t.exercises.length <= 1} onClick={() => updateTpl(t.id, (x) => ({ ...x, exercises: x.exercises.filter((y) => y.uid !== e.uid) }))}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </>
                    ) : (
                      <><span className="num text-xs text-muted">{e.sets} sets</span><span className="num text-xs text-muted">{e.reps}</span><span /></>
                    )}
                  </div>
                );
              })}
              {editable && <Button size="sm" variant="ghost" onClick={() => setPicker({ templateId: t.id, uid: null })}>+ Add exercise</Button>}
            </div>
          </Panel>
        ))}
      </div>
      {tplMap.size === 0 && <p className="mt-4 text-sm text-dim">No sessions in this plan.</p>}

      <ExercisePicker
        open={!!picker}
        onClose={() => setPicker(null)}
        title={picker?.uid ? 'Replace exercise' : 'Add exercise'}
        onPick={(exerciseId) => {
          if (!picker) return;
          const ex = exMap.get(exerciseId);
          updateTpl(picker.templateId, (t) => picker.uid
            ? { ...t, exercises: t.exercises.map((e) => (e.uid === picker.uid ? { ...e, exerciseId, reps: ex?.reps ?? e.reps, restSeconds: ex?.restSeconds ?? e.restSeconds } : e)) }
            : { ...t, exercises: [...t.exercises, { uid: `u${Date.now().toString(36)}`, exerciseId, sets: ex?.sets ?? 3, reps: ex?.reps ?? '10', restSeconds: ex?.restSeconds ?? 90 }] });
          setPicker(null);
        }}
      />
      <ConfirmModal open={confirmDismiss} onClose={() => setConfirmDismiss(false)} onConfirm={() => run(async () => { await dismissProposal(draft.id); navigate('/planner'); })}
        title={draft.kind === 'initial' ? 'Keep your current plan?' : 'Dismiss suggestions?'}
        message={draft.kind === 'initial' ? 'The proposed plan will be discarded. You can generate a new one from Settings → Assessment.' : 'Your plan stays exactly as it is. You can still edit it manually in the Planner.'}
        confirmLabel={draft.kind === 'initial' ? 'Keep current plan' : 'Dismiss'} />
    </>
  );
}
