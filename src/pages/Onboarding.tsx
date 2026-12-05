import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Info, Lock, Search, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { db } from '../db/db';
import type { AgeRange, Assessment, Equipment, FitnessGoal, Level5, Restriction, UnitSystem, UserProfile } from '../types';
import { EMPTY_ASSESSMENT, isMinor, loadAssessment, saveAssessment, validateAssessment, validateProfileBasics } from '../services/assessment';
import { createInitialProposal } from '../services/proposals';
import { AGE_LABELS, EQUIPMENT, EQUIPMENT_LABELS, FATIGUE_LABELS, GOAL_LABELS, LEVEL5_LABELS, RESTRICTION_LABELS } from '../data/labels';
import { EXERCISES } from '../data/exercises';
import { WEEK_ORDER, WEEKDAY_SHORT } from '../lib/date';
import { cmFromFtIn, ftInFromCm, fromDisplayWeight, toDisplayWeight, weightUnit } from '../lib/units';
import { navigate } from '../lib/router';
import { cn } from '../lib/cn';
import { emit } from '../services/events';
import { Button } from '../components/ui/Button';
import { Field, Input, Segmented, Textarea } from '../components/ui/Primitives';
import { LogoMark } from '../components/layout/Logo';

type ProfileDraft = Pick<UserProfile, 'name'> & { ageRange: AgeRange | null; heightCm: number | null; bodyweightKg: number | null; units: UnitSystem };

const STEP_KEY = 'arise.onboarding.step';

// ─── small inputs ───────────────────────────────────────────────────────
function Choice<T extends string | number>({ value, onChange, options, cols = 3 }: { value: T | null; onChange: (v: T | null) => void; options: { value: T; label: string; sub?: string }[]; cols?: number }) {
  return (
    <div className={cn('grid gap-2', cols === 2 ? 'grid-cols-2' : cols === 4 ? 'grid-cols-4' : 'grid-cols-3')}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={value === o.value} onClick={() => onChange(value === o.value ? null : o.value)}
          className={cn('rounded-[10px] border px-3 py-2.5 text-left text-[13px] transition-colors', value === o.value ? 'border-accent/50 bg-accent/10 text-ink' : 'border-line bg-deep/60 text-muted hover:border-line-strong hover:text-ink')}>
          <div className="font-medium">{o.label}</div>
          {o.sub && <div className="mt-0.5 text-[11px] text-dim">{o.sub}</div>}
        </button>
      ))}
    </div>
  );
}

function Multi<T extends string | number>({ value, onChange, options, cols = 3 }: { value: T[]; onChange: (v: T[]) => void; options: { value: T; label: string; sub?: string }[]; cols?: number }) {
  const toggle = (v: T) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className={cn('grid gap-2', cols === 2 ? 'grid-cols-2' : cols === 4 ? 'grid-cols-4' : cols === 7 ? 'grid-cols-7' : 'grid-cols-3')}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={String(o.value)} type="button" aria-pressed={on} onClick={() => toggle(o.value)}
            className={cn('flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-left text-[13px] transition-colors', on ? 'border-accent/50 bg-accent/10 text-ink' : 'border-line bg-deep/60 text-muted hover:border-line-strong hover:text-ink')}>
            <span className={cn('mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border', on ? 'border-accent bg-accent text-void' : 'border-line-strong')}>{on && <Check className="h-2.5 w-2.5" />}</span>
            <span><span className="font-medium">{o.label}</span>{o.sub && <span className="mt-0.5 block text-[11px] text-dim">{o.sub}</span>}</span>
          </button>
        );
      })}
    </div>
  );
}

function Scale({ value, onChange, labels }: { value: Level5 | null; onChange: (v: Level5 | null) => void; labels: readonly string[] }) {
  return <Choice cols={4} value={value} onChange={onChange} options={([1, 2, 3, 4, 5] as Level5[]).map((v) => ({ value: v, label: `${v} · ${labels[v - 1]}` }))} />;
}

