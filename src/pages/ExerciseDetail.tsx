import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Clock, Dumbbell, Layers, Plus, Repeat, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '../db/db';
import { useTemplates } from '../hooks/data';
import { DIFFICULTY_LABELS, EQUIPMENT_LABELS, MUSCLE_LABELS, TYPE_LABELS } from '../data/labels';
import { plan } from '../data/defaults';
import { prettyDate } from '../lib/date';
import { navigate } from '../lib/router';
import { strengthSeries } from '../services/records';
import { saveTemplate } from '../services/workout';
import { emit } from '../services/events';
import { Panel } from '../components/ui/Panel';
import { Button } from '../components/ui/Button';
import { Chip, EmptyState, PageLoading, Select } from '../components/ui/Primitives';
import { TutorialPlayer } from '../components/tutorial/TutorialPlayer';
import { ChartTooltip, AXIS } from '../components/ui/Chart';

export function ExerciseDetail({ id }: { id: string }) {
  const ex = useLiveQuery(() => db.exercises.get(id), [id], null);
  const templates = useTemplates();
  const [tplId, setTplId] = useState('');
  const history = useLiveQuery(async () => strengthSeries(await db.sessions.where('status').equals('completed').toArray(), id), [id]);
  const usage = useLiveQuery(async () => (await db.sessions.where('status').equals('completed').toArray()).filter((s) => s.exercises.some((e) => e.exerciseId === id && e.sets.some((x) => x.done))).length, [id]);

  if (ex === null) return <PageLoading />;
  if (!ex) return <EmptyState title="Exercise not found" action={<Button onClick={() => navigate('/library')}>Back to library</Button>} />;

  const addTo = async () => {
    const t = templates?.find((x) => x.id === tplId);
    if (!t) return;
    try {
      await saveTemplate({ ...t, exercises: [...t.exercises, plan(ex.id)] });
      emit({ type: 'info', message: `${ex.name} added to ${t.name}.` });
      setTplId('');
    } catch (e) { emit({ type: 'error', message: (e as Error).message }); }
  };

  return (
    <div>
      <button onClick={() => (window.history.length > 1 ? window.history.back() : navigate('/library'))} className="mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> Back</button>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow text-accent/80">{MUSCLE_LABELS[ex.primaryMuscle]} · {TYPE_LABELS[ex.type]}</div>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-tight">{ex.name}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip tone={ex.difficulty === 'beginner' ? 'success' : ex.difficulty === 'intermediate' ? 'warn' : 'danger'}>{DIFFICULTY_LABELS[ex.difficulty]}</Chip>
            {ex.muscles.map((m) => <Chip key={m} tone={m === ex.primaryMuscle ? 'accent' : 'default'}>{MUSCLE_LABELS[m]}</Chip>)}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={tplId} onChange={(e) => setTplId(e.target.value)} className="w-48" aria-label="Choose template">
            <option value="">Add to template…</option>
            {templates?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          <Button variant="primary" icon={<Plus className="h-4 w-4" />} disabled={!tplId} onClick={addTo}>Add</Button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-5">
        <div className="col-span-7 space-y-5">
          <TutorialPlayer exercise={ex} />
        </div>
        <div className="col-span-5 space-y-5">
          <Panel eyebrow="Default prescription">
            <div className="grid grid-cols-3 gap-4">
              <Spec icon={<Layers className="h-3.5 w-3.5" />} label="Sets" value={ex.sets} />
              <Spec icon={<Repeat className="h-3.5 w-3.5" />} label="Reps" value={ex.reps} />
              <Spec icon={<Clock className="h-3.5 w-3.5" />} label="Rest" value={`${ex.restSeconds}s`} />
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <div className="eyebrow mb-2 flex items-center gap-1.5"><Dumbbell className="h-3 w-3" /> Equipment</div>
              <div className="flex flex-wrap gap-1.5">{ex.equipment.map((q) => <Chip key={q}>{EQUIPMENT_LABELS[q]}</Chip>)}</div>
            </div>
          </Panel>
          <Panel eyebrow="Your progress" action={<span className="text-xs text-muted">{usage ?? 0} sessions</span>}>
            {history && history.length > 1 ? (
              <div className="h-40">
                <ResponsiveContainer>
                  <LineChart data={history.map((h) => ({ ...h, label: prettyDate(h.date, { month: 'short', day: 'numeric' }) }))} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke={AXIS.grid} vertical={false} />
                    <XAxis dataKey="label" {...AXIS.x} />
                    <YAxis {...AXIS.y} domain={['dataMin - 5', 'dataMax + 5']} />
                    <Tooltip content={<ChartTooltip unit="kg" />} cursor={{ stroke: AXIS.grid }} />
                    <Line type="monotone" dataKey="e1rm" name="Est. 1RM" stroke="#46B8FF" strokeWidth={2} dot={{ r: 3, fill: '#46B8FF', strokeWidth: 0 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : history && history.length === 1 ? (
              <div className="flex items-center gap-3 text-sm"><TrendingUp className="h-4 w-4 text-accent" /> Best: <span className="num font-semibold">{history[0].weight} kg × {history[0].reps}</span></div>
            ) : (
              <EmptyState title="No history yet" description={ex.tracksWeight ? 'Log weighted sets to chart your strength.' : 'Complete this exercise in a session to track it.'} className="py-4" />
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Spec({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="eyebrow flex items-center gap-1.5">{icon}{label}</div>
      <div className="num mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}
