import { useLiveQuery } from 'dexie-react-hooks';
import { Moon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '../../db/db';
import type { Level5 } from '../../types';
import { fmtHours, logSleep, sleepDuration, validateSleep } from '../../services/sleep';
import { FATIGUE_LABELS, LEVEL5_LABELS } from '../../data/labels';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Primitives';

const lvl = (v: string): Level5 | null => (v ? (Number(v) as Level5) : null);

export function SleepForm({ date: initialDate, compact }: { date: string; compact?: boolean }) {
  const [date, setDate] = useState(initialDate);
  const existing = useLiveQuery(() => db.sleep.where('date').equals(date).first(), [date]);
  const [f, setF] = useState({ bedtime: '', wakeTime: '', hours: '', quality: '', energy: '', fatigue: '', note: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDate(initialDate), [initialDate]);
  useEffect(() => {
    if (existing === undefined) return;
    setF(existing
      ? { bedtime: existing.bedtime ?? '', wakeTime: existing.wakeTime ?? '', hours: existing.bedtime && existing.wakeTime ? '' : String(+(existing.durationMin / 60).toFixed(2)), quality: existing.quality ? String(existing.quality) : '', energy: existing.energy ? String(existing.energy) : '', fatigue: existing.fatigue ? String(existing.fatigue) : '', note: existing.note }
      : { bedtime: '', wakeTime: '', hours: '', quality: '', energy: '', fatigue: '', note: '' });
    setErr(null);
  }, [existing]);

  const computed = f.bedtime && f.wakeTime ? sleepDuration(f.bedtime, f.wakeTime) : NaN;
  const input = { date, bedtime: f.bedtime || null, wakeTime: f.wakeTime || null, durationMin: f.hours ? Math.round(Number(f.hours) * 60) : null, quality: lvl(f.quality), energy: lvl(f.energy), fatigue: lvl(f.fatigue), note: f.note };
  const submit = async () => {
    const v = validateSleep(input);
    if (v.errors.length) { setErr(v.errors.join(' ')); return; }
    setBusy(true);
    try { await logSleep(input); setErr(null); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const scale = (key: 'quality' | 'energy' | 'fatigue', labels: readonly string[]) => (
    <Select aria-label={key} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
      <option value="">—</option>
      {labels.map((l, i) => <option key={i} value={i + 1}>{i + 1} · {l}</option>)}
    </Select>
  );
  return (
    <div className="space-y-3" data-testid="sleep-form">
      <div className={compact ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-4 gap-3'}>
        {!compact && <Field label="Morning of"><Input type="date" value={date} max={initialDate} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>}
        <Field label="Bedtime"><Input type="time" value={f.bedtime} onChange={(e) => setF({ ...f, bedtime: e.target.value, hours: '' })} /></Field>
        <Field label="Wake time"><Input type="time" value={f.wakeTime} onChange={(e) => setF({ ...f, wakeTime: e.target.value, hours: '' })} /></Field>
        <Field label="Duration" hint={Number.isFinite(computed) ? `Calculated: ${fmtHours(computed)}` : 'Or enter hours'}>
          <Input type="number" step="0.25" min={1} max={16} placeholder="h" disabled={Number.isFinite(computed)} value={Number.isFinite(computed) ? +(computed / 60).toFixed(2) : f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Sleep quality">{scale('quality', LEVEL5_LABELS)}</Field>
        <Field label="Morning energy">{scale('energy', LEVEL5_LABELS)}</Field>
        <Field label="Fatigue">{scale('fatigue', FATIGUE_LABELS)}</Field>
      </div>
      {!compact && <Field label="Note"><Textarea maxLength={1000} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Optional" /></Field>}
      {err && <div className="text-xs text-danger" role="alert">{err}</div>}
      <div className="flex items-center justify-between">
        <span className="text-xs text-dim">{existing ? `Editing record · last saved ${new Date(existing.updatedAt ?? existing.at).toLocaleString()}` : 'One record per morning.'}</span>
        <Button variant="primary" size={compact ? 'sm' : 'md'} icon={<Moon className="h-4 w-4" />} loading={busy} onClick={submit}>{existing ? 'Update sleep' : 'Log sleep'}</Button>
      </div>
    </div>
  );
}

