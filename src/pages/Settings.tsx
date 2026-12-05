import { ClipboardList, Database, Download, HardDrive, Lock, RotateCcw, ShieldCheck, Trash2, Upload, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { db } from '../db/db';
import { useProfile, useSettings } from '../hooks/data';
import { deleteEverything, downloadJson, exportData, importData, resetAllData, validateBackup } from '../services/backup';
import { useAssessment } from '../hooks/intel';
import { saveAssessment, validateProfileBasics } from '../services/assessment';
import { createInitialProposal } from '../services/proposals';
import { navigate } from '../lib/router';
import { AGE_LABELS, GOAL_LABELS } from '../data/labels';
import { cmFromFtIn, ftInFromCm, fromDisplayWeight, toDisplayWeight, weightUnit } from '../lib/units';
import { resyncDates } from '../services/progress';
import { validateGoal } from '../services/hydration';
import { emit } from '../services/events';
import { today } from '../lib/date';
import type { AgeRange, EquipmentAccess, ExperienceLevel, Settings, UserProfile } from '../types';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Field, Input, PageHeader, PageLoading, Segmented, Select } from '../components/ui/Primitives';
import { ConfirmModal } from '../components/ui/Modal';

export function SettingsPage() {
  const profile = useProfile();
  const settings = useSettings();
  if (!profile || !settings) return <PageLoading />;
  return (
    <div>
      <PageHeader eyebrow="Configuration" title="Settings" description="Everything is stored locally in your browser. Nothing is sent to any server. Export regularly to keep a backup." />
      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-7 space-y-5">
          <ProfileForm key={profile.createdAt} profile={profile} />
          <AssessmentPanel />
          <PreferencesForm settings={settings} />
        </div>
        <div className="col-span-5 space-y-5">
          <PrivacyPanel />
          <DataPanel />
          <StoragePanel />
        </div>
      </div>
    </div>
  );
}

function ProfileForm({ profile }: { profile: UserProfile }) {
  const [draft, setDraft] = useState(profile);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setDraft(profile), [profile]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);
  const units = draft.units ?? 'metric';
  const ftIn = draft.heightCm ? ftInFromCm(draft.heightCm) : null;
  const save = async () => {
    const errs = validateProfileBasics({ name: draft.name, heightCm: draft.heightCm ?? null, bodyweightKg: draft.bodyweightKg });
    if (errs.length) return setErr(errs.join(' '));
    setErr(null);
    await db.profile.put({ ...draft, name: draft.name.trim() });
    emit({ type: 'info', message: 'Profile saved.' });
  };
  return (
    <Panel eyebrow="Hunter profile" action={<User className="h-4 w-4 text-dim" />}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Display name"><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={40} /></Field>
        <Field label="Units" hint="Weights are always stored in kg and converted for display.">
          <Segmented value={units} onChange={(v) => setDraft({ ...draft, units: v })} options={[{ value: 'metric', label: 'kg / cm' }, { value: 'imperial', label: 'lb / ft' }]} />
        </Field>
        <Field label="Age range" hint="Optional. Under-18 safeguards apply when set.">
          <Select value={draft.ageRange ?? ''} onChange={(e) => setDraft({ ...draft, ageRange: (e.target.value || null) as AgeRange | null })}>
            <option value="">Not set</option>
            {(Object.keys(AGE_LABELS) as AgeRange[]).map((k) => <option key={k} value={k}>{AGE_LABELS[k]}</option>)}
          </Select>
        </Field>
        <Field label={units === 'metric' ? 'Height (cm)' : 'Height (ft / in)'} hint="Optional">
          {units === 'metric'
            ? <Input type="number" value={draft.heightCm ?? ''} onChange={(e) => setDraft({ ...draft, heightCm: e.target.value === '' ? null : Number(e.target.value) })} />
            : <div className="flex gap-2">
                <Input type="number" aria-label="Feet" placeholder="ft" value={ftIn?.ft ?? ''} onChange={(e) => setDraft({ ...draft, heightCm: e.target.value === '' ? null : cmFromFtIn(Number(e.target.value), ftIn?.inch ?? 0) })} />
                <Input type="number" aria-label="Inches" placeholder="in" value={ftIn?.inch ?? ''} onChange={(e) => setDraft({ ...draft, heightCm: cmFromFtIn(ftIn?.ft ?? 0, Number(e.target.value || 0)) })} />
              </div>}
        </Field>
        <Field label={`Bodyweight (${weightUnit(units)})`} hint="Optional"><Input type="number" value={draft.bodyweightKg == null ? '' : toDisplayWeight(draft.bodyweightKg, units)} onChange={(e) => setDraft({ ...draft, bodyweightKg: e.target.value === '' ? null : fromDisplayWeight(Number(e.target.value), units) })} /></Field>
        <Field label="Experience" hint="Affects volume guidance in the planner.">
          <Select value={draft.experience} onChange={(e) => setDraft({ ...draft, experience: e.target.value as ExperienceLevel })}>
            <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
          </Select>
        </Field>
        <Field label="Equipment access">
          <Select value={draft.equipment} onChange={(e) => setDraft({ ...draft, equipment: e.target.value as EquipmentAccess })}>
            <option value="full-gym">Full commercial gym</option><option value="home-dumbbells">Home · dumbbells</option><option value="bodyweight">Bodyweight only</option>
          </Select>
        </Field>
      </div>
      {err && <p className="mt-3 text-xs text-danger" role="alert">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(profile)}>Discard</Button>
        <Button variant="primary" disabled={!dirty} onClick={save}>Save profile</Button>
      </div>
    </Panel>
  );
}