function ExerciseMulti({ value, onChange, exclude = [] }: { value: string[]; onChange: (v: string[]) => void; exclude?: string[] }) {
  const [q, setQ] = useState('');
  const list = EXERCISES.filter((e) => !exclude.includes(e.id) && !value.includes(e.id) && e.name.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
  return (
    <div>
      <div className="mb-2 flex min-h-[28px] flex-wrap gap-1.5">
        {value.length === 0 && <span className="text-xs text-dim">None selected</span>}
        {value.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded-md border border-accent/25 bg-accent/10 px-2 py-0.5 text-[12px] text-accent">
            {EXERCISES.find((e) => e.id === id)?.name ?? id}
            <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((x) => x !== id))}><X className="h-3 w-3" /></button>
          </span>
        ))}
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-dim" />
        <Input className="pl-8" placeholder="Search exercises…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {q && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {list.map((e) => <button key={e.id} type="button" onClick={() => { onChange([...value, e.id]); setQ(''); }} className="rounded-md border border-line px-2 py-1 text-[12px] text-muted hover:border-accent/40 hover:text-ink">+ {e.name}</button>)}
          {list.length === 0 && <span className="text-xs text-dim">No matches</span>}
        </div>
      )}
    </div>
  );
}

function Q({ label, hint, children, optional = true }: { label: string; hint?: string; children: ReactNode; optional?: boolean }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline gap-2">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        {optional && <span className="text-[10.5px] tracking-wide text-dim uppercase">optional</span>}
      </div>
      {hint && <p className="-mt-1 mb-2 text-xs text-dim">{hint}</p>}
      {children}
    </div>
  );
}

const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s));

