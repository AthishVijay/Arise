import { useReducedMotion } from 'framer-motion';
import { AlertTriangle, Eye, EyeOff, Info, Pause, Play, RotateCcw, Wind, Wrench, ListChecks, Target, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Exercise } from '../../types';
import { ANIMATION_MAP, NO_ANIMATION_REASON } from '../../data/animations';
import { techniqueFor } from '../../data/technique';
import { MUSCLE_LABELS } from '../../data/labels';
import { frameWindows, sampleAt, totalDuration } from '../../lib/timeline';
import { solvePose } from '../../lib/kinematics';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Primitives';
import { AnimatedFigure } from './AnimatedFigure';
import { MuscleMap } from './MuscleMap';

type Speed = '1' | '0.5' | '0.25';

/** Animated movement player for one exercise. */
export function MovementPlayer({ exercise }: { exercise: Exercise }) {
  const anim = ANIMATION_MAP.get(exercise.id);
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(!reduce);
  const [speed, setSpeed] = useState<Speed>('1');
  const [ghost, setGhost] = useState(false);
  const [t, setT] = useState(0);
  const tRef = useRef(0);
  const last = useRef<number | null>(null);

  const windows = useMemo(() => (anim ? frameWindows(anim) : []), [anim]);
  const total = anim ? totalDuration(anim) : 1;

  useEffect(() => {
    if (!anim || !playing) { last.current = null; return; }
    let raf = 0;
    const tick = (now: number) => {
      if (last.current !== null) {
        tRef.current = (tRef.current + (now - last.current) * Number(speed)) % total;
        setT(tRef.current);
      }
      last.current = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [anim, playing, speed, total]);

  const jump = useCallback((ms: number, pause = true) => {
    tRef.current = ms;
    setT(ms);
    last.current = null;
    if (pause) setPlaying(false);
  }, []);

  if (!anim) return <NoAnimation exercise={exercise} />;
  const sample = sampleAt(anim, t);
  const frame = anim.frames[sample.stage];

  return (
    <div className="system-frame overflow-hidden rounded-[14px]" data-tutorial-ref={exercise.tutorialRef} data-testid="movement-player">
      <div className="relative h-72 border-b border-accent/10 bg-[radial-gradient(ellipse_at_center,rgb(35_127_234/0.10),transparent_70%)]">
        <AnimatedFigure anim={anim} pose={sample.solved} ghost={ghost ? solvePose(anim.frames[0].pose) : undefined} />
        <div className="absolute top-3 left-4 eyebrow text-[9px] text-accent/70">Side view · {exercise.name}</div>
        <div className="absolute top-3 right-4 flex items-center gap-2">
          <span className={cn('h-1.5 w-1.5 rounded-full', playing ? 'animate-pulse bg-accent' : 'bg-dim')} />
          <span className="eyebrow text-[9px]">{playing ? `Playing ${speed === '1' ? '' : `· ${speed}×`}` : 'Paused'}</span>
        </div>
        <div className="absolute right-4 bottom-3 left-4">
          <div className="text-[10px] font-medium tracking-wider text-accent uppercase">{frame.stage}</div>
          <div className="text-[13px] text-ink/90">{frame.cue}</div>
        </div>
      </div>

      <div className="space-y-3 px-4 py-3">
        {/* timeline */}
        <div className="relative h-1.5 cursor-pointer rounded-full bg-line" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); jump(((e.clientX - r.left) / r.width) * total); }} role="slider" aria-label="Animation timeline" aria-valuenow={Math.round((t / total) * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-accent-2 to-accent" style={{ width: `${(t / total) * 100}%` }} />
          {windows.map((w) => <span key={w.index} className="absolute top-1/2 h-2.5 w-0.5 -translate-y-1/2 rounded bg-ink/30" style={{ left: `${(w.start / total) * 100}%` }} />)}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="icon" variant="primary" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying((p) => !p)}>{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
          <Button size="icon" variant="secondary" aria-label="Replay from start" onClick={() => { jump(0, false); setPlaying(true); }}><RotateCcw className="h-4 w-4" /></Button>
          <Segmented size="sm" value={speed} onChange={setSpeed} options={[{ value: '1', label: '1×' }, { value: '0.5', label: '0.5×' }, { value: '0.25', label: 'Slow 0.25×' }]} />
          <Button size="sm" variant="ghost" icon={ghost ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} onClick={() => setGhost((g) => !g)}>{ghost ? 'Hide start position' : 'Show start position'}</Button>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Movement stages">
          {anim.frames.map((f, i) => (
            <button
              key={i}
              role="tab"
              aria-selected={sample.stage === i}
              onClick={() => jump(windows[i].start)}
              className={cn('rounded-md border px-2.5 py-1 text-[11.5px] transition-colors', sample.stage === i ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink')}
            >
              <span className="num mr-1 text-dim">{i + 1}</span>{f.stage}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function NoAnimation({ exercise }: { exercise: Exercise }) {
  const reason = NO_ANIMATION_REASON[exercise.id] ?? 'An accurate animation for this movement is not yet in the library.';
  return (
    <div className="system-frame rounded-[14px] p-5" data-testid="no-animation">
      <div className="flex items-start gap-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <div>
          <div className="text-sm font-medium">Written tutorial</div>
          <p className="mt-1 text-xs leading-relaxed text-muted">{reason} Rather than show a misleading demonstration, ARISE provides the full written technique below.</p>
        </div>
      </div>
      <div className="mt-4"><MuscleMap primary={exercise.primaryMuscle} muscles={exercise.muscles} /></div>
    </div>
  );
}

/** Full tutorial: movement player + instruction panel. */
export function TutorialPlayer({ exercise }: { exercise: Exercise }) {
  const tech = techniqueFor(exercise.id);
  return (
    <div className="space-y-5">
      <MovementPlayer exercise={exercise} />
      <InstructionPanel exercise={exercise} technique={tech} />
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="eyebrow mb-2 flex items-center gap-1.5">{icon}{title}</div>
      {children}
    </div>
  );
}

export function InstructionPanel({ exercise, technique }: { exercise: Exercise; technique: ReturnType<typeof techniqueFor> }) {
  const list = (items: string[], icon?: React.ReactNode) => (
    <ul className="space-y-1.5">
      {items.map((s, i) => <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-ink/90">{icon ?? <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />}{s}</li>)}
    </ul>
  );
  return (
    <div className="panel grid grid-cols-2 gap-x-6 gap-y-5 p-5">
      <Section icon={<Wrench className="h-3 w-3" />} title="Correct setup">{list(technique.setup)}</Section>
      <Section icon={<Wrench className="h-3 w-3" />} title="Equipment setup"><p className="text-[13px] leading-relaxed text-ink/90">{technique.equipmentSetup}</p></Section>
      <Section icon={<ListChecks className="h-3 w-3" />} title="Step-by-step technique">
        <ol className="space-y-1.5">
          {exercise.instructions.map((s, i) => (
            <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed text-ink/90"><span className="num flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line bg-deep text-[10.5px] text-accent">{i + 1}</span>{s}</li>
          ))}
        </ol>
      </Section>
      <Section icon={<Wind className="h-3 w-3" />} title="Breathing"><p className="text-[13px] leading-relaxed text-ink/90">{technique.breathing}</p></Section>
      <Section icon={<Target className="h-3 w-3" />} title="Target muscles">
        <div className="flex flex-wrap gap-1.5">
          {exercise.muscles.map((m) => <span key={m} className={cn('rounded-md border px-2 py-0.5 text-[11.5px]', m === exercise.primaryMuscle ? 'border-accent/30 bg-accent/10 text-accent' : 'border-line text-muted')}>{MUSCLE_LABELS[m]}{m === exercise.primaryMuscle ? ' · primary' : ''}</span>)}
        </div>
      </Section>
      <Section icon={<AlertTriangle className="h-3 w-3" />} title="Common mistakes">{list(technique.mistakes, <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn/80" />)}</Section>
      <div className="col-span-2">
        <Section icon={<ShieldAlert className="h-3 w-3" />} title="Safety considerations">{list(exercise.safety, <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" />)}</Section>
      </div>
    </div>
  );
}