function AssessmentPanel() {
  const a = useAssessment();
  const [confirmHealth, setConfirmHealth] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!a) return null;
  const hasHealth = a.restrictions.length > 0 || !!a.injuries || !!a.limitations || !!a.professionalGuidance;
  const regenerate = async () => {
    setBusy(true);
    try { navigate(`/plan/${await createInitialProposal()}`); } catch (e) { emit({ type: 'error', message: (e as Error).message }); } finally { setBusy(false); }
  };
  return (
    <Panel eyebrow="Assessment" action={<ClipboardList className="h-4 w-4 text-dim" />}>
      {a.updatedAt ? (
        <p className="text-[13px] text-muted">Last updated {new Date(a.updatedAt).toLocaleDateString()}.{a.goals.length ? ` Goals: ${a.goals.map((g) => GOAL_LABELS[g]).join(', ')}.` : ''}{a.availableDays.length ? ` ${a.availableDays.length} training days available.` : ''}</p>
      ) : <p className="text-[13px] text-muted">You haven't completed the assessment yet. It takes a few minutes and every question is optional.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => navigate('/assessment')}>{a.updatedAt ? 'Edit answers' : 'Start assessment'}</Button>
        <Button variant="subtle" loading={busy} onClick={regenerate}>Generate new plan for review</Button>
        {hasHealth && <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmHealth(true)}>Delete health information</Button>}
      </div>
      <ConfirmModal open={confirmHealth} onClose={() => setConfirmHealth(false)} danger confirmLabel="Delete" title="Delete health information?"
        message="Flagged areas, injuries, limitations and professional guidance notes will be removed from your assessment."
        onConfirm={async () => { await saveAssessment({ ...a, restrictions: [], injuries: '', limitations: '', professionalGuidance: '' }); emit({ type: 'info', message: 'Health information deleted.' }); }} />
    </Panel>
  );
}

function PrivacyPanel() {
  return (
    <Panel eyebrow="Privacy" action={<ShieldCheck className="h-4 w-4 text-accent" />}>
      <ul className="space-y-2 text-[12.5px] leading-relaxed text-muted">
        <li className="flex gap-2"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />All data — profile, assessment, workouts, sleep, notes — is stored only in this browser (IndexedDB).</li>
        <li className="flex gap-2"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />ARISE makes no network requests with your data: no accounts, analytics, trackers or cloud sync.</li>
        <li className="flex gap-2"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />Exports are files you control. Anyone with the file can read it — store it carefully.</li>
        <li className="flex gap-2"><Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />Clearing site data in your browser, or "Delete all data" below, removes everything permanently.</li>
      </ul>
    </Panel>
  );
}

function PreferencesForm({ settings }: { settings: Settings }) {
  const [goal, setGoal] = useState(String(settings.hydrationGoalMl));
  const [quick, setQuick] = useState(settings.quickAddMl.join(', '));
  const [err, setErr] = useState<string | null>(null);
  const update = (patch: Partial<Settings>) => db.settings.update('app', patch);

  const saveHydration = async () => {
    const g = Number(goal);
    const ge = validateGoal(g);
    const amounts = quick.split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
    if (ge) return setErr(ge);
    if (amounts.length < 1 || amounts.length > 4 || amounts.some((a) => a > 1000)) return setErr('Provide 1–4 quick-add amounts, each ≤ 1000 ml.');
    setErr(null);
    await update({ hydrationGoalMl: Math.round(g), quickAddMl: amounts.map(Math.round) });
    await resyncDates([today()]);
    emit({ type: 'info', message: 'Hydration preferences saved.' });
  };

  return (
    <Panel eyebrow="Preferences">
      <div className="space-y-5">
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
          <Field label="Hydration goal (ml)" error={err}><Input type="number" value={goal} onChange={(e) => setGoal(e.target.value)} step={100} /></Field>
          <Field label="Quick-add amounts (ml)"><Input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="250, 500, 750" /></Field>
          <Button onClick={saveHydration}>Save</Button>
        </div>
        <div className="flex items-center justify-between border-t border-line pt-5">
          <div>
            <div className="text-sm font-medium">Reduced motion</div>
            <div className="text-xs text-muted">“System” follows your operating system preference.</div>
          </div>
          <Segmented value={settings.reducedMotion} onChange={(v) => update({ reducedMotion: v })} options={[{ value: 'system', label: 'System' }, { value: 'on', label: 'Reduce' }, { value: 'off', label: 'Full' }]} />
        </div>
      </div>
    </Panel>
  );
}

function DataPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<unknown>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const doExport = async () => {
    try {
      const data = await exportData();
      downloadJson(data, `arise-backup-${today()}.json`);
      emit({ type: 'info', message: 'Backup exported.' });
    } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      if (f.size > 50 * 1024 * 1024) throw new Error('File is too large.');
      const raw = JSON.parse(await f.text());
      const errs = validateBackup(raw);
      if (errs.length) throw new Error(errs.join(' '));
      setPending(raw);
    } catch (e) { emit({ type: 'error', message: e instanceof SyntaxError ? 'File is not valid JSON.' : (e as Error).message }); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  };
  const doImport = async () => {
    setBusy(true);
    try { await importData(pending); emit({ type: 'info', message: 'Backup restored.' }); }
    catch (e) { emit({ type: 'error', message: (e as Error).message }); }
    finally { setBusy(false); setPending(null); }
  };

  return (
    <Panel eyebrow="Data management" action={<Database className="h-4 w-4 text-dim" />}>
      <div className="space-y-2">
        <Button className="w-full justify-start" icon={<Download className="h-4 w-4" />} onClick={doExport}>Export all data (JSON)</Button>
        <Button className="w-full justify-start" icon={<Upload className="h-4 w-4" />} loading={busy} onClick={() => fileRef.current?.click()}>Import backup…</Button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <Button variant="danger" className="w-full justify-start" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setConfirmReset(true)}>Reset progress & plan</Button>
        <Button variant="danger" className="w-full justify-start" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)} data-testid="delete-everything">Delete all data permanently</Button>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-dim">Importing replaces all current data. Export first if you want to keep it.</p>
      <ConfirmModal open={pending !== null} onClose={() => setPending(null)} onConfirm={doImport} title="Restore backup?" message="All current data will be replaced by the backup contents." confirmLabel="Restore" danger />
      <ConfirmModal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={async () => { await resetAllData(); emit({ type: 'info', message: 'All data reset.' }); }}
        title="Reset progress & plan?"
        message="This deletes all records (sessions, sleep, XP, achievements, hydration, notes, assessment) and restores the default plan. The app stays set up."
        confirmLabel="Reset"
        danger
      />
      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => { await deleteEverything(); location.hash = ''; location.reload(); }}
        title="Delete all data permanently?"
        message="The entire local database — profile, assessment, health notes, workouts, sleep, hydration, notes and settings — will be erased from this browser. This cannot be undone. Export a backup first if you might want it."
        confirmLabel="Delete everything"
        danger
      />
    </Panel>
  );
}

function StoragePanel() {
  const [info, setInfo] = useState<{ usage?: number; quota?: number; persisted?: boolean }>({});
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setInfo((i) => ({ ...i, usage: e.usage, quota: e.quota })));
    navigator.storage?.persisted?.().then((p) => setInfo((i) => ({ ...i, persisted: p })));
    Promise.all([db.sessions.count(), db.sleep.count(), db.activities.count(), db.hydration.count(), db.notes.count(), db.xp.count()]).then(([s, sl, a, h, n, x]) =>
      setCounts({ Sessions: s, 'Sleep records': sl, Activities: a, 'Hydration entries': h, Notes: n, 'XP events': x }),
    );
  }, []);
  const mb = (b?: number) => (b === undefined ? '—' : `${(b / 1024 / 1024).toFixed(2)} MB`);
  return (
    <Panel eyebrow="Local storage" action={<HardDrive className="h-4 w-4 text-dim" />}>
      <ul className="space-y-1.5 text-[13px]">
        {Object.entries(counts).map(([k, v]) => <li key={k} className="flex justify-between"><span className="text-muted">{k}</span><span className="num">{v}</span></li>)}
        <li className="flex justify-between border-t border-line pt-2"><span className="text-muted">Used</span><span className="num">{mb(info.usage)}</span></li>
        <li className="flex justify-between"><span className="text-muted">Persistent storage</span><span>{info.persisted === undefined ? '—' : info.persisted ? 'Granted' : 'Best-effort'}</span></li>
      </ul>
    </Panel>
  );
}