// ─── wizard ─────────────────────────────────────────────────────────────
export function Onboarding({ mode = 'first' }: { mode?: 'first' | 'edit' }) {
  const [profile, setProfile] = useState<ProfileDraft | null>(null);
  const [a, setA] = useState<Assessment>(EMPTY_ASSESSMENT);
  const [step, setStep] = useState(() => (mode === 'first' ? Number(localStorage.getItem(STEP_KEY) ?? 0) || 0 : 0));
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [ftIn, setFtIn] = useState({ ft: '', inch: '' });

  useEffect(() => {
    (async () => {
      const [p, as] = await Promise.all([db.profile.get('me'), loadAssessment()]);
      const draft: ProfileDraft = { name: p?.name ?? 'Hunter', ageRange: p?.ageRange ?? null, heightCm: p?.heightCm ?? null, bodyweightKg: p?.bodyweightKg ?? null, units: p?.units ?? 'metric' };
      setProfile(draft);
      setA(as);
      if (draft.heightCm) { const f = ftInFromCm(draft.heightCm); setFtIn({ ft: String(f.ft), inch: String(f.inch) }); }
    })();
  }, []);

  const set = <K extends keyof Assessment>(k: K, v: Assessment[K]) => setA((x) => ({ ...x, [k]: v }));
  const setP = <K extends keyof ProfileDraft>(k: K, v: ProfileDraft[K]) => setProfile((x) => (x ? { ...x, [k]: v } : x));
  const minor = isMinor(profile?.ageRange);
  const unit = weightUnit(profile?.units);

  const steps = useMemo(() => {
    if (!profile) return [];
    return [
      {
        id: 'profile', title: 'Basic profile',
        why: 'Your name personalises the System. Age range lets ARISE apply age-appropriate safeguards. Height and weight are optional and only used for your own records — never for ratings.',
        body: (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Hunter name"><Input value={profile.name} maxLength={40} onChange={(e) => setP('name', e.target.value)} /></Field>
              <Field label="Units">
                <Segmented value={profile.units} onChange={(v) => setP('units', v)} options={[{ value: 'metric', label: 'Metric (kg, cm)' }, { value: 'imperial', label: 'Imperial (lb, ft)' }]} />
              </Field>
            </div>
            <Q label="Age range" hint="A range is enough — your exact age is not needed.">
              <Choice cols={4} value={profile.ageRange} onChange={(v) => setP('ageRange', v)} options={(Object.keys(AGE_LABELS) as AgeRange[]).map((k) => ({ value: k, label: AGE_LABELS[k] }))} />
            </Q>
            {minor && (
              <div className="flex gap-2.5 rounded-[10px] border border-accent/25 bg-accent/5 p-3 text-xs leading-relaxed text-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>For users under 18, ARISE focuses on technique, consistency and enjoyment. It will not create weight-loss plans, body-composition ratings, calorie targets or supplement recommendations. Training with a parent, coach or qualified adult is encouraged.</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Q label="Height">
                {profile.units === 'metric' ? (
                  <Input type="number" inputMode="numeric" placeholder="cm" value={profile.heightCm ?? ''} onChange={(e) => setP('heightCm', numOrNull(e.target.value))} />
                ) : (
                  <div className="flex gap-2">
                    <Input type="number" placeholder="ft" value={ftIn.ft} onChange={(e) => { const n = { ...ftIn, ft: e.target.value }; setFtIn(n); setP('heightCm', n.ft ? cmFromFtIn(Number(n.ft), Number(n.inch || 0)) : null); }} />
                    <Input type="number" placeholder="in" value={ftIn.inch} onChange={(e) => { const n = { ...ftIn, inch: e.target.value }; setFtIn(n); setP('heightCm', n.ft ? cmFromFtIn(Number(n.ft), Number(n.inch || 0)) : null); }} />
                  </div>
                )}
              </Q>
              <Q label={`Body weight (${unit})`} hint={minor ? 'Optional. Used only for bodyweight exercise records.' : undefined}>
                <Input type="number" inputMode="decimal" placeholder={unit} value={profile.bodyweightKg == null ? '' : toDisplayWeight(profile.bodyweightKg, profile.units)} onChange={(e) => { const v = numOrNull(e.target.value); setP('bodyweightKg', v == null ? null : fromDisplayWeight(v, profile.units)); }} />
              </Q>
            </div>
            <Q label="Fitness background" hint="Sports you've played, past training, anything useful.">
              <Textarea maxLength={2000} value={a.background} onChange={(e) => set('background', e.target.value)} placeholder="e.g. Played football at school, started lifting last year." />
            </Q>
          </div>
        ),
      },
      {
        id: 'goals', title: 'Fitness goals',
        why: 'Goals decide the repetition ranges, rest periods and extra work in your plan. Pick one or more — the first one you choose is treated as the primary goal.',
        body: (
          <Q label="What do you want to train for?">
            <Multi cols={2} value={a.goals} onChange={(v) => set('goals', v)} options={(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((g) => ({ value: g, label: GOAL_LABELS[g], sub: { general: 'Feel fitter and stronger overall', strength: 'Lift heavier over time', endurance: 'Last longer, recover faster', sports: 'Support a sport you play', wellness: 'Move well, feel good, build habits' }[g] }))} />
          </Q>
        ),
      },
      {
        id: 'experience', title: 'Training experience',
        why: 'Experience sets how many sessions and how much volume to start with, and which exercises are appropriate. Familiar exercises are preferred; disliked ones are left out.',
        body: (
          <div className="space-y-5">
            <Q label="Gym experience">
              <Choice cols={4} value={a.gymExperience} onChange={(v) => set('gymExperience', v)} options={[{ value: 'none', label: 'None yet' }, { value: 'under-6m', label: '< 6 months' }, { value: '6-24m', label: '6–24 months' }, { value: '2y+', label: '2+ years' }]} />
            </Q>
            <div className="grid grid-cols-2 gap-4">
              <Q label="Current sessions per week"><Input type="number" min={0} max={14} value={a.currentFrequency ?? ''} onChange={(e) => set('currentFrequency', numOrNull(e.target.value))} /></Q>
              <Q label="Preferred session length">
                <Choice cols={4} value={a.sessionMinutes} onChange={(v) => set('sessionMinutes', v)} options={[30, 45, 60, 75].map((m) => ({ value: m as 30 | 45 | 60 | 75, label: `${m}m` }))} />
              </Q>
            </div>
            <Q label="Exercises you're familiar with"><ExerciseMulti value={a.familiarExercises} onChange={(v) => set('familiarExercises', v)} exclude={a.dislikedExercises} /></Q>
            <Q label="Exercises you dislike"><ExerciseMulti value={a.dislikedExercises} onChange={(v) => set('dislikedExercises', v)} exclude={a.familiarExercises} /></Q>
          </div>
        ),
      },
      {
        id: 'gym', title: 'Gym & schedule',
        why: 'Only exercises you can actually do with your equipment are planned, on the days you are available. Your environment and trainer access shape the suggestions.',
        body: (
          <div className="space-y-5">
            <Q label="Days you can train">
              <Multi cols={7} value={a.availableDays} onChange={(v) => set('availableDays', v)} options={WEEK_ORDER.map((d) => ({ value: d, label: WEEKDAY_SHORT[d] }))} />
            </Q>
            <Q label="Where do you train?">
              <Choice cols={4} value={a.gymAccess} onChange={(v) => set('gymAccess', v)} options={[{ value: 'commercial', label: 'Commercial gym' }, { value: 'home', label: 'Home' }, { value: 'school', label: 'School / college' }, { value: 'outdoor', label: 'Outdoors' }]} />
            </Q>
            <Q label="Equipment available" hint="Bodyweight and a mat are always assumed.">
              <Multi cols={4} value={a.equipment} onChange={(v) => set('equipment', v)} options={EQUIPMENT.filter((e) => e !== 'bodyweight' && e !== 'mat').map((e: Equipment) => ({ value: e, label: EQUIPMENT_LABELS[e] }))} />
            </Q>
            <div className="grid grid-cols-2 gap-4">
              <Q label="Usual environment"><Choice value={a.environment} onChange={(v) => set('environment', v)} options={[{ value: 'busy', label: 'Busy' }, { value: 'quiet', label: 'Quiet' }, { value: 'varies', label: 'Varies' }]} /></Q>
              <Q label="Trainer or coach available?"><Choice cols={2} value={a.trainerAvailable === null ? null : a.trainerAvailable ? 'yes' : 'no'} onChange={(v) => set('trainerAvailable', v === null ? null : v === 'yes')} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} /></Q>
            </div>
          </div>
        ),
      },
      {
        id: 'sleep', title: 'Sleep & recovery',
        why: 'Recovery capacity affects how many hard sessions per week are sensible. These are your own impressions — ARISE does not diagnose sleep conditions.',
        body: (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-4">
              <Q label="Usual bedtime"><Input type="time" value={a.bedtime ?? ''} onChange={(e) => set('bedtime', e.target.value || null)} /></Q>
              <Q label="Usual wake time"><Input type="time" value={a.wakeTime ?? ''} onChange={(e) => set('wakeTime', e.target.value || null)} /></Q>
              <Q label="Average sleep (hours)"><Input type="number" step="0.5" min={2} max={14} value={a.sleepHours ?? ''} onChange={(e) => set('sleepHours', numOrNull(e.target.value))} /></Q>
            </div>
            <Q label="Sleep quality"><Scale value={a.sleepQuality} onChange={(v) => set('sleepQuality', v)} labels={LEVEL5_LABELS} /></Q>
            <Q label="Morning energy"><Scale value={a.morningEnergy} onChange={(v) => set('morningEnergy', v)} labels={LEVEL5_LABELS} /></Q>
            <Q label="General fatigue"><Scale value={a.fatigue} onChange={(v) => set('fatigue', v)} labels={FATIGUE_LABELS} /></Q>
            <Q label="On rest days you prefer"><Choice value={a.restPreference} onChange={(v) => set('restPreference', v)} options={[{ value: 'complete', label: 'Complete rest' }, { value: 'active', label: 'Active recovery', sub: 'Walks, light cardio' }, { value: 'mixed', label: 'A mix' }]} /></Q>
          </div>
        ),
      },
      {
        id: 'lifestyle', title: 'Lifestyle',
        why: 'Daily activity and your schedule help balance training with the rest of your life — for example suggesting walks on recovery days if you sit most of the day.',
        body: (
          <div className="space-y-5">
            <Q label="Daily activity level"><Choice cols={4} value={a.activityLevel} onChange={(v) => set('activityLevel', v)} options={[{ value: 'sedentary', label: 'Mostly sitting' }, { value: 'light', label: 'Light' }, { value: 'moderate', label: 'Moderate' }, { value: 'active', label: 'Very active' }]} /></Q>
            <Q label="How often do you walk for 20+ minutes?"><Choice value={a.walking} onChange={(v) => set('walking', v)} options={[{ value: 'rarely', label: 'Rarely' }, { value: 'some', label: 'Some days' }, { value: 'daily', label: 'Most days' }]} /></Q>
            <Q label="Work / study schedule"><Choice cols={4} value={a.schedule} onChange={(v) => set('schedule', v)} options={[{ value: 'day', label: 'Daytime' }, { value: 'evening', label: 'Evenings' }, { value: 'shift', label: 'Shifts' }, { value: 'variable', label: 'Variable' }]} /></Q>
            <Q label="Activities you enjoy"><Multi cols={4} value={a.activityPreferences} onChange={(v) => set('activityPreferences', v)} options={['Walking', 'Cycling', 'Running', 'Swimming', 'Team sports', 'Racket sports', 'Hiking', 'Dance'].map((x) => ({ value: x, label: x }))} /></Q>
            <Q label="Anything about your daily routine?"><Textarea maxLength={2000} value={a.routine} onChange={(e) => set('routine', e.target.value)} placeholder="e.g. Commute by bike twice a week; free after 6 pm." /></Q>
          </div>
        ),
      },
      {
        id: 'health', title: 'Health considerations',
        why: 'Entirely optional. If you flag an area, ARISE avoids exercises that commonly load it where alternatives exist. ARISE cannot assess injuries — follow advice from a qualified professional.',
        body: (
          <div className="space-y-5">
            <div className="flex gap-2.5 rounded-[10px] border border-line bg-deep/60 p-3 text-xs leading-relaxed text-muted">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>Stored only in this browser. Never sent anywhere. You can edit or delete it at any time in Settings.</span>
            </div>
            <Q label="Areas to be careful with"><Multi value={a.restrictions} onChange={(v) => set('restrictions', v)} options={(Object.keys(RESTRICTION_LABELS) as Restriction[]).map((r) => ({ value: r, label: RESTRICTION_LABELS[r] }))} /></Q>
            <Q label="Injuries (current or past)"><Textarea maxLength={2000} value={a.injuries} onChange={(e) => set('injuries', e.target.value)} /></Q>
            <Q label="Movement restrictions or limitations"><Textarea maxLength={2000} value={a.limitations} onChange={(e) => set('limitations', e.target.value)} /></Q>
            <Q label="Guidance from a professional" hint="e.g. advice from a physiotherapist or doctor you want to remember."><Textarea maxLength={2000} value={a.professionalGuidance} onChange={(e) => set('professionalGuidance', e.target.value)} /></Q>
          </div>
        ),
      },
      {
        id: 'review', title: 'Review',
        why: 'Next, ARISE drafts a weekly plan from your answers. You review it, edit anything, and approve it — nothing changes until you do.',
        body: <ReviewSummary a={a} profile={profile} />,
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, profile, ftIn, minor, unit]);

  useEffect(() => { if (mode === 'first') localStorage.setItem(STEP_KEY, String(step)); }, [step, mode]);

  if (!profile) return null;
  const cur = steps[Math.min(step, steps.length - 1)];
  const last = step >= steps.length - 1;

  const persist = async (): Promise<boolean> => {
    const errs = [...validateProfileBasics(profile), ...validateAssessment(a)];
    setErrors(errs);
    if (errs.length) return false;
    await saveAssessment(a);
    await db.profile.update('me', {
      name: profile.name.trim(), ageRange: profile.ageRange, heightCm: profile.heightCm, bodyweightKg: profile.bodyweightKg, units: profile.units,
      ...(a.gymExperience ? { experience: a.gymExperience === '2y+' ? 'advanced' : a.gymExperience === '6-24m' ? 'intermediate' : 'beginner' } : {}),
    });
    return true;
  };
  const go = async (delta: number) => { if (delta > 0 && !(await persist())) return; setErrors([]); setStep((s) => Math.max(0, Math.min(steps.length - 1, s + delta))); };
  const skipStep = () => { setErrors([]); setStep((s) => Math.min(steps.length - 1, s + 1)); };
  const finish = async () => {
    setBusy(true);
    try {
      if (!(await persist())) return;
      const id = await createInitialProposal();
      await db.profile.update('me', { onboardingComplete: true });
      localStorage.removeItem(STEP_KEY);
      navigate(`/plan/${id}`);
    } catch (e) {
      emit({ type: 'error', message: e instanceof Error ? e.message : 'Could not generate plan' });
    } finally { setBusy(false); }
  };
  const saveOnly = async () => { if (await persist()) { emit({ type: 'info', message: 'Assessment saved.' }); navigate('/settings'); } };
  const skipAll = async () => { await persist().catch(() => {}); await db.profile.update('me', { onboardingComplete: true }); localStorage.removeItem(STEP_KEY); navigate('/'); };

  return (
    <div className={cn(mode === 'first' ? 'app-backdrop fixed inset-0 z-40 overflow-y-auto' : '')} data-testid="onboarding">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <LogoMark />
            <div>
              <div className="eyebrow text-accent/80">{mode === 'first' ? 'System initialisation' : 'Edit assessment'}</div>
              <div className="font-display text-lg font-semibold">Hunter assessment</div>
            </div>
          </div>
          {mode === 'first' ? <Button variant="ghost" size="sm" onClick={skipAll}>Skip setup for now</Button> : <Button variant="ghost" size="sm" onClick={() => navigate('/settings')}>Cancel</Button>}
        </div>

        <div className="mb-5 flex gap-1" aria-label="Progress">
          {steps.map((s, i) => (
            <button key={s.id} type="button" onClick={() => i < step && setStep(i)} title={s.title} aria-label={`Step ${i + 1}: ${s.title}`}
              className={cn('h-1 flex-1 rounded-full transition-colors', i < step ? 'cursor-pointer bg-accent' : i === step ? 'bg-accent/60' : 'bg-line')} />
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={cur.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }} className="panel system-frame p-6">
            <div className="eyebrow mb-1">Step {step + 1} of {steps.length}</div>
            <h2 className="font-display text-xl font-semibold">{cur.title}</h2>
            <div className="mt-3 mb-6 flex gap-2.5 rounded-[10px] border border-accent/15 bg-accent/[0.04] p-3 text-xs leading-relaxed text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <span><span className="font-medium text-ink/90">Why we ask: </span>{cur.why}</span>
            </div>
            {cur.body}
            {errors.length > 0 && <div className="mt-5 space-y-1 rounded-lg border border-danger/25 bg-danger/5 p-3 text-xs text-danger" role="alert">{errors.map((e) => <div key={e}>{e}</div>)}</div>}
          </motion.div>
        </AnimatePresence>

        <div className="mt-5 flex items-center justify-between">
          <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} disabled={step === 0} onClick={() => go(-1)}>Back</Button>
          <div className="flex gap-2">
            {!last && cur.id !== 'profile' && <Button variant="ghost" onClick={skipStep}>Skip this step</Button>}
            {!last && <Button variant="primary" onClick={() => go(1)}>Continue <ArrowRight className="h-4 w-4" /></Button>}
            {last && mode === 'edit' && <Button onClick={saveOnly}>Save answers only</Button>}
            {last && <Button variant="primary" loading={busy} icon={<Sparkles className="h-4 w-4" />} onClick={finish}>Generate plan for review</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReviewSummary({ a, profile }: { a: Assessment; profile: ProfileDraft }) {
  const rows: [string, boolean][] = [
    ['Age range', !!profile.ageRange], ['Goals', a.goals.length > 0], ['Gym experience', !!a.gymExperience], ['Session length', !!a.sessionMinutes],
    ['Available days', a.availableDays.length > 0], ['Equipment', a.equipment.length > 0], ['Sleep', a.sleepHours !== null || !!a.bedtime],
    ['Lifestyle', !!a.activityLevel || !!a.walking], ['Health considerations', a.restrictions.length > 0 || !!a.injuries || !!a.limitations],
  ];
  const answered = rows.filter((r) => r[1]).length;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">You answered <span className="num text-ink">{answered}</span> of {rows.length} sections. Skipped sections use conservative defaults, and the plan will say so.</p>
      <div className="grid grid-cols-3 gap-2">
        {rows.map(([label, ok]) => (
          <div key={label} className={cn('flex items-center gap-2 rounded-lg border px-3 py-2 text-[12.5px]', ok ? 'border-accent/25 text-ink' : 'border-line text-dim')}>
            {ok ? <Check className="h-3.5 w-3.5 text-accent" /> : <span className="h-3.5 w-3.5 text-center leading-none">–</span>}{label}
          </div>
        ))}
      </div>
      <p className="text-xs text-dim">You can change these answers any time from Settings → Assessment.</p>
    </div>
  );
}
