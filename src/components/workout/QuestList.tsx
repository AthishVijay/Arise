import { Check } from 'lucide-react';
import type { Quest } from '../../services/progress';
import { cn } from '../../lib/cn';
import { ProgressBar } from '../ui/Progress';
import { Skeleton } from '../ui/Primitives';

export function QuestList({ quests, compact }: { quests: Quest[] | undefined; compact?: boolean }) {
  if (!quests) return <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>;
  return (
    <ul className="space-y-2">
      {quests.map((q) => (
        <li key={q.id} className={cn('flex items-start gap-3 rounded-[10px] border px-3 py-2.5 transition-colors', q.done ? 'border-accent/15 bg-accent/[0.04]' : 'border-line bg-deep/50')}>
          <span className={cn('mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border', q.done ? 'border-accent bg-accent text-void' : 'border-line-strong')}>
            {q.done && <Check className="h-3 w-3" strokeWidth={3} />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className={cn('text-[13px] font-medium', q.done ? 'text-muted line-through decoration-line-strong' : 'text-ink')}>{q.label}</span>
              <span className={cn('num shrink-0 text-[11px]', q.done ? 'text-accent' : 'text-dim')}>+{q.xp} XP</span>
            </div>
            {!compact && <p className="mt-0.5 text-xs text-muted">{q.description}</p>}
            {q.progress && !q.done && (
              <div className="mt-2 flex items-center gap-2">
                <ProgressBar value={q.progress.value / q.progress.target} height={3} />
                <span className="num shrink-0 text-[10.5px] text-dim">
                  {q.progress.value.toLocaleString()}/{q.progress.target.toLocaleString()}{q.progress.unit ? ` ${q.progress.unit}` : ''}
                </span>
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
