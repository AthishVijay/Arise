import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useExercises } from '../../hooks/data';
import { MUSCLE_LABELS, MUSCLES, EQUIPMENT_LABELS } from '../../data/labels';
import type { MuscleGroup } from '../../types';
import { Modal } from '../ui/Modal';
import { Chip, Input, Select } from '../ui/Primitives';

/** Modal for choosing an exercise; used for adding & replacing. */
export function ExercisePicker({ open, onClose, onPick, title = 'Choose exercise', suggestMuscle }: { open: boolean; onClose: () => void; onPick: (id: string) => void; title?: string; suggestMuscle?: MuscleGroup }) {
  const all = useExercises();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | ''>('');
  const effectiveMuscle = muscle || suggestMuscle || '';
  const list = useMemo(
    () => (all ?? []).filter((e) => (!effectiveMuscle || e.muscles.includes(effectiveMuscle)) && e.name.toLowerCase().includes(q.toLowerCase())),
    [all, q, effectiveMuscle],
  );
  return (
    <Modal open={open} onClose={onClose} title={title} width="max-w-xl">
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-dim" />
          <Input autoFocus placeholder="Search exercises…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <Select value={effectiveMuscle} onChange={(e) => setMuscle(e.target.value as MuscleGroup | '')} className="w-40">
          <option value="">All muscles</option>
          {MUSCLES.map((m) => <option key={m} value={m}>{MUSCLE_LABELS[m]}</option>)}
        </Select>
      </div>
      <ul className="max-h-[50vh] space-y-1 overflow-y-auto pr-1">
        {list.map((e) => (
          <li key={e.id}>
            <button
              onClick={() => { onPick(e.id); onClose(); setQ(''); setMuscle(''); }}
              className="flex w-full items-center justify-between gap-3 rounded-[10px] border border-transparent px-3 py-2 text-left hover:border-line hover:bg-elevated/60"
            >
              <div>
                <div className="text-[13px] font-medium">{e.name}</div>
                <div className="text-[11px] text-muted">{MUSCLE_LABELS[e.primaryMuscle]} · {e.equipment.map((q) => EQUIPMENT_LABELS[q]).join(', ')}</div>
              </div>
              <Chip>{e.sets}×{e.reps}</Chip>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="py-8 text-center text-sm text-muted">No matching exercises.</li>}
      </ul>
    </Modal>
  );
}
