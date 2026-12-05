import { AlertTriangle, BookOpen, Pencil, ShieldCheck, Stethoscope, Trash2, User } from 'lucide-react';
import { useState } from 'react';
import type { SupplementNote } from '../types';
import { useProfile } from '../hooks/data';
import { useSupplementNotes } from '../hooks/intel';
import { isMinor } from '../services/assessment';
import { addSupplementNote, deleteSupplementNote, updateSupplementNote, validateSupplementNote } from '../services/supplements';
import { COMMON_PRODUCTS, MINOR_NOTICE, SUPPLEMENT_BASICS, type EduTopic } from '../data/supplementEducation';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { EmptyState, Field, Input, PageHeader, Segmented, Textarea } from '../components/ui/Primitives';
import { ConfirmModal } from '../components/ui/Modal';

function Topic({ t }: { t: EduTopic }) {
  return (
    <div className="panel p-5">
      <div className="text-[14px] font-semibold">{t.title}</div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{t.summary}</p>
      <ul className="mt-3 space-y-1.5">{t.points.map((p, i) => <li key={i} className="flex gap-2 text-xs leading-relaxed text-ink/85"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent/70" />{p}</li>)}</ul>
    </div>
  );
}

export function Supplements() {
  const profile = useProfile();
  const notes = useSupplementNotes();
  const minor = isMinor(profile?.ageRange);
  const [form, setForm] = useState<{ id?: number; product: string; note: string; source: SupplementNote['source'] }>({ product: '', note: '', source: 'personal' });
  const [err, setErr] = useState<string | null>(null);
  const [del, setDel] = useState<SupplementNote | null>(null);

  const submit = async () => {
    const e = validateSupplementNote(form);
    if (e) { setErr(e); return; }
    try {
      if (form.id) await updateSupplementNote(form.id, form); else await addSupplementNote(form);
      setForm({ product: '', note: '', source: 'personal' }); setErr(null);
    } catch (x) { setErr((x as Error).message); }
  };

  return (
    <>
      <PageHeader eyebrow="Education" title="Supplement Basics" description="General information and safety only. ARISE does not recommend products, amounts, or personal supplement plans — talk to a doctor, pharmacist or registered dietitian for that." />

      {minor && (
        <div className="mb-5 flex gap-3 rounded-[12px] border border-warn/30 bg-warn/5 p-4 text-[13px] leading-relaxed text-ink/90" data-testid="minor-notice">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-warn" />{MINOR_NOTICE}
        </div>
      )}

      <div className="mb-3 eyebrow flex items-center gap-1.5"><BookOpen className="h-3 w-3" />The basics</div>
      <div className="grid grid-cols-3 gap-5">{SUPPLEMENT_BASICS.map((t) => <Topic key={t.id} t={t} />)}</div>

      <div className="mt-6 mb-3 eyebrow flex items-center gap-1.5"><AlertTriangle className="h-3 w-3" />Commonly discussed products</div>
      <div className="grid grid-cols-2 gap-5">{COMMON_PRODUCTS.map((t) => <Topic key={t.id} t={t} />)}</div>

      <div className="mt-6 grid grid-cols-12 gap-5">
        <Panel className="col-span-5" variant="system" eyebrow={form.id ? 'Edit note' : 'Your notes'} title="Products & professional guidance">
          <div className="space-y-3">
            <Field label="Product or topic"><Input maxLength={80} value={form.product} onChange={(e) => setForm({ ...form, product: e.target.value })} placeholder="e.g. Vitamin D (from GP)" /></Field>
            <Field label="Source"><Segmented value={form.source} onChange={(v) => setForm({ ...form, source: v })} options={[{ value: 'personal', label: 'Personal note' }, { value: 'professional', label: 'Professional guidance' }]} /></Field>
            <Field label="Note"><Textarea maxLength={2000} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="What you were told, label details, questions to ask…" /></Field>
            {err && <div className="text-xs text-danger" role="alert">{err}</div>}
            <div className="flex justify-end gap-2">
              {form.id && <Button variant="ghost" onClick={() => setForm({ product: '', note: '', source: 'personal' })}>Cancel</Button>}
              <Button variant="primary" onClick={submit}>{form.id ? 'Save changes' : 'Add note'}</Button>
            </div>
            <p className="text-[11px] text-dim">Notes stay on this device. ARISE does not analyse them or make recommendations from them.</p>
          </div>
        </Panel>
        <Panel className="col-span-7" eyebrow="Saved notes">
          {notes?.length ? (
            <ul className="space-y-2">
              {notes.map((n) => (
                <li key={n.id} className="rounded-[10px] border border-line bg-deep/50 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[13px] font-medium">{n.source === 'professional' ? <Stethoscope className="h-3.5 w-3.5 text-accent" /> : <User className="h-3.5 w-3.5 text-muted" />}{n.product}</div>
                      {n.note && <p className="mt-1 text-xs leading-relaxed whitespace-pre-wrap text-muted">{n.note}</p>}
                      <div className="mt-1 text-[11px] text-dim">{new Date(n.updatedAt ?? n.at).toLocaleString()}{n.updatedAt ? ' · edited' : ''}</div>
                    </div>
                    <div className="flex shrink-0">
                      <Button size="icon-sm" variant="ghost" aria-label="Edit note" onClick={() => setForm({ id: n.id, product: n.product, note: n.note, source: n.source })}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label="Delete note" onClick={() => setDel(n)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No notes yet" description="Keep track of products you use or advice a professional gave you." className="py-8" />}
        </Panel>
      </div>
      <ConfirmModal open={!!del} onClose={() => setDel(null)} danger title="Delete note?" message={del ? `Delete "${del.product}"?` : ''} confirmLabel="Delete" onConfirm={() => del?.id && deleteSupplementNote(del.id)} />
    </>
  );
}
