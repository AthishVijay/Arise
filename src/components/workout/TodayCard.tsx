import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, Clock, Dumbbell, Moon, Play, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { db } from '../../db/db';
import { useExerciseMap, useSchedule } from '../../hooks/data';
import { DAY_KIND_LABELS } from '../../data/labels';
import { navigate } from '../../lib/router';
import { resolveDay } from '../../services/schedule';
import { startSession } from '../../services/workout';
import { logActivity } from '../../services/journal';
import { emit } from '../../services/events';
import { Button } from '../ui/Button';
import { Chip, Skeleton } from '../ui/Primitives';
import { formatDuration } from '../../lib/date';

export function TodayCard({ date }: { date: string }) {
  const schedule = useSchedule();
  const exMap = useExerciseMap();
  const resolved = schedule ? resolveDay(date, schedule) : undefined;
  const template = useLiveQuery(() => (resolved?.templateId ? db.templates.get(resolved.templateId) : undefined), [resolved?.templateId]);
  const sessions = useLiveQuery(() => db.sessions.where('date').equals(date).toArray(), [date]);
  const rested = useLiveQuery(() => db.activities.where('date').equals(date).filter((a) => a.kind === 'rest').count(), [date]);
  const [busy, setBusy] = useState(false);

  if (!resolved || !sessions) return <Skeleton className="h-44" />;
  const { day } = resolved;
  const active = sessions.find((s) => s.status === 'active');
  const done = sessions.find((s) => s.status === 'completed');
  const totalSets = template?.exercises.reduce((n, e) => n + e.sets, 0) ?? 0;

  const start = async () => {
    setBusy(true);
    try {
      const id = await startSession(date, resolved.templateId);
      navigate(`/session/${id}`);
    } catch (e) {
      emit({ type: 'error', message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const checkInRest = async () => {
    try { await logActivity(date, 'rest', 0, ''); } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Chip tone={day.kind === 'workout' ? 'accent' : 'default'}>{DAY_KIND_LABELS[day.kind]}</Chip>
          <h3 className="mt-2 font-display text-xl font-semibold tracking-tight">{template?.name ?? day.title}</h3>
          <p className="mt-1 text-sm text-muted">{template?.description || day.notes || 'No session planned.'}</p>
        </div>
        {template && (
          <div className="flex shrink-0 gap-4 text-right">
            <div><div className="num text-lg font-semibold">{template.exercises.length}</div><div className="eyebrow text-[9px]">Exercises</div></div>
            <div><div className="num text-lg font-semibold">{totalSets}</div><div className="eyebrow text-[9px]">Sets</div></div>
          </div>
        )}
      </div>

      {template && template.exercises.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {template.exercises.map((e) => (
            <span key={e.uid} className="rounded-md border border-line bg-deep/60 px-2 py-1 text-[11.5px] text-muted">
              {exMap.get(e.exerciseId)?.name ?? e.exerciseId} <span className="text-dim">· {e.sets}×{e.reps}</span>
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto flex items-center gap-2 pt-5">
        {done ? (
          <>
            <Chip tone="success"><Sparkles className="h-3 w-3" /> Completed · {formatDuration(done.elapsedSeconds)}</Chip>
            <Button variant="ghost" size="sm" onClick={() => navigate(`/session/${done.id}`)}>View session <ArrowRight className="h-3.5 w-3.5" /></Button>
          </>
        ) : active ? (
          <Button variant="primary" icon={<Clock className="h-4 w-4" />} onClick={() => navigate(`/session/${active.id}`)}>Resume session</Button>
        ) : template ? (
          <Button variant="primary" icon={<Play className="h-4 w-4" />} onClick={start} loading={busy}>Start session</Button>
        ) : day.kind === 'rest' ? (
          rested ? <Chip tone="success"><Moon className="h-3 w-3" /> Rest day honoured</Chip> : <Button variant="subtle" icon={<Moon className="h-4 w-4" />} onClick={checkInRest}>Check in rest day</Button>
        ) : (
          <Button variant="subtle" icon={<Dumbbell className="h-4 w-4" />} onClick={() => navigate(`/log/${date}`)}>Log activity</Button>
        )}
        {!done && !active && day.kind !== 'rest' && (
          <Button variant="ghost" size="sm" onClick={() => navigate('/planner')}>Edit plan</Button>
        )}
      </div>
    </div>
  );
}
