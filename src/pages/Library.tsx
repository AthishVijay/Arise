import { PlayCircle, Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useExercises } from '../hooks/data';
import { hasAnimation } from '../data/animations';
import { DIFFICULTY_LABELS, EQUIPMENT, EQUIPMENT_LABELS, MUSCLE_LABELS, MUSCLES, TYPE_LABELS } from '../data/labels';
import { cn } from '../lib/cn';
import { navigate } from '../lib/router';
import type { Difficulty, Equipment, ExerciseType, MuscleGroup } from '../types';
import { Button } from '../components/ui/Button';
import { Chip, EmptyState, Input, PageHeader, PageLoading, Select } from '../components/ui/Primitives';

export function Library() {
  const all = useExercises();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all');
  const [equipment, setEquipment] = useState<Equipment | ''>('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');
  const [type, setType] = useState<ExerciseType | ''>('');
  const [animatedOnly, setAnimatedOnly] = useState(false);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (all ?? []).filter(
      (e) =>
        (muscle === 'all' || e.primaryMuscle === muscle || e.muscles.includes(muscle)) &&
        (!equipment || e.equipment.includes(equipment)) &&
        (!difficulty || e.difficulty === difficulty) &&
        (!type || e.type === type) &&
        (!animatedOnly || hasAnimation(e.id)) &&
        (!needle || e.name.toLowerCase().includes(needle) || e.muscles.some((m) => m.includes(needle))),
    );
  }, [all, q, muscle, equipment, difficulty, type, animatedOnly]);

  const counts = useMemo(() => {
    const c = new Map<MuscleGroup, number>();
    for (const e of all ?? []) c.set(e.primaryMuscle, (c.get(e.primaryMuscle) ?? 0) + 1);
    return c;
  }, [all]);

  if (!all) return <PageLoading />;
  const anyFilter = q || muscle !== 'all' || equipment || difficulty || type || animatedOnly;
  const clear = () => { setQ(''); setMuscle('all'); setEquipment(''); setDifficulty(''); setType(''); setAnimatedOnly(false); };

  return (
    <div>
      <PageHeader eyebrow="Archive" title="Exercise Library" description={`${all.length} movements · ${all.filter((e) => hasAnimation(e.id)).length} with animated tutorials, all with full written technique.`} />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <CategoryTab active={muscle === 'all'} onClick={() => setMuscle('all')} label="All" count={all.length} />
        {MUSCLES.map((m) => <CategoryTab key={m} active={muscle === m} onClick={() => setMuscle(m)} label={MUSCLE_LABELS[m]} count={counts.get(m) ?? 0} />)}
      </div>

      <div className="panel mb-5 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-dim" />
          <Input placeholder="Search by name or muscle…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" aria-label="Search exercises" />
        </div>
        <SlidersHorizontal className="h-4 w-4 text-dim" />
        <Select value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment | '')} className="w-40" aria-label="Equipment filter">
          <option value="">Any equipment</option>
          {EQUIPMENT.map((x) => <option key={x} value={x}>{EQUIPMENT_LABELS[x]}</option>)}
        </Select>
        <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | '')} className="w-36" aria-label="Difficulty filter">
          <option value="">Any difficulty</option>
          {(Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((x) => <option key={x} value={x}>{DIFFICULTY_LABELS[x]}</option>)}
        </Select>
        <Select value={type} onChange={(e) => setType(e.target.value as ExerciseType | '')} className="w-36" aria-label="Type filter">
          <option value="">Any type</option>
          {(Object.keys(TYPE_LABELS) as ExerciseType[]).map((x) => <option key={x} value={x}>{TYPE_LABELS[x]}</option>)}
        </Select>
        <Button size="sm" variant={animatedOnly ? 'subtle' : 'ghost'} icon={<PlayCircle className="h-3.5 w-3.5" />} onClick={() => setAnimatedOnly((v) => !v)} aria-pressed={animatedOnly}>Animated</Button>
        {anyFilter && <Button size="sm" variant="ghost" icon={<X className="h-3.5 w-3.5" />} onClick={clear}>Clear</Button>}
      </div>

      {filtered.length === 0 ? (
        <div className="panel"><EmptyState icon={<Search className="h-5 w-5" />} title="No exercises match" description="Try removing a filter." action={<Button size="sm" onClick={clear}>Clear filters</Button>} /></div>
      ) : (
        <div className="grid grid-cols-3 gap-4 xl:grid-cols-4">
          {filtered.map((e) => (
            <button key={e.id} onClick={() => navigate(`/library/${e.id}`)} className="panel group flex flex-col p-4 text-left transition-all hover:-translate-y-0.5 hover:border-accent/30">
              <div className="flex items-start justify-between gap-2">
                <span className="eyebrow flex items-center gap-1.5 text-[9.5px] text-accent/80">{MUSCLE_LABELS[e.primaryMuscle]}{hasAnimation(e.id) && <PlayCircle className="h-3 w-3" aria-label="Animated tutorial" />}</span>
                <Chip tone={e.difficulty === 'beginner' ? 'success' : e.difficulty === 'intermediate' ? 'warn' : 'danger'}>{DIFFICULTY_LABELS[e.difficulty]}</Chip>
              </div>
              <div className="mt-2 text-[14px] font-semibold tracking-tight group-hover:text-accent">{e.name}</div>
              <div className="mt-1 line-clamp-2 text-xs text-muted">{e.instructions[0]}</div>
              <div className="mt-auto flex items-center justify-between pt-4 text-[11px] text-dim">
                <span>{e.equipment.map((x) => EQUIPMENT_LABELS[x]).join(' · ')}</span>
                <span className="num text-muted">{e.sets}×{e.reps}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryTab({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button onClick={onClick} className={cn('flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] transition-colors', active ? 'border-accent/35 bg-accent/10 text-accent' : 'border-line text-muted hover:border-line-strong hover:text-ink')}>
      {label} <span className={cn('num text-[10.5px]', active ? 'text-accent/70' : 'text-dim')}>{count}</span>
    </button>
  );
}
